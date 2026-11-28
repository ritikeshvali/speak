"""Turn alignment, pauses, pitch and pronunciation into the six scores."""

from __future__ import annotations

from .alignment import Alignment, HypWord
from .text import FILLERS, RefToken

# words per minute that read well aloud (starting guesses; tune after real use)
PACE = {"poem": (100, 150), "prose": (120, 165)}
# a pitch spread under 2.5 semitones sounds flat; over 6.5 sounds sing-song
PITCH_SPREAD = (2.5, 6.5)
WEIGHTS = {"pronunciation": 1.5, "fluency": 1.2, "expression": 1.0, "pace": 0.8, "pauses": 0.8, "completeness": 1.0}
ORDER = list(WEIGHTS)


def band(v: float, lo: float, hi: float, below: float, above: float) -> int:
    """100 inside [lo, hi], falling by `below`/`above` points per unit outside, clamped to 0..100."""
    s = 100 - (lo - v) * below if v < lo else 100 - (v - hi) * above if v > hi else 100
    return int(round(max(0, min(100, s))))


def summarize(ref: list[RefToken], hyp: list[HypWord], al: Alignment, pauses: list[dict],
              pitch: dict, pron: dict | None, kind: str) -> dict:
    said = [h for h in hyp if h.n not in FILLERS]
    fillers = [e for e in al.extras if e["filler"]]
    span = max(0.5, said[-1].end - said[0].start) if said else 0.5
    wpm = round(len(said) / (span / 60)) if said else 0
    completeness = round(100 * sum(1 for s in al.status if s != "missed") / max(1, len(ref)))

    # did the reader pause where the text asks for one?
    hit = {p["after"] for p in pauses if p["kind"] == "boundary"}
    want = [(i, t.brk) for i, t in enumerate(ref[:-1]) if t.brk >= 0.5 and al.status[i] != "missed"]
    rate = sum(w for i, w in want if i in hit) / (sum(w for _, w in want) or 1.0)
    hesitations = [p for p in pauses if p["kind"] == "mid" and p["dur"] >= 0.5]
    rushed = [i for i, w in want if w >= 0.8 and i not in hit]

    lo, hi = PACE[kind]
    pitch_score = band(pitch["spread_st"], *PITCH_SPREAD, 35, 10) if pitch["median_hz"] else 0
    scores = {
        "pace": band(wpm, lo, hi, 2.5, 2.5),
        "pauses": int(round(max(0, min(100, 100 * rate / 0.7 - 8 * len(hesitations))))),
        "completeness": completeness,
    }
    if pron:
        scores["pronunciation"] = int(round(pron["accuracy"]))
        scores["fluency"] = int(round(pron["fluency"]))
        scores["expression"] = int(round(0.5 * pron["prosodic"] + 0.5 * pitch_score))
    else:
        per_min = (len(hesitations) + len(fillers)) / max(0.5, span / 60)
        scores["fluency"] = int(max(0, 100 - 12 * per_min))
        scores["expression"] = pitch_score
    present = [k for k in ORDER if k in scores]
    overall = round(sum(scores[k] * WEIGHTS[k] for k in present) / sum(WEIGHTS[k] for k in present))

    return {
        "overall": int(overall),
        "scores": {k: scores[k] for k in present},
        "wpm": wpm,
        "target_wpm": [lo, hi],
        "speaking_seconds": round(span, 1),
        "fillers": [{"word": f["word"], "after": f["after"], "start": round(f["start"], 2)} for f in fillers],
        "hesitations": len(hesitations),
        "rushed": rushed,
        "pause_hit_rate": round(rate, 2),
        "missed": [i for i, s in enumerate(al.status) if s == "missed"],
    }
