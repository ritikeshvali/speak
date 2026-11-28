from fastapi import APIRouter, Depends, HTTPException

from ..container import Container
from ..schemas import Definition
from ..services.auth import User
from .deps import optional_user, services

router = APIRouter(tags=["dictionary"])


@router.get("/v1/define", response_model=Definition)
def define(w: str, user: User | None = Depends(optional_user), c: Container = Depends(services)) -> Definition:
    """Open to everyone: reading and word meanings don't need an account."""
    if not w.strip() or len(w) > 40:
        raise HTTPException(400, "Give one word.")
    return Definition(**c.dictionary.define(w))
