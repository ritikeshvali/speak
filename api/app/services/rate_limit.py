"""Takes per day: per user, and for all users together (the cost backstop).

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
    def __init__(self, per_user: int, overall: int):
        self.per_user, self.overall = per_user, overall
        self._counts: dict[tuple[str, str], int] = defaultdict(int)
        self._lock = threading.Lock()

    def take(self, who: str | None) -> None:
        day = time.strftime("%Y-%m-%d")
        mine, everyone = (who or "anonymous", day), ("*", day)
        with self._lock:
            if self._counts[everyone] >= self.overall:
                raise LimitReached("Speak is busy today. Try again tomorrow.")
            if self._counts[mine] >= self.per_user:
                raise LimitReached(f"That's {self.per_user} takes today, the daily limit. Try again tomorrow.")
            self._counts[mine] += 1
            self._counts[everyone] += 1
