"""Pure analysis of one read-aloud take.

Everything here works on plain data (numpy audio, word lists) so it can be tested
without the neural models. The models live in models.py.
"""

from __future__ import annotations

import difflib
import re
from dataclasses import dataclass, field

import numpy as np

SR = 16000
FILLERS = {"um", "uh", "erm", "er", "hmm", "mm", "ah", "uhm", "umm", "hm"}
WORD_RE = re.compile(r"[A-Za-z0-9][A-Za-z0-9'’\-]*")
# how much a pause is expected after a token ending in this mark (0..1)
BREAK_WEIGHT = {".": 1.0, "!": 1.0, "?": 1.0, ";": 0.8, ":": 0.8, "—": 0.7, "-": 0.6, ",": 0.5}


def norm(word: str) -> str:
    w = word.lower().replace("’", "'")
    w = re.sub(r"[^a-z0-9'\-]", "", w).strip("'-")
    return w


@dataclass
class RefToken:
    text: str          # as printed, with punctuation
    n: str             # normalized
    line: int
    brk: float = 0.0   # how strongly a pause is expected after this token
    kind: str = ""     # "", "comma", "line", "sentence", "stanza"


def ref_tokens(text: str, poem: bool) -> list[RefToken]:
    toks: list[RefToken] = []
    lines = text.split("\n")
    li = 0
    for raw_i, line in enumerate(lines):
        if not line.strip():
            if toks:
                toks[-1].brk, toks[-1].kind = 1.0, "stanza"
            continue
        parts = line.strip().split()
        line_toks = []
        for p in parts:
            n = norm(p)
            if not n:
                # a lone dash or ellipsis: attach its break to the previous token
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


@dataclass
class HypWord:
    w: str
    start: float
    end: float
    prob: float = 1.0

    @property
    def n(self) -> str:
        return norm(self.w)


@dataclass
class Alignment:
    ref_to_hyp: list[int | None]
    status: list[str]                              # ok | sub | missed, per ref token
    extras: list[dict] = field(default_factory=list)  # {after, word, start, end, filler}


def align(ref: list[RefToken], hyp: list[HypWord]) -> Alignment:
    a = [t.n for t in ref]
    b = [h.n for h in hyp]
    r2h: list[int | None] = [None] * len(a)
    status = ["missed"] * len(a)
    extras: list[dict] = []
    sm = difflib.SequenceMatcher(None, a, b, autojunk=False)

    def extra(j: int, after: int):
        h = hyp[j]
        extras.append({"after": after, "word": h.w, "start": h.start, "end": h.end,
                       "filler": h.n in FILLERS})

    for op, i1, i2, j1, j2 in sm.get_opcodes():
        if op == "equal":
            for k in range(i2 - i1):
                r2h[i1 + k] = j1 + k
                status[i1 + k] = "ok"
        elif op == "replace":
            # fillers inside a replaced span are extras, the rest pair up in order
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
        # delete: stays missed
    return Alignment(r2h, status, extras)


def _close(x: str, y: str) -> bool:
    """Same word up to spelling noise (traveller/traveler, 'em/them)."""
    if x == y:
        return True
    return difflib.SequenceMatcher(None, x, y).ratio() >= 0.8


# ---------------------------------------------------------------- energy, pauses

