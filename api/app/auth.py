"""Google sign-in.

Authentication: Google signs an ID token (a JWT) for whoever signs in; we check
the signature, audience and expiry. Authorization: only emails on ALLOWED_EMAILS
may use the API. With GOOGLE_CLIENT_ID unset, auth is off (local development).
"""

from __future__ import annotations

import os
import time
from collections import defaultdict

from fastapi import Header, HTTPException

GOOGLE_CLIENT_ID = os.getenv("GOOGLE_CLIENT_ID", "")
ALLOWED = {e.strip().lower() for e in os.getenv("ALLOWED_EMAILS", "").split(",") if e.strip()}
DAILY_LIMIT = int(os.getenv("DAILY_LIMIT", "200"))

_verified: dict[str, tuple[str, float]] = {}   # token -> (email, expiry)
_usage: dict[tuple[str, str], int] = defaultdict(int)


def _verify(token: str) -> str:
    hit = _verified.get(token)
    if hit and hit[1] > time.time():
        return hit[0]
    from google.auth.transport import requests as grequests
    from google.oauth2 import id_token

    try:
        info = id_token.verify_oauth2_token(token, grequests.Request(), GOOGLE_CLIENT_ID)
    except ValueError:
        raise HTTPException(401, "Sign-in expired or invalid. Sign in again.")
    if not info.get("email_verified"):
        raise HTTPException(401, "Google account email is not verified.")
    email = info["email"].lower()
    if len(_verified) > 500:
        _verified.clear()
    _verified[token] = (email, float(info.get("exp", time.time() + 300)))
    return email


def require_user(authorization: str = Header(default="")) -> str | None:
    if not GOOGLE_CLIENT_ID:
        return None
    if not authorization.startswith("Bearer "):
        raise HTTPException(401, "Sign in with Google first.")
    email = _verify(authorization.removeprefix("Bearer ").strip())
    if ALLOWED and email not in ALLOWED:
        raise HTTPException(403, "This account isn't allowed to use Speak.")
    return email


def count_use(email: str | None) -> None:
    key = (email or "anon", time.strftime("%Y-%m-%d"))
    _usage[key] += 1
    if _usage[key] > DAILY_LIMIT:
        raise HTTPException(429, "Daily limit reached. Try again tomorrow.")
