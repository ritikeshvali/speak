"""Silences in the audio, tied to the words they follow; and splitting a take into sentence-sized chunks."""

from __future__ import annotations

from .alignment import Alignment, HypWord
from .text import RefToken


def attribute_pauses(sil: list[tuple[float, float]], hyp: list[HypWord], al: Alignment,
                     ref: list[RefToken]) -> list[dict]:
    """Each silence -> {after: text index, start, dur, kind: boundary | mid}."""
    h2r = {h: r for r, h in enumerate(al.ref_to_hyp) if h is not None}
    out = []
    for s, e in sil:
        # the last heard word that ends before (or just into) the silence
        j = None
        for k, h in enumerate(hyp):
            if h.end <= s + 0.25:
                j = k
            else:
                break
        if j is None:
            continue
        r = h2r.get(j)
        if r is None:  # an extra word (a filler): use the text word before it
            prev = [h2r[k] for k in range(j, -1, -1) if k in h2r]
            r = prev[0] if prev else None
        if r is None or r >= len(ref) - 1:
            continue
        out.append({"after": r, "start": round(s, 2), "dur": round(e - s, 2),
                    "kind": "boundary" if ref[r].brk >= 0.5 else "mid"})
    merged: dict[int, dict] = {}
    for p in out:  # two silences after the same word count as one pause
        if p["after"] in merged:
            merged[p["after"]]["dur"] = round(merged[p["after"]]["dur"] + p["dur"], 2)
        else:
            merged[p["after"]] = p
    return sorted(merged.values(), key=lambda p: p["start"])


def chunks(ref: list[RefToken], al: Alignment, hyp: list[HypWord], total: float,
           max_words: int = 22) -> list[tuple[int, int, float, float]]:
    """(first token, end token, start s, end s) per sentence-sized piece of the text.

    The pronunciation model was trained on single sentences, so long takes are scored piece by piece.
    """
    spans: list[tuple[int, int]] = []
    start = 0
    for i, t in enumerate(ref):
        n = i - start + 1
        if (t.brk >= 1.0 and n >= 4) or (t.brk >= 0.6 and n >= 12) or n >= max_words or i == len(ref) - 1:
            spans.append((start, i + 1))
            start = i + 1
    out = []
    for i0, i1 in spans:
        hs = [al.ref_to_hyp[i] for i in range(i0, i1) if al.ref_to_hyp[i] is not None]
        if len(hs) < max(2, (i1 - i0) // 3):
            continue
        t0 = max(0.0, hyp[min(hs)].start - 0.15)
        t1 = min(total, hyp[max(hs)].end + 0.2)
        if t1 - t0 >= 0.6:
            out.append((i0, i1, t0, t1))
    return out
