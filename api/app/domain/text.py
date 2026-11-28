"""The reference text: tokens, and where a reader is expected to pause."""

from __future__ import annotations

import re
from dataclasses import dataclass

FILLERS = {"um", "uh", "erm", "er", "hmm", "mm", "ah", "uhm", "umm", "hm"}
# how strongly a pause is expected after a token ending in this mark (0..1)
BREAK_WEIGHT = {".": 1.0, "!": 1.0, "?": 1.0, ";": 0.8, ":": 0.8, "—": 0.7, "-": 0.6, ",": 0.5}


def norm(word: str) -> str:
    """Lowercase, straight apostrophes, letters/digits/'/- only: 'Disaster,' -> 'disaster'."""
    w = word.lower().replace("’", "'")
    return re.sub(r"[^a-z0-9'\-]", "", w).strip("'-")


@dataclass
class RefToken:
    text: str          # as printed, with punctuation
    n: str             # normalized
    line: int          # index of the non-empty line it sits on
    brk: float = 0.0   # how strongly a pause is expected after it
    kind: str = ""     # "", "comma", "line", "sentence", "stanza"


def ref_tokens(text: str, poem: bool) -> list[RefToken]:
    toks: list[RefToken] = []
    li = 0
    for line in text.split("\n"):
        if not line.strip():
            if toks:
                toks[-1].brk, toks[-1].kind = 1.0, "stanza"
            continue
        line_toks = []
        for p in line.strip().split():
            n = norm(p)
            if not n:
                # a lone dash or ellipsis: give its break to the previous token
                if toks and p.strip(". ") in ("—", "-", "") and toks[-1].brk < 0.7:
                    toks[-1].brk, toks[-1].kind = 0.7, "sentence" if "." in p else "comma"
                continue
            t = RefToken(text=p, n=n, line=li)
            tail = re.sub(r"[\"'”’)\]]+$", "", p)
            for mark, w in BREAK_WEIGHT.items():
                if tail.endswith(mark) and w > t.brk:
                    t.brk = w
                    t.kind = "sentence" if w >= 1.0 else ("comma" if w <= 0.5 else "line")
            toks.append(t)
            line_toks.append(t)
        if poem and line_toks and line_toks[-1].brk < 0.6:
            line_toks[-1].brk, line_toks[-1].kind = 0.6, "line"
        li += 1
    if toks:
        toks[-1].brk, toks[-1].kind = 0.0, ""
    return toks
