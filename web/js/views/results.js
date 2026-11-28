/* Results: send the take, show progress, then scores, the marked-up reading, the chart and tips. */

import {$, esc, sheet, showScreen} from "../core/dom.js";
import * as lib from "../content/library.js";
import {drawTake} from "./chart.js";
import {summarize} from "../core/lipmetrics.js";

const LABELS = {
  pronunciation: ["Pronunciation", "How clearly each sound came out, from a model trained on human ratings"],
  fluency: ["Fluency", "Smoothness: hesitations, fillers and rhythm"],
  expression: ["Expression", "Pitch and stress that bring the words to life"],
  pace: ["Pace", ""],
  pauses: ["Pauses", "Breaks at commas, line ends and full stops, without stopping mid-phrase"],
  completeness: ["Completeness", "Words read out of the whole text"],
};
const STAGE = {uploading: "Sending your take…", queued: "Waiting for the scorer…", running: "Listening to your take…"};

export function createResults({services: {scorer, stats, share}, go, header}) {
  let piece = null, blob = null, face = null;

  async function run(p, b, f = null) {
    piece = p; blob = b; face = f;
    showScreen("result");
    $("#resBody").innerHTML = `<p style="margin-top:30px"><span class="spin"></span><span id="prog">Sending your take…</span></p><p class="sample">Scoring runs on open-source models and takes about twice as long as your reading. The first take after a while also wakes the scorer.</p>`;
    try {
      const result = await scorer.score(blob, piece, pr => {
        const el = $("#prog");
        if (el) el.textContent = (STAGE[pr.stage] || STAGE.running) + (pr.seconds ? ` ${pr.seconds} s` : "");
      });
      render(result);
    } catch (err) {
      $("#resBody").innerHTML = `<div class="err"><b>Couldn't score that take.</b><p id="errMsg"></p></div><div class="acts"><button type="button" class="pri" id="retry">Try sending again</button><button type="button" id="again0">Record again</button></div>`;
      $("#errMsg").textContent = err.message || String(err);
      $("#retry").onclick = () => run(piece, blob);
      $("#again0").onclick = () => go.read(piece.id);
    }
  }

  function render(r) {
    const saved = stats.record(piece.id, r);
    header.render();
    const detail = {
      pace: `${r.wpm} wpm, target ${r.target_wpm[0]} to ${r.target_wpm[1]}`,
      expression: `${r.pitch.spread_st} semitones of pitch spread`,
      pauses: `${Math.round(r.pause_hit_rate * 100)}% of breaks taken, ${r.hesitations} mid-phrase stop${r.hesitations === 1 ? "" : "s"}`,
      fluency: `${r.fillers.length} filler${r.fillers.length === 1 ? "" : "s"}, ${r.hesitations} hesitation${r.hesitations === 1 ? "" : "s"}`,
    };
    const rows = Object.entries(r.scores).map(([k, v]) => `<div class="row"><div class="h"><b>${LABELS[k][0]}</b><span>${v}</span></div><div class="bar"><i style="width:${v}%;${v < 60 ? "background:var(--warn)" : ""}"></i></div><div class="note">${esc(detail[k] || LABELS[k][1])}</div></div>`).join("");
    const headline = saved.prevBest === null ? "First take" : saved.personalBest ? "New personal best" : `Best is ${saved.prevBest}`;
    $("#resBody").innerHTML = `
      <div class="big"><div class="n">${r.overall}</div><div class="s"><b>${headline}</b><span>+${saved.xp} XP · ${esc(piece.title)}</span></div></div>
      <div class="met">${rows}</div>
      ${r.pronunciation_model ? "" : `<p class="sample">Pronunciation scoring was unavailable for this take, so these are timing and pitch scores only.</p>`}
      ${face ? `<div class="lips" id="lips"></div>` : ""}
      <div class="coach"><h3>Coach</h3><ul id="tips"></ul></div>
      <h2>Your reading</h2>
      <div class="key"><span><span class="ps mid">0.8s</span>stopped mid-phrase</span><span><span class="ps">0.4s</span>pause</span><span><span class="fl">um</span>filler</span><span class="k-mis">sound slipped</span><span class="k-miss">missed</span></div>
      <div class="read2" id="read2"></div>
      <h2>Your take, second by second</h2><div class="fig" id="fig"></div>
      <div class="legend"><span><i style="background:var(--cob)"></i>Loudness</span><span><i style="background:var(--ink)"></i>Pitch</span><span><i style="background:color-mix(in srgb,var(--rec) 30%,transparent)"></i>Pause over 0.5 s</span></div>
      <audio controls src="${URL.createObjectURL(blob)}"></audio>
      <div class="acts"><button type="button" class="pri" id="again">Try again</button><button type="button" id="share" ${share.available() ? "" : "hidden"}>Share</button><button type="button" id="next">Next piece</button></div>`;
    for (const t of r.tips) { const li = document.createElement("li"); li.textContent = t; $("#tips").appendChild(li); }
    if (face) renderLips(summarize(face, {syllablesPerSec: r.wpm * 1.45 / 60}));
    renderReading(r);
    drawTake($("#fig"), r.chart);
    $("#again").onclick = () => go.read(piece.id);
    $("#next").onclick = () => go.read(lib.next(piece).id);
    $("#share").onclick = () => shareResult(r);
  }

  async function shareResult(r) {
    const btn = $("#share");
    btn.disabled = true;
    try {
      const link = await share.create(piece, r);
      if (await share.native(link)) return;
      sheet("Share your result", `<p class="sample">Anyone with this link sees your name, the piece and your scores.</p>
        <input id="shareUrl" readonly value="${esc(link.url)}" style="width:100%;font-size:16px;padding:10px;border-radius:10px;border:1px solid var(--line)">
        <div class="acts"><button type="button" class="pri" id="copyLink">Copy link</button>
        <a class="btn" id="wa" href="${esc(link.whatsapp)}" target="_blank" rel="noopener">WhatsApp</a></div>`);
      $("#copyLink").onclick = async () => {
        try { await navigator.clipboard.writeText(link.url); $("#copyLink").textContent = "Copied"; }
        catch (e) { $("#shareUrl").select(); }
      };
    } catch (e) {
      sheet("Couldn't share", `<p>${esc(e.message || e)}</p>`);
    } finally { btn.disabled = false; }
  }

  /** Experimental camera card. Numbers are relative to your face size, so distance from the camera doesn't matter. */
  function renderLips(m) {
    const box = $("#lips");
    const pct = v => Math.round(v * 100);
    const row = (k, v, note) => `<div class="lr"><b>${k}</b><span>${v}</span><em>${note}</em></div>`;
    box.innerHTML = `<h3>Lips and jaw <span class="tag">experimental</span></h3>` + (m.ok ? `
      ${row("Mouth opening", pct(m.opening * 10) / 10 + "%", "Typical gap between the lips while speaking, as a share of face height")}
      ${row("Movement", pct(m.range * 10) / 10 + "%", "How much that gap changed between sounds. More range usually means clearer vowels")}
      ${row("Moves per second", m.movesPerSec.toFixed(1), m.ratio == null ? "Open and close cycles while you spoke" : `About ${pct(m.ratio)}% of your syllable rate`)}
      ${row("Moved with your voice", m.sync.toFixed(2), "Correlation of mouth opening with loudness, 0 to 1")}
      ${lipTrace(m.trace)}` : `<p class="sample">${esc(m.reason || "Not enough to measure.")}</p>`) +
      `<ul>${m.tips.map(t => `<li>${esc(t)}</li>`).join("")}</ul>
      <p class="sample">Face in view ${pct(m.faceRate)}% of the time. Measured on this device; video isn't uploaded or saved. Doesn't affect your score.</p>`;
  }

  function lipTrace(tr) {
    if (!tr || tr.length < 2) return "";
    const W = 320, H = 60, t0 = tr[0][0], t1 = tr.at(-1)[0] || 1, mx = Math.max(...tr.map(p => p[1])) || 1;
    const x = t => ((t - t0) / Math.max(0.001, t1 - t0) * W).toFixed(1);
    const lv = tr.map(p => `${x(p[0])},${(H - p[2] * H).toFixed(1)}`).join(" ");
    const op = tr.map(p => `${x(p[0])},${(H - p[1] / mx * (H - 4)).toFixed(1)}`).join(" ");
    return `<svg class="ltr" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Mouth opening and loudness over time">
      <polygon points="0,${H} ${lv} ${W},${H}" fill="color-mix(in srgb,var(--cob) 18%,transparent)"/>
      <polyline points="${op}" fill="none" stroke="var(--ink)" stroke-width="1.5" vector-effect="non-scaling-stroke"/></svg>
      <div class="legend"><span><i style="background:var(--ink)"></i>Mouth opening</span><span><i style="background:color-mix(in srgb,var(--cob) 30%,transparent)"></i>Loudness</span></div>`;
  }

  /** The text again, marked up: slipped sounds, missed words, fillers, pauses. */
  function renderReading(r) {
    const box = $("#read2");
    const stanzaEnds = new Set();
    let li = -1;
    for (const l of piece.text.split("\n")) { if (l.trim()) li++; else if (li >= 0) stanzaEnds.add(li); }
    let html = (r.words[0]?.fillers_before || []).map(f => `<span class="fl">${esc(f)}</span>`).join(""), line = -1;
    r.words.forEach((w, i) => {
      if (w.line !== line) {
        if (line >= 0) html += "</p>" + (stanzaEnds.has(line) ? `<div class="gap"></div>` : "");
        html += "<p>";
        line = w.line;
      }
      const cls = {mispronounced: "mis", missed: "miss", sub: "sub"}[w.status] || "";
      html += `<span class="x ${cls}" data-i="${i}">${esc(w.text)}</span>`;
      if (w.fillers) html += w.fillers.map(f => ` <span class="fl">${esc(f)}</span>`).join("");
      if (w.pause && w.pause.dur >= 0.3) html += ` <span class="ps${w.pause.kind === "mid" ? " mid" : ""}">${w.pause.dur.toFixed(1)}s</span>`;
      html += " ";
    });
    box.innerHTML = html + "</p>";
    box.onclick = e => {
      const s = e.target.closest(".x");
      if (!s) return;
      box.querySelector(".wm")?.remove();
      const w = r.words[+s.dataset.i];
      const msg = w.status === "mispronounced"
        ? (w.phones?.length ? "Expected " + w.phones.map(p => `/${p.expected}/ but heard ${p.heard ? "/" + p.heard + "/" : "nothing"}`).join(", ") + "." : "This word didn't sound quite right.")
        : w.status === "missed" ? "This word wasn't heard."
        : w.status === "sub" ? `Heard “${w.heard}” instead.` : null;
      if (!msg) return;
      const c = document.createElement("div");
      c.className = "wm";
      const b = document.createElement("b"); b.textContent = w.text.replace(/[.,;:!?"]/g, ""); c.appendChild(b);
      const m = document.createElement("span"); m.textContent = msg; c.appendChild(m);
      s.closest("p").after(c);
    };
  }

  $("#back2").onclick = () => go.read(piece.id);
  return {run};
}
