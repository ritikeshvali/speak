"""The orchestrator: one take in, one ScoreResult out. This is the only place that knows the full pipeline.

    audio -> transcribe -> align to text -> pauses -> pitch -> pronunciation (per chunk) -> scores -> tips
"""

from __future__ import annotations

import logging
import time

import numpy as np

from ..domain import metrics, tips
from ..domain.alignment import align
from ..domain.pauses import attribute_pauses, chunks
from ..domain.text import FILLERS, ref_tokens
from ..schemas import ScoreResult
from . import audio, prosody
from .jobs import JobRejected
from .pronunciation import PronunciationScorer
from .transcriber import Transcriber

log = logging.getLogger(__name__)


class ScoringService:
    def __init__(self, transcriber: Transcriber, pronunciation: PronunciationScorer):
        self.transcriber, self.pronunciation = transcriber, pronunciation

    def score(self, x: np.ndarray, text: str, kind: str) -> ScoreResult:
        t0 = time.time()
        total = len(x) / audio.SR
        if not len(x) or float(np.max(np.abs(x))) < 0.01:
            raise JobRejected("That take is silent. Check the microphone.")

        ref = ref_tokens(text, kind == "poem")
        hyp = self.transcriber.transcribe(x)
        if not [h for h in hyp if h.n not in FILLERS]:
            raise JobRejected("No speech was heard. Try again closer to the phone.")
        al = align(ref, hyp)
        sil, level = audio.silences(x)
        pauses = attribute_pauses(sil, hyp, al, ref)
        pit = prosody.pitch(x)
        t_transcribe = time.time() - t0

        pron, reports = self._pronunciation(x, ref, al, hyp, total)
        s = metrics.summarize(ref, hyp, al, pauses, pit, pron, kind)
        words = self._word_view(ref, hyp, al, s, pauses, reports)

        return ScoreResult(
            **s,
            pronunciation_model=bool(pron),
            pitch={k: pit[k] for k in ("median_hz", "spread_st", "range_st")},
            words=words,
            pauses=pauses,
            tips=tips.tips(ref, s, pit, pauses, words),
            transcript=" ".join(h.w for h in hyp),
            chart={"seconds": round(total, 2), "energy": audio.envelope(x), "pitch": pit["contour"],
                   "pauses": [{"start": p["start"], "dur": p["dur"], "kind": p["kind"]} for p in pauses if p["dur"] >= 0.5]},
            timing={"total_s": round(time.time() - t0, 1), "transcribe_s": round(t_transcribe, 1)},
            level={k: round(v, 1) for k, v in level.items()},
        )

    def _pronunciation(self, x, ref, al, hyp, total):
        """Score each sentence-sized chunk and average, weighted by its word count."""
        if not self.pronunciation.ready:
            return None, {}
        acc = {"accuracy": 0.0, "fluency": 0.0, "prosodic": 0.0}
        n_total, reports = 0, {}
        for i0, i1, s, e in chunks(ref, al, hyp, total):
            chunk = ref[i0:i1]
            try:
                r = self.pronunciation.score(x[int(s * audio.SR):int(e * audio.SR)],
                                             " ".join(t.text for t in chunk), [t.n for t in chunk])
            except Exception:
                log.exception("pronunciation chunk failed")
                r = None
            if not r:
                continue
            n = i1 - i0
            for k in acc:
                acc[k] += r[k] * n
            n_total += n
            reports.update({i0 + local: rep for local, rep in r["words"].items()})
        return ({k: v / n_total for k, v in acc.items()} if n_total else None), reports

    @staticmethod
    def _word_view(ref, hyp, al, s, pauses, reports) -> list[dict]:
        """One entry per word of the text: status, pause after it, fillers after it, sounds that slipped."""
        pause_after = {p["after"]: p for p in pauses}
        filler_after: dict[int, list[str]] = {}
        for f in s["fillers"]:
            filler_after.setdefault(f["after"], []).append(f["word"])
        words = []
        for i, t in enumerate(ref):
            w = {"text": t.text, "line": t.line, "status": al.status[i]}
            if al.status[i] == "sub":
                w["heard"] = hyp[al.ref_to_hyp[i]].w
            rep = reports.get(i)
            if rep and rep.get("mispronounced") and not rep.get("missing") and al.status[i] != "missed":
                w["status"] = "mispronounced"
                w["confidence"] = rep.get("confidence")
                w["phones"] = [{"expected": p["expected"], "heard": p["heard"]}
                               for p in rep.get("phones", []) if p["expected"] != p["heard"]][:4]
            if i in pause_after:
                w["pause"] = {"dur": pause_after[i]["dur"], "kind": pause_after[i]["kind"]}
            if i in filler_after:
                w["fillers"] = filler_after[i]
            if t.kind:
                w["brk"] = t.kind
            words.append(w)
        if -1 in filler_after and words:
            words[0]["fillers_before"] = filler_after[-1]
        return words
