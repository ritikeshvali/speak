"""A tiny in-process job queue: one worker thread, results kept for a while.

Scoring takes about twice as long as the recording, so the web app submits a take and polls for the result
instead of holding one request open (Azure Container Apps cuts requests at 240 s).
"""

from __future__ import annotations

import logging
import queue
import threading
import time
import uuid
from dataclasses import dataclass, field
from typing import Any, Callable

log = logging.getLogger(__name__)


class QueueFull(Exception):
    """Too many takes waiting; the caller should try again shortly."""


class JobRejected(Exception):
    """Raise inside a job for a problem the user should see (e.g. no speech heard)."""


@dataclass
class Job:
    id: str
    owner: str | None = None        # uid of whoever submitted it
    status: str = "queued"          # queued | running | done | failed
    result: Any = None
    error: str | None = None
    created: float = field(default_factory=time.time)
    finished: float | None = None


class JobQueue:
    def __init__(self, ttl_seconds: int = 900, max_queued: int = 3):
        self.ttl, self.max_queued = ttl_seconds, max_queued
        self._jobs: dict[str, Job] = {}
        self._q: queue.Queue[tuple[Job, Callable[[], Any]]] = queue.Queue()
        self._lock = threading.Lock()
        threading.Thread(target=self._work, daemon=True, name="jobs").start()

    def submit(self, fn: Callable[[], Any], owner: str | None = None) -> Job:
        job = Job(id=uuid.uuid4().hex[:16], owner=owner)
        with self._lock:
            self._purge()
            if sum(1 for j in self._jobs.values() if j.status == "queued") >= self.max_queued:
                raise QueueFull("Speak is busy right now. Try again in a minute.")
            self._jobs[job.id] = job
        self._q.put((job, fn))
        return job

    def get(self, job_id: str) -> Job | None:
        with self._lock:
            return self._jobs.get(job_id)

    def position(self, job_id: str) -> int:
        """How many queued jobs are ahead of this one."""
        with self._lock:
            mine = self._jobs.get(job_id)
            return 0 if not mine else sum(1 for j in self._jobs.values() if j.status == "queued" and j.created < mine.created)

    def _work(self) -> None:
        while True:
            job, fn = self._q.get()
            job.status = "running"
            try:
                job.result, job.status = fn(), "done"
            except JobRejected as e:
                job.error, job.status = str(e), "failed"
            except Exception:
                log.exception("job %s crashed", job.id)
                job.error, job.status = "Scoring failed on the server. Try again.", "failed"
            job.finished = time.time()

    def _purge(self) -> None:
        cutoff = time.time() - self.ttl
        for k in [k for k, j in self._jobs.items() if j.finished and j.finished < cutoff]:
            del self._jobs[k]
