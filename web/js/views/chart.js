/* "Your take, second by second": loudness bars, pitch dots, long pauses shaded. Redraws on resize. */

let observer = null;

export function drawTake(el, ch) {
  if (!el || !ch) return;
  if (observer) observer.disconnect();
  const draw = () => {
    const W = el.clientWidth, H = el.clientHeight;
    if (!W) return;
    const pad = 10, base = H - 22, mid = 70, X = t => pad + (t / ch.seconds) * (W - 2 * pad);
    let g = "";
    for (const p of ch.pauses) {
      g += `<rect x="${X(p.start)}" y="0" width="${Math.max(2, X(p.start + p.dur) - X(p.start))}" height="${H}" style="fill:color-mix(in srgb, var(--rec) ${p.kind === "mid" ? 30 : 14}%, transparent)"/>`;
    }
    const n = ch.energy.length, cols = Math.min(n, Math.floor((W - 2 * pad) / 3)), bw = (W - 2 * pad) / cols;
    for (let c = 0; c < cols; c++) {
      const a = Math.floor(c * n / cols), b = Math.max(a + 1, Math.floor((c + 1) * n / cols));
      const h = Math.max(1, Math.max(...ch.energy.slice(a, b)) * (base - mid));
      g += `<rect x="${(pad + c * bw).toFixed(1)}" y="${(base - h).toFixed(1)}" width="${Math.max(1, bw - 1).toFixed(1)}" height="${h.toFixed(1)}" rx="1" style="fill:var(--cob)"/>`;
    }
    const pn = ch.pitch.length;
    ch.pitch.forEach((v, k) => {
      if (v !== null) g += `<circle cx="${X(k / pn * ch.seconds).toFixed(1)}" cy="${(38 - v * 2.6).toFixed(1)}" r="1.4" style="fill:var(--ink)" opacity=".75"/>`;
    });
    const end = `${Math.floor(ch.seconds / 60)}:${String(Math.round(ch.seconds % 60)).padStart(2, "0")}`;
    g += `<text x="${pad}" y="${H - 6}" font-size="12" style="fill:var(--mut)">0:00</text><text x="${W - pad}" y="${H - 6}" font-size="12" text-anchor="end" style="fill:var(--mut)">${end}</text>`;
    el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Loudness and pitch over the take">${g}</svg>`;
  };
  observer = new ResizeObserver(draw);
  observer.observe(el);
  draw();
}
