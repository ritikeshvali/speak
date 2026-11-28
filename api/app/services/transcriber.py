"""Speech to words with timestamps.

`Transcriber` is the interface the scoring service depends on; `WhisperTranscriber` is today's implementation
(faster-whisper, int8 on CPU). Swap it by writing another class with the same two methods.
"""

from __future__ import annotations

import threading
from typing import Protocol

import numpy as np

from ..domain.alignment import HypWord
from ..domain.text import norm

# Nudges Whisper to write fillers down instead of cleaning them up.
FILLER_PROMPT = "Umm, let me think like, hmm... Okay, here's what I'm, like, thinking."


class Transcriber(Protocol):
    ready: bool

    def load(self) -> None: ...
    def transcribe(self, x: np.ndarray) -> list[HypWord]: ...


class WhisperTranscriber:
    def __init__(self, model: str = "base.en", cpu_threads: int = 2):
        self.model_name, self.cpu_threads = model, cpu_threads
        self.ready = False
        self._model = None
        self._lock = threading.Lock()

    def load(self) -> None:
        with self._lock:
            if self._model is None:
                from faster_whisper import WhisperModel

                self._model = WhisperModel(self.model_name, device="cpu", compute_type="int8",
                                           cpu_threads=self.cpu_threads)
                self.ready = True

    def transcribe(self, x: np.ndarray) -> list[HypWord]:
        self.load()
        segs, _ = self._model.transcribe(x, language="en", word_timestamps=True, initial_prompt=FILLER_PROMPT,
                                         vad_filter=False, beam_size=5, condition_on_previous_text=False)
        return [HypWord(w.word.strip(), float(w.start), float(w.end), float(w.probability))
                for s in segs for w in (s.words or []) if norm(w.word)]
