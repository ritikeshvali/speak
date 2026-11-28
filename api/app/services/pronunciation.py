"""Pronunciation, fluency and prosody scores for one sentence-sized chunk.

`PronunciationScorer` is the interface; `OpenPronounceScorer` wraps OpenPronounce (a wav2vec2 phone recognizer
plus scorers trained on human ratings). `NullPronunciationScorer` is used when the model is off or failed to load.
"""

from __future__ import annotations

import difflib
import logging
import threading
from typing import Protocol

import numpy as np

from ..domain.text import norm
from .audio import SR

log = logging.getLogger(__name__)


class PronunciationScorer(Protocol):
    ready: bool
    error: str | None

    def load(self) -> None: ...
    def score(self, x: np.ndarray, text: str, ref_norms: list[str]) -> dict | None:
        """{accuracy, fluency, prosodic, words: {chunk token index: report}} or None if it couldn't score."""
        ...


class NullPronunciationScorer:
    ready, error = False, "pronunciation scoring is off"

    def load(self) -> None:
        pass

    def score(self, x, text, ref_norms):
        return None


class OpenPronounceScorer:
    def __init__(self):
        self.ready, self.error = False, None
        self._lock = threading.Lock()

    def load(self) -> None:
        with self._lock:
            if self.ready:
                return
            try:
                from openpronounce import phones, scorer

                phones._load_model()
                phones.phone_vocab()
                scorer.load_scorer("en")
                self.ready = True
            except Exception as e:  # keep serving the other scores
                log.exception("pronunciation model failed to load")
                self.error = f"pronunciation unavailable: {e}"

    def score(self, x: np.ndarray, text: str, ref_norms: list[str]) -> dict | None:
        if not self.ready:
            return None
        from openpronounce import compare_audio_with_text

        r = compare_audio_with_text(x.astype(np.float32), text, sampling_rate=SR,
                                    acoustic=False, transcription=False, prosody=False)
        if not r.get("scores"):
            return None
        reports = r["differences"].get("words", [])
        # OpenPronounce tokenizes on its own; map its words onto ours by spelling
        theirs = [norm(w["word"]) for w in reports]
        by_ref: dict[int, dict] = {}
        for op, i1, i2, j1, j2 in difflib.SequenceMatcher(None, ref_norms, theirs, autojunk=False).get_opcodes():
            if op in ("equal", "replace"):
                for k in range(min(i2 - i1, j2 - j1)):
                    by_ref[i1 + k] = reports[j1 + k]
        s = r["scores"]
        return {"accuracy": s["accuracy"], "fluency": s["fluency"], "prosodic": s["prosodic"], "words": by_ref}
