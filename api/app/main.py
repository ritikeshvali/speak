"""Speak scoring API.

GET  /warm            wakes the container and reports whether the models are loaded
POST /score           a recording + the text read -> scores, word view, pauses, tips
GET  /define?w=word   WordNet meanings
"""

from __future__ import annotations

import logging
import os
import subprocess
import threading
import time
from contextlib import asynccontextmanager

import numpy as np
from fastapi import Depends, FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware

from . import analysis as A
from . import models
from .auth import count_use, require_user
from .dictionary import define

logging.basicConfig(level=logging.INFO)
log = logging.getLogger("speak")

MAX_BYTES = 15 * 1024 * 1024
MAX_SECONDS = float(os.getenv("MAX_SECONDS", "240"))

@asynccontextmanager
async def lifespan(_app):
    if os.getenv("SKIP_MODEL_LOAD") != "1":
        models.load_in_background()
    yield


app = FastAPI(title="Speak API", version="0.1.0", lifespan=lifespan)
origins = [o.strip() for o in os.getenv("CORS_ORIGINS", "http://localhost:8080").split(",") if o.strip()]
app.add_middleware(CORSMiddleware, allow_origins=origins, allow_methods=["GET", "POST"],
                   allow_headers=["Authorization", "Content-Type"], max_age=3600)
_busy = threading.Semaphore(1)  # CPU-bound: one take at a time


@app.get("/warm")
def warm() -> dict:
    return {k: models.state[k] for k in ("ready", "loading", "pronunciation", "error", "load_seconds")}


@app.get("/define")
def define_word(w: str, user: str | None = Depends(require_user)) -> dict:
    if len(w) > 40:
        raise HTTPException(400, "Word too long.")
    return define(w)


def decode(data: bytes) -> np.ndarray:
    """Any browser recording (mp4/aac, webm/opus, wav) -> 16 kHz mono float32."""
    p = subprocess.run(["ffmpeg", "-nostdin", "-loglevel", "error", "-i", "pipe:0", "-ac", "1", "-ar", str(A.SR),
                        "-f", "f32le", "pipe:1"], input=data, capture_output=True, timeout=60)
    if p.returncode != 0 or not p.stdout:
        raise HTTPException(400, "Couldn't read that audio.")
    return np.frombuffer(p.stdout, dtype=np.float32).copy()


@app.post("/score")
def score(audio: UploadFile = File(...), text: str = Form(...), kind: str = Form("poem"),
          user: str | None = Depends(require_user)) -> dict:
    count_use(user)
    data = audio.file.read(MAX_BYTES + 1)
    if len(data) > MAX_BYTES:
        raise HTTPException(413, "Recording too large.")
    if not text.strip() or len(text) > 6000:
        raise HTTPException(400, "Text missing or too long.")
    x = decode(data)
    dur = len(x) / A.SR
    if dur < 2:
        raise HTTPException(400, "That take is too short.")
    if dur > MAX_SECONDS:
        raise HTTPException(400, f"Keep takes under {int(MAX_SECONDS // 60)} minutes.")
    with _busy:
        return analyse(x, text, kind == "poem")


def analyse(x: np.ndarray, text: str, poem: bool) -> dict:
    t0 = time.time()
    total = len(x) / A.SR
    peak = float(np.max(np.abs(x))) if len(x) else 0.0
    if peak < 0.01:
        raise HTTPException(422, "That take is silent. Check the microphone.")
    ref = A.ref_tokens(text, poem)
    hyp = models.transcribe(x)
    if not [h for h in hyp if h.n not in A.FILLERS]:
        raise HTTPException(422, "No speech was heard. Try again closer to the phone.")
    al = A.align(ref, hyp)
    sil, level = A.silences(x)
    pauses = A.attribute_pauses(sil, hyp, al, ref)
    pit = A.pitch(x)
    t_whisper = time.time() - t0

    # pronunciation, chunk by chunk
    pron = None
    word_reports: dict[int, dict] = {}
    if models.state["pronunciation"]:
        acc = {"accuracy": 0.0, "fluency": 0.0, "prosodic": 0.0, "n": 0}
        for i0, i1, s, e in A.segments(ref, al, hyp, total):
            chunk = ref[i0:i1]
            try:
                r = models.pronounce(x[int(s * A.SR):int(e * A.SR)], " ".join(t.text for t in chunk),
                                     [t.n for t in chunk])
            except Exception:
                log.exception("pronunciation chunk failed")
                r = None
            if not r:
                continue
            n = i1 - i0
            for k in ("accuracy", "fluency", "prosodic"):
                acc[k] += r[k] * n
            acc["n"] += n
            for local, rep in r["words"].items():
                word_reports[i0 + local] = rep
        if acc["n"]:
            pron = {k: acc[k] / acc["n"] for k in ("accuracy", "fluency", "prosodic")}

    s = A.summarize(ref, hyp, al, pauses, pit, pron, poem)

    pause_after = {p["after"]: p for p in pauses}
    filler_after: dict[int, list[str]] = {}
    for f in s["fillers"]:
        filler_after.setdefault(f["after"], []).append(f["word"])
    words = []
    for i, t in enumerate(ref):
        w = {"text": t.text, "line": t.line, "status": al.status[i]}
        if al.status[i] == "sub":
            w["heard"] = hyp[al.ref_to_hyp[i]].w
        rep = word_reports.get(i)
        if rep and rep.get("mispronounced") and not rep.get("missing") and al.status[i] != "missed":
            w["status"] = "mispronounced"
            w["confidence"] = rep.get("confidence")
            w["phones"] = [{"expected": p["expected"], "heard": p["heard"]} for p in rep.get("phones", [])
                           if p["expected"] != p["heard"]][:4]
        if i in pause_after:
            w["pause"] = {"dur": pause_after[i]["dur"], "kind": pause_after[i]["kind"]}
        if i in filler_after:
            w["fillers"] = filler_after[i]
        if t.brk:
            w["brk"] = t.kind
        words.append(w)
    if -1 in filler_after:
        words[0]["fillers_before"] = filler_after[-1]

    return {
        **s,
        "pronunciation_model": bool(pron),
        "pitch": {"median_hz": pit["median_hz"], "spread_st": pit["spread_st"], "range_st": pit["range_st"]},
        "words": words,
        "pauses": pauses,
        "tips": A.tips(ref, s, pit, pauses, words),
        "transcript": " ".join(h.w for h in hyp),
        "chart": {"seconds": round(total, 2), "energy": A.envelope(x), "pitch": pit["contour"],
                  "pauses": [{"start": p["start"], "dur": p["dur"], "kind": p["kind"]} for p in pauses if p["dur"] >= 0.5]},
        "timing": {"total_s": round(time.time() - t0, 1), "whisper_s": round(t_whisper, 1)},
        "level": {k: round(v, 1) for k, v in level.items()},
    }
