"""Google sign-in. Authentication: Google signs an ID token and we check it.
Authorization: only emails on the allowlist get in. With no client id configured, sign-in is off."""

from __future__ import annotations

import time


class AuthError(Exception):
    def __init__(self, status: int, message: str):
        super().__init__(message)
        self.status, self.message = status, message


class GoogleAuth:
    def __init__(self, client_id: str, allowed: frozenset[str]):
        self.client_id, self.allowed = client_id, allowed
        self._cache: dict[str, tuple[str, float]] = {}  # token -> (email, expiry)

    @property
    def enabled(self) -> bool:
        return bool(self.client_id)

    def user(self, authorization: str) -> str | None:
        """The caller's email, None when sign-in is off; raises AuthError otherwise."""
        if not self.enabled:
            return None
        if not authorization.startswith("Bearer "):
            raise AuthError(401, "Sign in with Google first.")
        email = self._verify(authorization.removeprefix("Bearer ").strip())
        if self.allowed and email not in self.allowed:
            raise AuthError(403, "This account isn't allowed to use Speak.")
        return email

    def _verify(self, token: str) -> str:
        hit = self._cache.get(token)
        if hit and hit[1] > time.time():
            return hit[0]
        from google.auth.transport import requests as grequests
        from google.oauth2 import id_token

        try:
            info = id_token.verify_oauth2_token(token, grequests.Request(), self.client_id)
        except ValueError:
            raise AuthError(401, "Sign-in expired or invalid. Sign in again.")
        if not info.get("email_verified"):
            raise AuthError(401, "Google account email is not verified.")
        if len(self._cache) > 500:
            self._cache.clear()
        self._cache[token] = (info["email"].lower(), float(info.get("exp", time.time() + 300)))
        return self._cache[token][0]
