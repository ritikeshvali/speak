"""Line up what was said (the transcript) with what was written (the text)."""

from __future__ import annotations

import difflib
from dataclasses import dataclass, field

from .text import FILLERS, RefToken, norm


@dataclass
class HypWord:
    """One word as the transcriber heard it."""
    w: str
    start: float
    end: float
    prob: float = 1.0

    @property
    def n(self) -> str:
        return norm(self.w)


@dataclass
class Alignment:
    ref_to_hyp: list[int | None]                       # per text token: index of the heard word, or None
    status: list[str]                                  # per text token: ok | sub | missed
    extras: list[dict] = field(default_factory=list)   # heard words not in the text: {after, word, start, end, filler}


def align(ref: list[RefToken], hyp: list[HypWord]) -> Alignment:
    a = [t.n for t in ref]
    b = [h.n for h in hyp]
    r2h: list[int | None] = [None] * len(a)
    status = ["missed"] * len(a)
    extras: list[dict] = []

    def extra(j: int, after: int) -> None:
        h = hyp[j]
        extras.append({"after": after, "word": h.w, "start": h.start, "end": h.end, "filler": h.n in FILLERS})

    for op, i1, i2, j1, j2 in difflib.SequenceMatcher(None, a, b, autojunk=False).get_opcodes():
        if op == "equal":
            for k in range(i2 - i1):
                r2h[i1 + k], status[i1 + k] = j1 + k, "ok"
        elif op == "replace":
            # fillers inside a replaced span are extras; the rest pair up in order
            js = [j for j in range(j1, j2) if b[j] not in FILLERS]
            for j in range(j1, j2):
                if b[j] in FILLERS:
                    extra(j, i1 - 1)
            for k, i in enumerate(range(i1, i2)):
                if k < len(js):
                    r2h[i] = js[k]
                    status[i] = "ok" if _close(a[i], b[js[k]]) else "sub"
            for j in js[i2 - i1:]:
                extra(j, i2 - 1)
        elif op == "insert":
            for j in range(j1, j2):
                extra(j, i1 - 1)
        # "delete": the text word stays missed
    return Alignment(r2h, status, extras)


def _close(x: str, y: str) -> bool:
    """Same word up to spelling noise (traveller/traveler, 'em/them)."""
    return x == y or difflib.SequenceMatcher(None, x, y).ratio() >= 0.8
