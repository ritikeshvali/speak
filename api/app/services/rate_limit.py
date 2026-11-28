"""Takes per day, per user (or for everyone together when sign-in is off).

Kept in memory, so it resets when the container restarts. Good enough for one replica and a personal app;
move it to Table Storage or Redis before sharing more widely (see ADR-0001).
"""

from __future__ import annotations

import threading
import time
from collections import defaultdict


class LimitReached(Exception):
    pass


class DailyLimiter:
    def __init__(self, limit: int):
        self.limit = limit
        self._counts: dict[tuple[str, str], int] = defaultdict(int)
        self._lock = threading.Lock()

    def take(self, who: str | None) -> None:
        key = (who or "everyone", time.strftime("%Y-%m-%d"))
        with self._lock:
            if self._counts[key] >= self.limit:
                raise LimitReached("Daily limit reached. Try again tomorrow.")
            self._counts[key] += 1
