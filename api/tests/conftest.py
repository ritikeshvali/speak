"""Shared fixtures. The neural models are replaced with fakes; everything else runs for real."""

import io
import os
import time
import wave

os.environ["SKIP_MODEL_LOAD"] = "1"

import numpy as np
import pytest
from fastapi.testclient import TestClient

from app import container
from app.config import Settings
from app.domain.alignment import HypWord
from app.domain.text import ref_tokens
from app.main import create_app

TEXT = """If you can keep your head when all about you
    Are losing theirs and blaming it on you,
If you can trust yourself when all men doubt you,
    But make allowance for their doubting too;"""


def synth(timing, total, sr=16000, f0=140.0):
    """Voiced bursts (harmonics, gliding pitch) where words are, silence elsewhere."""
    x = np.zeros(int(total * sr), dtype=np.float32)
    for k, (s, e) in enumerate(timing):
        n = int((e - s) * sr)
        t = np.arange(n) / sr
        f = f0 * 2 ** ((3 * np.sin(2 * np.pi * 0.7 * (s + t)) + (k % 5 - 2)) / 12)
        ph = 2 * np.pi * np.cumsum(f) / sr
        env = np.sin(np.pi * np.arange(n) / n) ** 0.5
        x[int(s * sr):int(s * sr) + n] += 0.3 * env * (np.sin(ph) + 0.5 * np.sin(2 * ph) + 0.25 * np.sin(3 * ph))
    x += 0.002 * np.random.default_rng(0).standard_normal(len(x)).astype(np.float32)
    return x


def plan_take():
    """TEXT read with: "um" after 'head', a hesitation after 'when', 'losing' skipped, pauses at line ends."""
    ref = ref_tokens(TEXT, True)
    t, hyp, timing = 0.5, [], []
    for i, tok in enumerate(ref):
        if tok.n == "losing":
            continue
        d = 0.18 + 0.03 * len(tok.n)
        hyp.append(HypWord(tok.text, t, t + d))
        timing.append((t, t + d))
        t += d + 0.06
        if tok.n == "head":
            hyp.append(HypWord("um", t, t + 0.3))
            timing.append((t, t + 0.3))
            t += 0.36
        if tok.n == "when" and i < 8:
            t += 0.8
        if tok.kind:
            t += 0.45
    return ref, hyp, timing, t + 0.5


def wav_bytes(x):
    buf = io.BytesIO()
    with wave.open(buf, "wb") as w:
        w.setnchannels(1), w.setsampwidth(2), w.setframerate(16000)
        w.writeframes((np.clip(x, -1, 1) * 32767).astype("<i2").tobytes())
    return buf.getvalue()


class FakeTranscriber:
    ready = True

    def __init__(self, hyp):
        self.hyp = hyp

    def load(self):
        pass

    def transcribe(self, x):
        return self.hyp


class FakePronunciation:
    """Flags "allowance" as mispronounced whenever it's in the chunk."""
    ready, error = True, None

    def load(self):
        pass

    def score(self, x, text, norms):
        return {"accuracy": 82.0, "fluency": 74.0, "prosodic": 70.0,
                "words": {i: {"mispronounced": n == "allowance", "confidence": 0.8,
                              "phones": [{"expected": "aʊ", "heard": "oʊ"}] if n == "allowance" else []}
                          for i, n in enumerate(norms)}}


@pytest.fixture
def take():
    ref, hyp, timing, total = plan_take()
    return hyp, wav_bytes(synth(timing, total))


def make_client(hyp, pronunciation=None, settings=None):
    c = container.build(settings or Settings(), transcriber=FakeTranscriber(hyp),
                        pronunciation=pronunciation or FakePronunciation())
    return TestClient(create_app(c)), c


def wait_for(client, take_id, timeout=20):
    end = time.time() + timeout
    while time.time() < end:
        r = client.get(f"/v1/takes/{take_id}").json()
        if r["status"] in ("done", "failed"):
            return r
        time.sleep(0.05)
    raise AssertionError("take never finished")
