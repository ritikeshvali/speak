"""Tests for everything around the neural models.

The models are stubbed (they can't be downloaded in CI); the audio, pitch, pause,
alignment, scoring and API code all run for real on synthetic audio.
"""

import io
import os
import subprocess
import wave

os.environ["SKIP_MODEL_LOAD"] = "1"

import numpy as np
import pytest
from fastapi.testclient import TestClient

from app import analysis as A
from app import auth, main, models

TEXT = """If you can keep your head when all about you
    Are losing theirs and blaming it on you,
If you can trust yourself when all men doubt you,
    But make allowance for their doubting too;"""


def synth(words_timing, total, sr=16000, f0=140.0):
    """Voiced bursts (harmonics, gliding pitch) where words are, silence elsewhere."""
    x = np.zeros(int(total * sr), dtype=np.float32)
    rng = np.random.default_rng(0)
    for k, (s, e) in enumerate(words_timing):
        n = int((e - s) * sr)
        t = np.arange(n) / sr
        f = f0 * 2 ** ((3 * np.sin(2 * np.pi * 0.7 * (s + t)) + (k % 5 - 2)) / 12)
        ph = 2 * np.pi * np.cumsum(f) / sr
        env = np.sin(np.pi * np.arange(n) / n) ** 0.5
        x[int(s * sr):int(s * sr) + n] += 0.3 * env * (np.sin(ph) + 0.5 * np.sin(2 * ph) + 0.25 * np.sin(3 * ph))
    x += 0.002 * rng.standard_normal(len(x)).astype(np.float32)
    return x


def plan_take():
    """Word timings for TEXT read with: a filler after 'head', a hesitation after 'when',
    'losing' skipped, pauses at the line ends."""
    ref = A.ref_tokens(TEXT, True)
    t, hyp, timing = 0.5, [], []
    for i, tok in enumerate(ref):
        if tok.n == "losing":
            continue
        d = 0.18 + 0.03 * len(tok.n)
        hyp.append(A.HypWord(tok.text, t, t + d))
        timing.append((t, t + d))
        t += d + 0.06
        if tok.n == "head":
            hyp.append(A.HypWord("um", t, t + 0.3))
            timing.append((t, t + 0.3))
            t += 0.36
        if tok.n == "when" and i < 8:
            t += 0.8   # mid-phrase hesitation
        if tok.kind in ("line", "sentence", "stanza", "comma"):
            t += 0.45
    return ref, hyp, timing, t + 0.5


def test_ref_tokens_breaks():
    ref = A.ref_tokens(TEXT, True)
    assert ref[-1].brk == 0  # nothing expected after the last word

    assert [t.text for t in ref if t.brk >= 0.6] == ["you", "you,", "you,"]
    prose = A.ref_tokens("I came, I saw. Then I left", False)
    assert [(t.text, t.kind) for t in prose if t.kind] == [("came,", "comma"), ("saw.", "sentence")]


def test_align_filler_missed_substitution():
    ref = A.ref_tokens("the cat sat on the mat", False)
    hyp = [A.HypWord(w, i, i + 0.5) for i, w in enumerate(["the", "um", "cat", "sat", "in", "the", "mat"])]
    al = A.align(ref, hyp)
    assert al.status == ["ok", "ok", "ok", "sub", "ok", "ok"]
    assert [e["word"] for e in al.extras if e["filler"]] == ["um"]
    hyp2 = [A.HypWord(w, i, i + 0.5) for i, w in enumerate(["the", "cat", "on", "the", "mat"])]
    assert A.align(ref, hyp2).status[2] == "missed"


def test_silences_and_pitch_on_synthetic_audio():
    timing = [(0.5, 1.5), (1.7, 2.5), (3.5, 4.5)]
    x = synth(timing, 5.0)
    sil, level = A.silences(x)
    assert level["dynamic_db"] > 20
    long = [s for s in sil if s[1] - s[0] > 0.5]
    assert len(long) == 1 and abs(long[0][0] - 2.5) < 0.1 and abs(long[0][1] - 3.5) < 0.1
    p = A.pitch(x)
    assert 110 < p["median_hz"] < 190
    assert 1.0 < p["spread_st"] < 6
    assert len(A.envelope(x)) > 50


