"""The API's JSON contract. The web app reads exactly these shapes."""

from __future__ import annotations

from typing import Literal, Optional

from pydantic import BaseModel


class Phone(BaseModel):
    expected: str
    heard: Optional[str] = None


class PauseRef(BaseModel):
    dur: float
    kind: Literal["boundary", "mid"]


class Word(BaseModel):
    text: str
    line: int
    status: Literal["ok", "sub", "missed", "mispronounced"]
    heard: Optional[str] = None
    confidence: Optional[float] = None
    phones: Optional[list[Phone]] = None
    pause: Optional[PauseRef] = None
    fillers: Optional[list[str]] = None
    fillers_before: Optional[list[str]] = None
    brk: Optional[str] = None


class Pause(BaseModel):
    after: int
    start: float
    dur: float
    kind: Literal["boundary", "mid"]


class Filler(BaseModel):
    word: str
    after: int
    start: float


class Pitch(BaseModel):
    median_hz: int
    spread_st: float
    range_st: float


class Chart(BaseModel):
    seconds: float
    energy: list[float]
    pitch: list[Optional[float]]
    pauses: list[dict]


class ScoreResult(BaseModel):
    overall: int
    scores: dict[str, int]          # pronunciation, fluency, expression, pace, pauses, completeness (0..100)
    wpm: int
    target_wpm: list[int]
    speaking_seconds: float
    fillers: list[Filler]
    hesitations: int
    rushed: list[int]
    pause_hit_rate: float
    missed: list[int]
    pronunciation_model: bool
    pitch: Pitch
    words: list[Word]
    pauses: list[Pause]
    tips: list[str]
    transcript: str
    chart: Chart
    timing: dict[str, float]
    level: dict[str, float]


class Health(BaseModel):
    ready: bool
    transcriber: bool
    pronunciation: bool
    error: Optional[str] = None


class TakeCreated(BaseModel):
    id: str
    status: str


class TakeStatus(BaseModel):
    id: str
    status: Literal["queued", "running", "done", "failed"]
    position: int = 0
    error: Optional[str] = None
    result: Optional[ScoreResult] = None


class Sense(BaseModel):
    pos: str
    definition: str
    example: Optional[str] = None


class Definition(BaseModel):
    word: str
    lemma: str
    senses: list[Sense]
