import pytest

from tests.conftest import make_client


def test_auth(monkeypatch):
    monkeypatch.setenv("GOOGLE_CLIENT_ID", "client-id")
    monkeypatch.setenv("ALLOWED_EMAILS", "me@gmail.com")
    from app.config import Settings
    client, c = make_client([], settings=Settings())
    assert client.get("/v1/define", params={"w": "dog"}).status_code == 401
    monkeypatch.setattr(c.auth, "_verify", lambda tok: "someone@gmail.com")
    assert client.get("/v1/define", params={"w": "dog"}, headers={"Authorization": "Bearer x"}).status_code == 403
    monkeypatch.setattr(c.auth, "_verify", lambda tok: "me@gmail.com")
    assert client.get("/v1/define", params={"w": "dog"}, headers={"Authorization": "Bearer x"}).status_code == 200


def test_define():
    try:
        from nltk.corpus import wordnet
        wordnet.synsets("dog")
    except LookupError:
        pytest.skip("wordnet data not installed")
    client, _ = make_client([])
    d = client.get("/v1/define", params={"w": "Sinews"}).json()
    assert d["lemma"] == "sinew" and d["senses"][0]["definition"]
