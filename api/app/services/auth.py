"""Firebase sign-in (Google accounts).

Authentication: the web app signs you in with Firebase, which gives it an ID token (a JWT signed by Google,
valid for an hour). We check the signature, that it was issued for our Firebase project, and that it hasn't
expired; the token's `user_id` is your uid. With no project id configured, sign-in is off (local development).
"""

from __future__ import annotations

import time
from dataclasses import dataclass


class AuthError(Exception):
    def __init__(self, status: int, message: str):
        super().__init__(message)
        self.status, self.message = status, message


@dataclass(frozen=True)
class User:
    uid: str
    email: str = ""
    name: str = ""


class FirebaseAuth:
    def __init__(self, project_id: str):
        self.project_id = project_id
        self._cache: dict[str, tuple[User, float]] = {}  # token -> (user, expiry)

    @property
    def enabled(self) -> bool:
        return bool(self.project_id)

    def user(self, authorization: str, required: bool) -> User | None:
        """The signed-in user, or None when signed out and not required. Raises AuthError otherwise."""
        if not self.enabled:
            return None
        if not authorization.startswith("Bearer "):
            if required:
                raise AuthError(401, "Sign in with Google to score your reading.")
            return None
        return self._verify(authorization.removeprefix("Bearer ").strip())

    def _verify(self, token: str) -> User:
        hit = self._cache.get(token)
        if hit and hit[1] > time.time():
            return hit[0]
        from google.auth.transport import requests as grequests
        from google.oauth2 import id_token

        try:
            info = id_token.verify_firebase_token(token, grequests.Request(), audience=self.project_id)
        except ValueError:
            raise AuthError(401, "Sign-in expired. Sign in again.")
        if not info or not info.get("user_id"):
            raise AuthError(401, "Sign-in expired. Sign in again.")
        user = User(uid=info["user_id"], email=info.get("email", ""), name=info.get("name", ""))
        if len(self._cache) > 500:
            self._cache.clear()
        self._cache[token] = (user, float(info.get("exp", time.time() + 300)))
        return user
