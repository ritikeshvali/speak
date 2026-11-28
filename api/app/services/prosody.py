"""Pitch, measured with Praat (via parselmouth)."""

from __future__ import annotations

import numpy as np

from .audio import SR


def pitch(x: np.ndarray, points: int = 600) -> dict:
    """Median pitch, spread in semitones around it, and a contour for the chart."""
    import parselmouth

    f0 = parselmouth.Sound(x.astype(np.float64), sampling_frequency=SR) \
        .to_pitch(time_step=0.01, pitch_floor=70, pitch_ceiling=450).selected_array["frequency"]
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
