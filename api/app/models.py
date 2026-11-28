"""The open-source models, loaded once per container.

faster-whisper: what was said, with a timestamp per word (fillers kept).
OpenPronounce (wav2vec2 phone recognizer + scorers trained on human ratings):
pronunciation, fluency and prosody, and which words were mispronounced.
"""

from __future__ import annotations

import difflib
import logging
import os
import threading
import time

import numpy as np

from .analysis import SR, HypWord, norm

log = logging.getLogger("speak.models")

WHISPER_MODEL = os.getenv("WHISPER_MODEL", "base.en")
PRONUNCIATION = os.getenv("PRONUNCIATION", "1") == "1"
# Nudges Whisper to write down fillers instead of cleaning them up.
FILLER_PROMPT = "Umm, let me think like, hmm... Okay, here's what I'm, like, thinking."

_lock = threading.Lock()
state = {"ready": False, "loading": False, "pronunciation": False, "error": None, "load_seconds": None}
_whisper = None


def load() -> None:
    global _whisper
    with _lock:
        if state["ready"]:
            return
        state["loading"] = True
        t0 = time.time()
        try:
            from faster_whisper import WhisperModel

            threads = int(os.getenv("CPU_THREADS", str(os.cpu_count() or 2)))
            _whisper = WhisperModel(WHISPER_MODEL, device="cpu", compute_type="int8", cpu_threads=threads)
            if PRONUNCIATION:
                try:
                    from openpronounce import phones, scorer

                    phones._load_model()
                    phones.phone_vocab()
                    scorer.load_scorer("en")
                    state["pronunciation"] = True
                except Exception as e:  # keep serving without it
                    log.exception("pronunciation model failed to load")
                    state["error"] = f"pronunciation unavailable: {e}"
            state["ready"] = True
        finally:
            state["loading"] = False
            state["load_seconds"] = round(time.time() - t0, 1)


def load_in_background() -> None:
    threading.Thread(target=load, daemon=True).start()


def transcribe(x: np.ndarray) -> list[HypWord]:
    load()
    segs, _ = _whisper.transcribe(
        x, language="en", word_timestamps=True, initial_prompt=FILLER_PROMPT,
        vad_filter=False, beam_size=5, condition_on_previous_text=False,
    )
    words = []
    for s in segs:
        for w in s.words or []:
            if norm(w.word):
                words.append(HypWord(w.word.strip(), float(w.start), float(w.end), float(w.probability)))
    return words


def pronounce(x: np.ndarray, text: str, ref_norms: list[str]) -> dict | None:
    """Score one chunk. Word reports come back keyed by the caller's token index (0-based in the chunk)."""
    if not state["pronunciation"]:
        return None
    from openpronounce import compare_audio_with_text

    r = compare_audio_with_text(x.astype(np.float32), text, sampling_rate=SR,
                                acoustic=False, transcription=False, prosody=False)
    if not r.get("scores"):
        return None
    reports = r["differences"].get("words", [])
    # OpenPronounce tokenizes on its own; map its words onto ours by spelling.
    theirs = [norm(w["word"]) for w in reports]
    sm = difflib.SequenceMatcher(None, ref_norms, theirs, autojunk=False)
    by_ref: dict[int, dict] = {}
    for op, i1, i2, j1, j2 in sm.get_opcodes():
        if op in ("equal", "replace"):
            for k in range(min(i2 - i1, j2 - j1)):
                by_ref[i1 + k] = reports[j1 + k]
    return {
        "accuracy": r["scores"]["accuracy"], "fluency": r["scores"]["fluency"],
        "prosodic": r["scores"]["prosodic"], "total": r["scores"]["total"],
        "reliable": r.get("reliable", True), "reasons": r.get("reasons", []),
        "words": by_ref,
    }
