from fastapi import APIRouter, Depends, HTTPException

from ..container import Container
from ..schemas import Definition
from .deps import current_user, services

router = APIRouter(tags=["dictionary"])


@router.get("/v1/define", response_model=Definition)
def define(w: str, user: str | None = Depends(current_user), c: Container = Depends(services)) -> Definition:
    if not w.strip() or len(w) > 40:
        raise HTTPException(400, "Give one word.")
    return Definition(**c.dictionary.define(w))