@pytest.fixture
def client(monkeypatch):
    ref, hyp, timing, total = plan_take()
    monkeypatch.setattr(models, "transcribe", lambda x: hyp)
    monkeypatch.setattr(models, "state", {**models.state, "ready": True, "pronunciation": True})

    def fake_pron(x, text, norms):
        # pretend the model flags "allowance" whenever it is in the chunk
        words = {i: {"mispronounced": n == "allowance", "confidence": 0.8 if n == "allowance" else 0.1,
                     "phones": [{"expected": "aʊ", "heard": "oʊ"}] if n == "allowance" else []}
                 for i, n in enumerate(norms)}
        return {"accuracy": 82.0, "fluency": 74.0, "prosodic": 70.0, "total": 76.0, "reliable": True,
                "reasons": [], "words": words}

    monkeypatch.setattr(models, "pronounce", fake_pron)
    x = synth(timing, total)
    buf = io.BytesIO()
    with wave.open(buf, "wb") as w:
        w.setnchannels(1), w.setsampwidth(2), w.setframerate(16000)
        w.writeframes((np.clip(x, -1, 1) * 32767).astype("<i2").tobytes())
    return TestClient(main.app), buf.getvalue()


def test_score_end_to_end(client):
    c, wav = client
    r = c.post("/score", files={"audio": ("take.wav", wav, "audio/wav")}, data={"text": TEXT, "kind": "poem"})
    assert r.status_code == 200, r.text
    d = r.json()
    assert set(d["scores"]) == {"pronunciation", "fluency", "expression", "pace", "pauses", "completeness"}
    assert 0 <= d["overall"] <= 100
    words = d["words"]
    assert [w["text"] for w in words if w["status"] == "missed"] == ["losing"]
    assert [w["text"] for w in words if w["status"] == "mispronounced"] == ["allowance"]
    assert [f["word"] for f in d["fillers"]] == ["um"]
    mids = [p for p in d["pauses"] if p["kind"] == "mid" and p["dur"] >= 0.5]
    assert mids and words[mids[0]["after"]]["text"] == "when"
    assert d["pause_hit_rate"] > 0.6
    assert any("allowance" in t for t in d["tips"])
    assert len(d["tips"]) <= 3
    assert d["chart"]["energy"] and d["chart"]["pitch"]


def test_score_rejects_bad_input(client):
    c, wav = client
    assert c.post("/score", files={"audio": ("x.wav", b"not audio", "audio/wav")}, data={"text": TEXT}).status_code == 400
    assert c.post("/score", files={"audio": ("x.wav", wav, "audio/wav")}, data={"text": " "}).status_code == 400


def test_score_without_pronunciation_model(client, monkeypatch):
    c, wav = client
    monkeypatch.setattr(models, "state", {**models.state, "pronunciation": False})
    d = c.post("/score", files={"audio": ("t.wav", wav, "audio/wav")}, data={"text": TEXT, "kind": "poem"}).json()
    assert "pronunciation" not in d["scores"] and d["pronunciation_model"] is False
    assert "fluency" in d["scores"]


def test_warm():
    assert "ready" in TestClient(main.app).get("/warm").json()


def test_define():
    nltk = pytest.importorskip("nltk")
    try:
        from nltk.corpus import wordnet
        wordnet.synsets("dog")
    except LookupError:
        pytest.skip("wordnet data not installed")
    d = TestClient(main.app).get("/define", params={"w": "Sinews"}).json()
    assert d["lemma"] == "sinew" and d["senses"]


def test_auth(monkeypatch):
    monkeypatch.setattr(auth, "GOOGLE_CLIENT_ID", "client-id")
    monkeypatch.setattr(auth, "ALLOWED", {"me@gmail.com"})
    c = TestClient(main.app)
    assert c.get("/define", params={"w": "dog"}).status_code == 401
    monkeypatch.setattr(auth, "_verify", lambda tok: "someone@gmail.com")
    assert c.get("/define", params={"w": "dog"}, headers={"Authorization": "Bearer x"}).status_code == 403
    monkeypatch.setattr(auth, "_verify", lambda tok: "me@gmail.com")
    assert c.get("/define", params={"w": "dog"}, headers={"Authorization": "Bearer x"}).status_code in (200,)