def frames_db(x: np.ndarray, hop: int = 320, win: int = 640) -> tuple[np.ndarray, np.ndarray]:
    n = max(0, (len(x) - win) // hop + 1)
    if n == 0:
        return np.zeros(0), np.zeros(0)
    idx = np.arange(win)[None, :] + hop * np.arange(n)[:, None]
    e = np.mean(x[idx] ** 2, axis=1)
    t = (hop * np.arange(n) + win / 2) / SR
    return t, 10 * np.log10(e + 1e-12)


def silences(x: np.ndarray, min_len: float = 0.15) -> tuple[list[tuple[float, float]], dict]:
    """Silent stretches inside the speech (not before the first word or after the last)."""
    t, db = frames_db(x)
    if len(db) < 10:
        return [], {"noise": 0.0, "loud": 0.0}
    noise, loud = float(np.quantile(db, 0.1)), float(np.quantile(db, 0.97))
    thr = noise + 0.3 * (loud - noise)
    sp = db > thr
    # ignore blips shorter than 60 ms
    out: list[tuple[float, float]] = []
    i = 0
    first = int(np.argmax(sp)) if sp.any() else 0
    last = len(sp) - 1 - int(np.argmax(sp[::-1])) if sp.any() else 0
    i = first
    while i <= last:
        if not sp[i]:
            j = i
            while j <= last and not sp[j]:
                j += 1
            s, e = t[i] - 0.01, t[j - 1] + 0.01
            if e - s >= min_len:
                out.append((float(s), float(e)))
            i = j
        else:
            i += 1
    return out, {"noise": noise, "loud": loud, "dynamic_db": loud - noise}


def envelope(x: np.ndarray, points: int = 600) -> list[float]:
    t, db = frames_db(x)
    if not len(db):
        return []
    lo, hi = np.quantile(db, 0.1), np.quantile(db, 0.97)
    v = np.clip((db - lo) / max(1e-6, hi - lo), 0, 1)
    step = max(1, len(v) // points)
    return [round(float(v[i:i + step].max()), 3) for i in range(0, len(v), step)]


# ---------------------------------------------------------------- pitch

def pitch(x: np.ndarray, points: int = 600) -> dict:
    """Pitch with Praat. Spread in semitones around the median, plus a contour for the chart."""
    import parselmouth

    snd = parselmouth.Sound(x.astype(np.float64), sampling_frequency=SR)
    p = snd.to_pitch(time_step=0.01, pitch_floor=70, pitch_ceiling=450)
    f0 = p.selected_array["frequency"]
    voiced = f0[f0 > 0]
    if len(voiced) < 20:
        return {"median_hz": 0, "spread_st": 0.0, "range_st": 0.0, "contour": []}
    med = float(np.median(voiced))
    st = 12 * np.log2(voiced / med)
    st = st[np.abs(st) < 12]
    contour = np.where(f0 > 0, 12 * np.log2(np.maximum(f0, 1) / med), np.nan)
    step = max(1, len(contour) // points)
    pts = []
    for i in range(0, len(contour), step):
        seg = contour[i:i + step]
        seg = seg[~np.isnan(seg)]
        pts.append(None if not len(seg) else round(float(np.clip(np.median(seg), -12, 12)), 2))
    return {"median_hz": round(med), "spread_st": round(float(st.std()), 2),
            "range_st": round(float(np.quantile(st, 0.95) - np.quantile(st, 0.05)), 1), "contour": pts}


# ---------------------------------------------------------------- pauses vs. text

def attribute_pauses(sil: list[tuple[float, float]], hyp: list[HypWord], al: Alignment,
                     ref: list[RefToken]) -> list[dict]:
    """Each silence, attached to the reference word it follows."""
    h2r: dict[int, int] = {h: r for r, h in enumerate(al.ref_to_hyp) if h is not None}
    out = []
    for s, e in sil:
        # the last spoken word that ends before (or just into) the silence
        j = None
        for k, h in enumerate(hyp):
            if h.end <= s + 0.25:
                j = k
            else:
                break
        if j is None:
            continue
        r = h2r.get(j)
        if r is None:
            # an extra word (filler): attach to the reference word before it
            prev = [h2r[k] for k in range(j, -1, -1) if k in h2r]
            r = prev[0] if prev else None
        if r is None or r >= len(ref) - 1:
            continue
        out.append({"after": r, "start": round(s, 2), "dur": round(e - s, 2),
                    "kind": "boundary" if ref[r].brk >= 0.5 else "mid"})
    # merge two silences attached to the same word
    merged: dict[int, dict] = {}
    for p in out:
        if p["after"] in merged:
            merged[p["after"]]["dur"] = round(merged[p["after"]]["dur"] + p["dur"], 2)
        else:
            merged[p["after"]] = p
    return sorted(merged.values(), key=lambda p: p["start"])


def segments(ref: list[RefToken], al: Alignment, hyp: list[HypWord], total: float,
             max_words: int = 22) -> list[tuple[int, int, float, float]]:
    """Chunks of the text (ending at strong breaks) with the time span they were read in.

    The pronunciation model is trained on single sentences, so a long take is scored
    piece by piece.
    """
    chunks: list[tuple[int, int]] = []
    start = 0
    for i, t in enumerate(ref):
        n = i - start + 1
        if (t.brk >= 1.0 and n >= 4) or (t.brk >= 0.6 and n >= 12) or n >= max_words or i == len(ref) - 1:
            chunks.append((start, i + 1))
            start = i + 1
    out = []
    for i0, i1 in chunks:
        hs = [al.ref_to_hyp[i] for i in range(i0, i1) if al.ref_to_hyp[i] is not None]
        if len(hs) < max(2, (i1 - i0) // 3):
            continue
        t0 = max(0.0, hyp[min(hs)].start - 0.15)
        t1 = min(total, hyp[max(hs)].end + 0.2)
        if t1 - t0 >= 0.6:
            out.append((i0, i1, t0, t1))
    return out


# ---------------------------------------------------------------- scores, tips

def band(v: float, lo: float, hi: float, below: float, above: float) -> int:
    if v < lo:
        s = 100 - (lo - v) * below
    elif v > hi:
        s = 100 - (v - hi) * above
    else:
        s = 100
    return int(round(max(0, min(100, s))))


def summarize(ref: list[RefToken], hyp: list[HypWord], al: Alignment, pauses: list[dict],
              pit: dict, pron: dict | None, poem: bool) -> dict:
    said = [h for h in hyp if h.n not in FILLERS]
    fillers = [e for e in al.extras if e["filler"]]
    if said:
        span = max(0.5, said[-1].end - said[0].start)
    else:
        span = 0.5
    matched = sum(1 for s in al.status if s != "missed")
    wpm = round(len(said) / (span / 60)) if said else 0
    completeness = round(100 * matched / max(1, len(ref)))

    # pauses where the text asks for one
    hit = {p["after"] for p in pauses if p["kind"] == "boundary"}
    want = [(i, t.brk) for i, t in enumerate(ref[:-1]) if t.brk >= 0.5 and al.status[i] != "missed"]
    wsum = sum(w for _, w in want) or 1.0
    rate = sum(w for i, w in want if i in hit) / wsum
    hes = [p for p in pauses if p["kind"] == "mid" and p["dur"] >= 0.5]
    rushed = [i for i, w in want if w >= 0.8 and i not in hit]
    pause_score = int(round(max(0, min(100, 100 * rate / 0.7 - 8 * len(hes)))))

    lo, hi = (100, 150) if poem else (120, 165)
    scores = {
        "pace": band(wpm, lo, hi, 2.5, 2.5),
        "pauses": pause_score,
        "completeness": completeness,
    }
    if pron:
        scores["pronunciation"] = int(round(pron["accuracy"]))
        scores["fluency"] = int(round(pron["fluency"]))
        scores["expression"] = int(round(0.5 * pron["prosodic"] + 0.5 * band(pit["spread_st"], 2.5, 6.5, 35, 10)))
    else:
        mins = span / 60
        scores["fluency"] = int(max(0, 100 - 12 * (len(hes) + len(fillers)) / max(0.5, mins)))
        scores["expression"] = band(pit["spread_st"], 2.5, 6.5, 35, 10) if pit["median_hz"] else 0
    order = ["pronunciation", "fluency", "expression", "pace", "pauses", "completeness"]
    weights = {"pronunciation": 1.5, "fluency": 1.2, "expression": 1.0, "pace": 0.8, "pauses": 0.8, "completeness": 1.0}
    present = [k for k in order if k in scores]
    overall = round(sum(scores[k] * weights[k] for k in present) / sum(weights[k] for k in present))

    return {
        "overall": int(overall),
        "scores": {k: scores[k] for k in present},
        "wpm": wpm,
        "target_wpm": [lo, hi],
        "speaking_seconds": round(span, 1),
        "fillers": [{"word": f["word"], "after": f["after"], "start": round(f["start"], 2)} for f in fillers],
        "hesitations": len(hes),
        "rushed": rushed,
        "pause_hit_rate": round(rate, 2),
        "missed": [i for i, s in enumerate(al.status) if s == "missed"],
        "substituted": [{"i": i, "heard": hyp[al.ref_to_hyp[i]].w} for i, s in enumerate(al.status) if s == "sub"],
    }


def tips(ref: list[RefToken], s: dict, pit: dict, pauses: list[dict], words: list[dict]) -> list[str]:
    out: list[tuple[int, str]] = []
    lo, hi = s["target_wpm"]
    sc = s["scores"]
    bad = [w for w in words if w.get("status") == "mispronounced"]
    if bad:
        names = ", ".join("“" + w["text"].strip('.,;:!?—"') + "”" for w in bad[:3])
        which = "It's marked in red below; tap it" if len(bad) == 1 else "They're marked in red below; tap one"
        out.append((100 - sc.get("pronunciation", 100) + 10, f"Practise {names}. {which} to see which sound slipped."))
    if s["missed"]:
        miss = [ref[i].n for i in s["missed"][:4]]
        out.append((100 - sc["completeness"] + 10, f"Some words didn't come through: {', '.join(miss)}. Slow down and finish each word's last sound."))
    if s["fillers"]:
        out.append((25 + 10 * len(s["fillers"]), f"{len(s['fillers'])} filler sound{'s' if len(s['fillers']) > 1 else ''} crept in. When you lose your place, pause silently instead of saying “um”."))
    mids = [p for p in pauses if p["kind"] == "mid" and p["dur"] >= 0.5]
    if mids:
        w = ref[mids[0]["after"]].text.strip(".,;:!?\"")
        out.append((20 + 10 * len(mids), f"You stopped mid-phrase {len(mids)} time{'s' if len(mids) > 1 else ''}, e.g. after “{w}”. Keep your eyes one phrase ahead of your voice."))
    if s["rushed"]:
        w = ref[s["rushed"][0]].text
        out.append((15 + 5 * len(s["rushed"]), f"You ran through {len(s['rushed'])} sentence or line ends, e.g. after “{w}”. Let full stops land with a short breath."))
    if s["wpm"] > hi:
        out.append((s["wpm"] - hi, f"You read at {s['wpm']} words a minute; aim for {lo} to {hi}. Slower reads as more confident."))
    elif s["wpm"] and s["wpm"] < lo:
        out.append((lo - s["wpm"], f"You read at {s['wpm']} words a minute; aim for {lo} to {hi}. Read a line silently first so the next phrase is ready."))
    if pit["median_hz"] and pit["spread_st"] < 2.5:
        out.append((int((2.5 - pit["spread_st"]) * 20), f"Your pitch stayed in a narrow band ({pit['spread_st']} semitones of spread). Lift the key word in each line and let sentence ends fall."))
    out.sort(key=lambda x: -x[0])
    if not out:
        return ["A clean take. Next time, choose one line to be the emotional peak and build towards it."]
    return [t for _, t in out[:3]]
