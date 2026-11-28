"""Submit a recording, then poll for its score."""

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile

from ..container import Container
from ..schemas import TakeCreated, TakeStatus
from ..services.audio import SR, AudioError, decode
from ..services.auth import User
from ..services.jobs import QueueFull
from ..services.rate_limit import LimitReached
from .deps import current_user, services

router = APIRouter(prefix="/v1/takes", tags=["takes"])


@router.post("", response_model=TakeCreated, status_code=202)
def create_take(audio: UploadFile = File(...), text: str = Form(...), kind: str = Form("poem"),
                user: User | None = Depends(current_user), c: Container = Depends(services)) -> TakeCreated:
    s = c.settings
    if kind not in ("poem", "prose"):
        raise HTTPException(400, "kind must be poem or prose.")
    if not text.strip() or len(text) > 6000:
        raise HTTPException(400, "Text missing or too long.")
    data = audio.file.read(s.max_upload_bytes + 1)
    if len(data) > s.max_upload_bytes:
        raise HTTPException(413, "Recording too large.")
    try:
        x = decode(data)
    except AudioError as e:
        raise HTTPException(400, str(e))
    seconds = len(x) / SR
    if seconds < s.min_seconds:
        raise HTTPException(400, "That take is too short.")
    if seconds > s.max_seconds:
        raise HTTPException(400, f"Keep takes under {int(s.max_seconds // 60)} minutes.")
    try:
        c.limiter.take(user.uid if user else None)
    except LimitReached as e:
        raise HTTPException(429, str(e))
    try:
        job = c.jobs.submit(lambda: c.scoring.score(x, text, kind), owner=user.uid if user else None)
    except QueueFull as e:
        raise HTTPException(503, str(e))
    return TakeCreated(id=job.id, status=job.status)


@router.get("/{take_id}", response_model=TakeStatus)
def get_take(take_id: str, user: User | None = Depends(current_user), c: Container = Depends(services)) -> TakeStatus:
    job = c.jobs.get(take_id)
    if not job or job.owner != (user.uid if user else None):   # someone else's take looks like a missing one
        raise HTTPException(404, "Unknown or expired take. Send it again.")
    return TakeStatus(id=job.id, status=job.status, position=c.jobs.position(job.id),
                      error=job.error, result=job.result)
