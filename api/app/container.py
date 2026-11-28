"""Builds every service once and hands them to the routes. Tests swap any of these."""

from __future__ import annotations

import logging
import threading
from dataclasses import dataclass

from .config import Settings
from .services.auth import FirebaseAuth
from .services.dictionary import WordNetDictionary
from .services.jobs import JobQueue
from .services.pronunciation import NullPronunciationScorer, OpenPronounceScorer, PronunciationScorer
from .services.rate_limit import DailyLimiter
from .services.scoring import ScoringService
from .services.transcriber import Transcriber, WhisperTranscriber

log = logging.getLogger(__name__)


@dataclass
class Container:
    settings: Settings
    transcriber: Transcriber
    pronunciation: PronunciationScorer
    scoring: ScoringService
    jobs: JobQueue
    auth: FirebaseAuth
    limiter: DailyLimiter
    dictionary: WordNetDictionary

    def load_models(self) -> None:
        self.transcriber.load()
        self.pronunciation.load()

    def load_models_in_background(self) -> None:
        threading.Thread(target=self.load_models, daemon=True, name="model-load").start()


def build(settings: Settings | None = None, transcriber: Transcriber | None = None,
          pronunciation: PronunciationScorer | None = None) -> Container:
    s = settings or Settings()
    tr = transcriber or WhisperTranscriber(s.whisper_model, s.cpu_threads)
    pr = pronunciation or (OpenPronounceScorer() if s.pronunciation else NullPronunciationScorer())
    return Container(settings=s, transcriber=tr, pronunciation=pr, scoring=ScoringService(tr, pr),
                     jobs=JobQueue(s.job_ttl_seconds, s.max_queued), auth=FirebaseAuth(s.firebase_project_id),
                     limiter=DailyLimiter(s.daily_limit, s.global_daily_limit), dictionary=WordNetDictionary())
