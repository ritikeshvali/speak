from fastapi import APIRouter, Depends

from ..container import Container
from ..schemas import Health
from .deps import services

router = APIRouter(tags=["health"])


@router.get("/v1/health", response_model=Health)
def health(c: Container = Depends(services)) -> Health:
    """Also the warm-up ping: calling it wakes a scaled-to-zero container."""
    return Health(ready=c.transcriber.ready, transcriber=c.transcriber.ready,
                  pronunciation=c.pronunciation.ready, error=c.pronunciation.error)
