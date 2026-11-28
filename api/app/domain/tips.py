"""Up to three plain-language tips, most important first."""

from __future__ import annotations

from .text import RefToken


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
