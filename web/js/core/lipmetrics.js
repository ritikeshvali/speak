/* Lip movement metrics from face-landmark samples. Pure functions, no DOM, so they're easy to test.

   A sample is {t: seconds, open: lip gap / face height or null when no face, jaw: 0..1 or null, level: 0..1 mic level}.
   "Voiced" frames are ones with a face and a mic level above VOICE, i.e. you were speaking. */

export const VOICE = 0.12;

const median = a => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const quantile = (a, q) => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.max(0, Math.round(q * (s.length - 1))))]; };

export function smooth(a, k = 2) {
  return a.map((_, i) => { let s = 0, n = 0; for (let j = i - k; j <= i + k; j++) if (j >= 0 && j < a.length) { s += a[j]; n++; } return s / n; });
}

export function pearson(x, y) {
  const n = x.length; if (n < 3) return 0;
  const mx = x.reduce((a, b) => a + b) / n, my = y.reduce((a, b) => a + b) / n;
  let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < n; i++) { const dx = x[i] - mx, dy = y[i] - my; sxy += dx * dy; sxx += dx * dx; syy += dy * dy; }
  return sxx && syy ? sxy / Math.sqrt(sxx * syy) : 0;
}

/** Count open-close cycles: a peak counts once the signal has fallen by `drop` since it. */
export function countPeaks(a, drop) {
  let peaks = 0, hi = -Infinity, lo = Infinity, rising = true;
  for (const v of a) {
    if (rising) { if (v > hi) hi = v; else if (hi - v >= drop) { peaks++; rising = false; lo = v; } }
    else { if (v < lo) lo = v; else if (v - lo >= drop) { rising = true; hi = v; } }
  }
  return peaks;
}

/** Summarise a take. `syllablesPerSec` (optional) lets us compare mouth movements with how fast you spoke. */
export function summarize(samples, {syllablesPerSec = null} = {}) {
  const faced = samples.filter(s => s.open != null);
  const faceRate = samples.length ? faced.length / samples.length : 0;
  if (faced.length < 15) return {ok: false, faceRate, reason: samples.length ? "Couldn't see your face clearly enough to measure." : "The camera didn't send any frames."};

  const voiced = faced.filter(s => s.level > VOICE);
  const fps = samples.length > 1 ? (samples.length - 1) / Math.max(0.001, samples.at(-1).t - samples[0].t) : 25;
  const voicedSec = voiced.length / fps;

  const openV = voiced.map(s => s.open);
  const opening = median(openV);                                  // typical lip gap while speaking
  const range = quantile(openV, 0.9) - quantile(openV, 0.1);       // how much it varies: articulation
  const jaw = median(voiced.map(s => s.jaw ?? 0));

  const sm = smooth(faced.map(s => s.open));
  const sync = pearson(sm, smooth(faced.map(s => s.level)));       // does the mouth move with the voice?
  const moves = countPeaks(smooth(openV, 1), Math.max(0.006, range * 0.3));
  const movesPerSec = voicedSec > 0 ? moves / voicedSec : 0;
  const ratio = syllablesPerSec ? movesPerSec / syllablesPerSec : null;

  const tips = [];
  if (faceRate < 0.6) tips.push("Your face was out of frame for a lot of the take. Prop the phone at eye level, about an arm's length away, facing a light.");
  if (voiced.length >= 15) {
    if (jaw < 0.1 && opening < 0.035) tips.push("Your mouth stayed fairly closed. Let the jaw drop on open vowels like the 'a' in 'father' and the 'o' in 'go'.");
    if (range < 0.02) tips.push("Little change in mouth shape between sounds. Exaggerate the vowels for one read-through, then bring it back.");
    if (ratio != null && ratio < 0.45) tips.push("Fewer mouth movements than syllables, so words may be running together. Try slowing down and finishing each word.");
    if (sync < 0.15) tips.push("Mouth movement and voice didn't line up much. That's often poor lighting, but it can also be mumbling.");
  } else tips.push("Not enough speaking with your face in view to judge articulation.");
  if (!tips.length) tips.push("Your mouth movement tracked your voice well. Nothing to fix here.");

  return {
    ok: voiced.length >= 15, faceRate, voicedSec,
    opening, range, jaw, sync, movesPerSec, ratio, tips,
    trace: downsample(faced.map(s => [s.t, s.open, s.level]), 160),
  };
}

function downsample(a, n) {
  if (a.length <= n) return a;
  const step = a.length / n;
  return Array.from({length: n}, (_, i) => a[Math.floor(i * step)]);
}
