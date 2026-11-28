"""Shared route dependencies: the service container and the signed-in user."""

from fastapi import Header, HTTPException, Request

from ..container import Container
from ..services.auth import AuthError, User


def services(request: Request) -> Container:
    return request.app.state.container


def _user(request: Request, authorization: str, required: bool) -> User | None:
    try:
        return services(request).auth.user(authorization, required)
    except AuthError as e:
        raise HTTPException(e.status, e.message)


def current_user(request: Request, authorization: str = Header(default="")) -> User | None:
    """Must be signed in (when sign-in is on)."""
    return _user(request, authorization, required=True)


def optional_user(request: Request, authorization: str = Header(default="")) -> User | None:
    """Signed in or not; a bad token is still rejected."""
    return _user(request, authorization, required=False)
