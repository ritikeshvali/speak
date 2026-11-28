"""Shared route dependencies: the service container and the signed-in user."""

from fastapi import Header, HTTPException, Request

from ..container import Container
from ..services.auth import AuthError


def services(request: Request) -> Container:
    return request.app.state.container


def current_user(request: Request, authorization: str = Header(default="")) -> str | None:
    try:
        return services(request).auth.user(authorization)
    except AuthError as e:
        raise HTTPException(e.status, e.message)
