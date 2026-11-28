from app.config import Settings
from app.services.pronunciation import NullPronunciationScorer
from tests.conftest import TEXT, make_client, wait_for


def test_take_end_to_end(take):
    hyp, wav = take
    client, _ = make_client(hyp)
    r = client.post("/v1/takes", files={"audio": ("t.wav", wav, "audio/wav")}, data={"text": TEXT, "kind": "poem"})
    assert r.status_code == 202, r.text
    d = wait_for(client, r.json()["id"])
    assert d["status"] == "done", d
    res = d["result"]
    assert set(res["scores"]) == {"pronunciation", "fluency", "expression", "pace", "pauses", "completeness"}
    words = res["words"]
    assert [w["text"] for w in words if w["status"] == "missed"] == ["losing"]
    assert [w["text"] for w in words if w["status"] == "mispronounced"] == ["allowance"]
    assert [f["word"] for f in res["fillers"]] == ["um"]
    mids = [p for p in res["pauses"] if p["kind"] == "mid" and p["dur"] >= 0.5]
    assert mids and words[mids[0]["after"]]["text"] == "when"
    assert res["pause_hit_rate"] > 0.6
    assert any("allowance" in t for t in res["tips"]) and len(res["tips"]) <= 3


def test_without_pronunciation_model(take):
    hyp, wav = take
    client, _ = make_client(hyp, pronunciation=NullPronunciationScorer())
    r = client.post("/v1/takes", files={"audio": ("t.wav", wav, "audio/wav")}, data={"text": TEXT})
    res = wait_for(client, r.json()["id"])["result"]
    assert "pronunciation" not in res["scores"] and res["pronunciation_model"] is False


def test_rejects_bad_input(take):
    hyp, wav = take
    client, _ = make_client(hyp)
    assert client.post("/v1/takes", files={"audio": ("x", b"junk", "audio/wav")}, data={"text": TEXT}).status_code == 400
    assert client.post("/v1/takes", files={"audio": ("x", wav, "audio/wav")}, data={"text": " "}).status_code == 400
    assert client.post("/v1/takes", files={"audio": ("x", wav, "audio/wav")}, data={"text": TEXT, "kind": "x"}).status_code == 400
    assert client.get("/v1/takes/nope").status_code == 404


def test_silent_take_fails_with_message(take):
    hyp, _ = take
    client, _ = make_client(hyp)
    from tests.conftest import wav_bytes
    import numpy as np
    r = client.post("/v1/takes", files={"audio": ("s.wav", wav_bytes(np.zeros(16000 * 3, np.float32)), "audio/wav")},
                    data={"text": TEXT})
    d = wait_for(client, r.json()["id"])
    assert d["status"] == "failed" and "silent" in d["error"]


def test_global_daily_limit(take, monkeypatch):
    hyp, wav = take
    monkeypatch.setenv("GLOBAL_DAILY_LIMIT", "1")
    client, _ = make_client(hyp, settings=Settings())
    ok = client.post("/v1/takes", files={"audio": ("t.wav", wav, "audio/wav")}, data={"text": TEXT})
    no = client.post("/v1/takes", files={"audio": ("t.wav", wav, "audio/wav")}, data={"text": TEXT})
    assert ok.status_code == 202 and no.status_code == 429


def test_health():
    client, _ = make_client([])
    assert client.get("/v1/health").json() == {"ready": True, "transcriber": True, "pronunciation": True, "error": None}
