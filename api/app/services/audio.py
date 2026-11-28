"""Audio in and simple signal measurements (no models)."""

from __future__ import annotations

import subprocess

import numpy as np

SR = 16000  # every model here expects 16 kHz mono


class AudioError(ValueError):
    pass


def decode(data: bytes) -> np.ndarray:
    """Any browser recording (mp4/aac, webm/opus, wav, flac) -> 16 kHz mono float32, via ffmpeg."""
    p = subprocess.run(["ffmpeg", "-nostdin", "-loglevel", "error", "-i", "pipe:0", "-ac", "1", "-ar", str(SR),
                        "-f", "f32le", "pipe:1"], input=data, capture_output=True, timeout=60)
    if p.returncode != 0 or not p.stdout:
        raise AudioError("Couldn't read that audio.")
    return np.frombuffer(p.stdout, dtype=np.float32).copy()


def frames_db(x: np.ndarray, hop: int = 320, win: int = 640) -> tuple[np.ndarray, np.ndarray]:
    """Loudness in dB per 40 ms frame (20 ms hop), with each frame's centre time."""
    n = max(0, (len(x) - win) // hop + 1)
    if n == 0:
        return np.zeros(0), np.zeros(0)
    idx = np.arange(win)[None, :] + hop * np.arange(n)[:, None]
    e = np.mean(x[idx] ** 2, axis=1)
    return (hop * np.arange(n) + win / 2) / SR, 10 * np.log10(e + 1e-12)


def silences(x: np.ndarray, min_len: float = 0.15) -> tuple[list[tuple[float, float]], dict]:
    """Silent stretches between the first and last sound, as (start, end) seconds, plus noise levels."""
    t, db = frames_db(x)
    if len(db) < 10:
        return [], {"noise": 0.0, "loud": 0.0, "dynamic_db": 0.0}
    noise, loud = float(np.quantile(db, 0.1)), float(np.quantile(db, 0.97))
    sp = db > noise + 0.3 * (loud - noise)
    out: list[tuple[float, float]] = []
    if sp.any():
        i, last = int(np.argmax(sp)), len(sp) - 1 - int(np.argmax(sp[::-1]))
        while i <= last:
            if sp[i]:
                i += 1
                continue
            j = i
            while j <= last and not sp[j]:
                j += 1
            s, e = t[i] - 0.01, t[j - 1] + 0.01
            if e - s >= min_len:
                out.append((float(s), float(e)))
            i = j
    return out, {"noise": noise, "loud": loud, "dynamic_db": loud - noise}


def envelope(x: np.ndarray, points: int = 600) -> list[float]:
    """Loudness 0..1 downsampled to about `points` values, for the chart."""
    _, db = frames_db(x)
    if not len(db):
        return []
    lo, hi = np.quantile(db, 0.1), np.quantile(db, 0.97)
    v = np.clip((db - lo) / max(1e-6, hi - lo), 0, 1)
    step = max(1, len(v) // points)
    return [round(float(v[i:i + step].max()), 3) for i in range(0, len(v), step)]
