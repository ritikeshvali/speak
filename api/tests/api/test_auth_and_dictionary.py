import pytest

from app.services.auth import User
from tests.conftest import TEXT, make_client, wait_for


@pytest.fixture
def signed_in(monkeypatch, take):
    """Sign-in on, with tokens "tok-a" and "tok-b" for two users."""
    monkeypatch.setenv("FIREBASE_PROJECT_ID", "speak-test")
    from app.config import Settings
    hyp, wav = take
    client, c = make_client(hyp, settings=Settings())
    users = {"tok-a": User("uid-a", "a@gmail.com"), "tok-b": User("uid-b", "b@gmail.com")}

    def verify(tok):
        from app.services.auth import AuthError
        if tok not in users:
            raise AuthError(401, "Sign-in expired. Sign in again.")
        return users[tok]
    monkeypatch.setattr(c.auth, "_verify", verify)
    return client, wav


def post(client, wav, token=None):
    h = {"Authorization": f"Bearer {token}"} if token else {}
    return client.post("/v1/takes", files={"audio": ("t.wav", wav, "audio/wav")}, data={"text": TEXT}, headers=h)


def test_takes_need_sign_in(signed_in):
    client, wav = signed_in
    assert post(client, wav).status_code == 401
    assert post(client, wav, "forged").status_code == 401
    assert post(client, wav, "tok-a").status_code == 202


def test_only_the_owner_sees_a_take(signed_in):
    client, wav = signed_in
    take_id = post(client, wav, "tok-a").json()["id"]
    assert client.get(f"/v1/takes/{take_id}", headers={"Authorization": "Bearer tok-b"}).status_code == 404
    assert client.get(f"/v1/takes/{take_id}").status_code == 401
    mine = client.get(f"/v1/takes/{take_id}", headers={"Authorization": "Bearer tok-a"})
    assert mine.status_code == 200


def test_dictionary_is_open(signed_in):
    client, _ = signed_in
    try:
        from nltk.corpus import wordnet
        wordnet.synsets("dog")
    except LookupError:
        pytest.skip("wordnet data not installed")
    assert client.get("/v1/define", params={"w": "dog"}).status_code == 200
    assert client.get("/v1/define", params={"w": "dog"}, headers={"Authorization": "Bearer forged"}).status_code == 401


def test_per_user_limit(monkeypatch, take):
    monkeypatch.setenv("FIREBASE_PROJECT_ID", "speak-test")
    monkeypatch.setenv("DAILY_LIMIT", "1")
    from app.config import Settings
    hyp, wav = take
    client, c = make_client(hyp, settings=Settings())
    monkeypatch.setattr(c.auth, "_verify", lambda tok: User(tok))
    assert post(client, wav, "alice").status_code == 202
    assert post(client, wav, "alice").status_code == 429
    assert post(client, wav, "bob").status_code == 202   # limits are per user


def test_define():
    try:
        from nltk.corpus import wordnet
        wordnet.synsets("dog")
    except LookupError:
        pytest.skip("wordnet data not installed")
    client, _ = make_client([])
    d = client.get("/v1/define", params={"w": "Sinews"}).json()
    assert d["lemma"] == "sinew" and d["senses"][0]["definition"]
