"""Every setting in one place, read from environment variables."""

from __future__ import annotations

import os
from dataclasses import dataclass, field


def _list(name: str, default: str = "") -> list[str]:
    return [x.strip() for x in os.getenv(name, default).split(",") if x.strip()]


@dataclass(frozen=True)
class Settings:
    cors_origins: list[str] = field(default_factory=lambda: _list("CORS_ORIGINS", "http://localhost:8080"))
    # sign-in: the Firebase project id; empty = sign-in off (local development)
    firebase_project_id: str = field(default_factory=lambda: os.getenv("FIREBASE_PROJECT_ID", ""))
    daily_limit: int = field(default_factory=lambda: int(os.getenv("DAILY_LIMIT", "30")))                  # per user
    global_daily_limit: int = field(default_factory=lambda: int(os.getenv("GLOBAL_DAILY_LIMIT", "300")))   # everyone
    # takes
    max_upload_bytes: int = 15 * 1024 * 1024
    max_seconds: float = field(default_factory=lambda: float(os.getenv("MAX_SECONDS", "240")))
    min_seconds: float = 2.0
    job_ttl_seconds: int = 15 * 60
    max_queued: int = 3
    # models
    whisper_model: str = field(default_factory=lambda: os.getenv("WHISPER_MODEL", "base.en"))
    pronunciation: bool = field(default_factory=lambda: os.getenv("PRONUNCIATION", "1") == "1")
    cpu_threads: int = field(default_factory=lambda: int(os.getenv("CPU_THREADS", str(os.cpu_count() or 2))))
    load_models_on_start: bool = field(default_factory=lambda: os.getenv("SKIP_MODEL_LOAD") != "1")
