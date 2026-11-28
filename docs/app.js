/* Speak: read aloud, get scored by the open-source scoring API, learn as you go. */
{
const CFG = window.SPEAK_CONFIG || {};
const API = (CFG.apiBase || "").replace(/\/$/, "");
const PIECES = window.PIECES, NOTES = window.NOTES || {}, INFO = window.INFO || {};
const SECS = [["poems", "Poems"], ["prose", "Speeches and prose"], ["ideas", "Ideas"]];
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
const dayKey = d => { const x = d || new Date(); return x.getFullYear() + "-" + String(x.getMonth() + 1).padStart(2, "0") + "-" + String(x.getDate()).padStart(2, "0"); };
const dayNum = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5);
const words = t => (t.match(/[A-Za-z0-9][A-Za-z0-9'’-]*/g) || []);
const byId = id => PIECES.find(p => p.id === id);
const normW = t => t.toLowerCase().replace(/[^a-z'’-]/g, "").replace(/^['’-]+|['’-]+$/g, "");

let S = {attempts: [], xp: 0, streak: 0, last: ""};
try { const r = localStorage.getItem("speak.v1"); if (r) S = Object.assign(S, JSON.parse(r)); } catch (e) {}
const save = () => { try { localStorage.setItem("speak.v1", JSON.stringify(S)); } catch (e) {} };
let sec = "poems", cur = null;

/* ---------- sign-in (Google Identity Services) ---------- */
let token = null, email = "";
try { token = sessionStorage.getItem("speak.tok"); email = sessionStorage.getItem("speak.email") || ""; } catch (e) {}
function setToken(t) {
  token = t;
  try {
    const p = JSON.parse(atob(t.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
    email = p.email || "";
    sessionStorage.setItem("speak.tok", t); sessionStorage.setItem("speak.email", email);
  } catch (e) {}
  renderAcct();
}
function clearToken() { token = null; try { sessionStorage.removeItem("speak.tok"); } catch (e) {} renderAcct(); }
function renderAcct() {
  const a = $("#acct");
  if (!CFG.googleClientId) { a.innerHTML = ""; return; }
  if (token) { a.innerHTML = `<span class="acct">${esc(email.split("@")[0])}</span>`; return; }
  a.innerHTML = `<button type="button" class="signin pri" id="signin">Sign in</button>`;
  $("#signin").onclick = () => { if (window.google) google.accounts.id.prompt(n => { if (n.isNotDisplayed && n.isNotDisplayed()) toast("Google sign-in couldn't open here. Allow pop-ups and third-party sign-in for this site."); }); };
}
if (CFG.googleClientId) {
  const s = document.createElement("script");
  s.src = "https://accounts.google.com/gsi/client"; s.async = true;
  s.onload = () => {
    google.accounts.id.initialize({client_id: CFG.googleClientId, callback: r => setToken(r.credential), auto_select: true, itp_support: true});
    if (!token) google.accounts.id.prompt();
  };
  document.head.appendChild(s);
}
renderAcct();

async function api(path, opts = {}) {
  if (!API) throw new Error("No API configured in config.js");
  const headers = Object.assign({}, opts.headers || {});
  if (token) headers.Authorization = "Bearer " + token;
  const r = await fetch(API + path, Object.assign({}, opts, {headers}));
  if (r.status === 401) { clearToken(); if (window.google) google.accounts.id.prompt(); throw new Error("Sign in first, then try again."); }
  if (!r.ok) { let m = "Request failed (" + r.status + ")"; try { m = (await r.json()).detail || m; } catch (e) {} throw new Error(m); }
  return r.json();
}

/* ---------- scorer warm-up ---------- */
let ready = false, warming = null;
function dot(cls, txt) { $("#dot").className = "dot " + cls; $("#dotTxt").textContent = txt; }
function warm() {
  if (ready || warming) return;
  const t0 = Date.now();
  dot("", "Waking scorer");
  warming = (async () => {
    while (Date.now() - t0 < 240000) {
      try {
        const w = await fetch(API + "/warm").then(r => r.json());
        if (w.ready) { ready = true; dot("ready", w.pronunciation ? "Scorer ready" : "Scorer ready (basic)"); break; }
        dot("warm", "Loading models");
      } catch (e) { dot("warm", "Waking scorer"); }
      await new Promise(r => setTimeout(r, 4000));
    }
    if (!ready) dot("down", "Scorer offline");
    warming = null;
  })();
}

/* ---------- home ---------- */
function header() {
  const alive = S.last === dayKey() || S.last === dayKey(new Date(Date.now() - 864e5));
  $("#streak").textContent = (alive ? S.streak : 0) + " day streak";
  $("#level").textContent = "Lv " + (1 + Math.floor(S.xp / 400));
  $("#lvlbar").style.width = ((S.xp % 400) / 4) + "%";
}
function best(id) { const a = S.attempts.filter(x => x.id === id); return a.length ? Math.max(...a.map(x => x.overall)) : null; }
function today() { const fresh = PIECES.filter(p => best(p.id) === null); const pool = fresh.length ? fresh : PIECES; return pool[dayNum() % pool.length]; }
function renderHome() {
  header();
  const t = today();
  $("#todayTitle").textContent = t.title;
  $("#todayBy").textContent = t.author + ", " + t.year + " · about " + Math.max(1, Math.round(words(t.text).length / 140)) + " min aloud";
  $("#todayLine").textContent = t.text.split("\n").find(l => l.trim()).trim();
  $("#todayGo").onclick = () => openPiece(t.id);
  const all = PIECES.flatMap(p => Object.keys(p.gloss).filter(k => p.text.toLowerCase().includes(k)).map(k => [p, k]));
  const [wp, wk] = all[(dayNum() * 7) % all.length];
  const wl = wp.text.split("\n").find(l => l.toLowerCase().includes(wk)).trim();
  $("#wod").innerHTML = `<span class="k">Word of the day</span><b>${esc(wk)}</b><span>${esc(wp.gloss[wk])}</span><q>${esc(wl)}</q><span class="k">From ${esc(wp.title)}, ${esc(wp.author)}</span>`;
  $("#wod").onclick = () => openPiece(wp.id);
  $("#chips").innerHTML = SECS.map(([k, n]) => `<button type="button" data-s="${k}" aria-pressed="${k === sec}">${n}</button>`).join("");
  $("#pieces").innerHTML = PIECES.filter(p => p.sec === sec).map(p => {
    const b = best(p.id);
    return `<li><button type="button" data-p="${p.id}"><span><b>${esc(p.title)}</b><span class="m">${esc(p.author)} · ${words(p.text).length} words</span></span><span class="score">${b === null ? "New" : "Best " + b}</span></button></li>`;
  }).join("");
  const rec = S.attempts.slice(-6).reverse();
  $("#recent").innerHTML = rec.length ? rec.map(a => { const p = byId(a.id); return `<li><button type="button" data-p="${esc(a.id)}"><span><b>${esc(p ? p.title : a.id)}</b><span class="m">${esc(a.day)} · ${a.wpm} wpm</span></span><span class="score">${a.overall}</span></button></li>`; }).join("") : `<li class="empty">No takes yet. Today's piece is a good first one.</li>`;
}
$("#chips").addEventListener("click", e => { const b = e.target.closest("button[data-s]"); if (b) { sec = b.dataset.s; renderHome(); } });
document.addEventListener("click", e => { const b = e.target.closest("button[data-p]"); if (b) openPiece(b.dataset.p); });

function show(id) { for (const v of ["home", "read", "result"]) $("#" + v).hidden = v !== id; window.scrollTo(0, 0); }
function para(el, text, cls) { const p = document.createElement("p"); p.textContent = text; if (cls) p.className = cls; el.appendChild(p); return p; }
function toast(t) {
  let d = $("#toast");
  if (!d) { d = document.createElement("div"); d.id = "toast"; d.style.cssText = "position:fixed;top:8px;left:8px;right:8px;z-index:20;background:#ff3b30;color:#fff;padding:10px 12px;border-radius:10px;font-size:14px"; document.body.appendChild(d); d.onclick = () => d.remove(); }
  d.textContent = String(t).slice(0, 220) + " (tap to hide)";
}
window.addEventListener("error", e => toast("Error: " + e.message));

/* ---------- reader ---------- */
function openPiece(id) {
  cur = byId(id); if (!cur) return;
  stopAll();
  $("#rTitle").textContent = cur.title;
  $("#rBy").textContent = cur.author + ", " + cur.year;
  const prose = cur.sec !== "poems";
  $("#rText").className = "text" + (prose ? " prose" : "");
  const blocks = cur.text.split(/\n\s*\n/);
  const lbl = prose ? "What this paragraph means" : (blocks.length > 1 ? "What this verse means" : "What this means");
  $("#rText").innerHTML = blocks.map((b, i) => `<div class="blk">` + b.split("\n").map(line => {
    if (!line.trim()) return "";
    const ind = (line.match(/^ +/) || [""])[0].length;
    const html = line.trim().split(/(\s+)/).map(tok => {
      if (/^\s+$/.test(tok)) return tok;
      const w = normW(tok);
      if (!w) return esc(tok);
      return `<span class="w${cur.gloss[w] ? " g" : ""}" data-w="${esc(w)}">${esc(tok)}</span>`;
    }).join("");
    return `<p${ind ? ' style="padding-left:1.4em"' : ""}>${html}</p>`;
  }).join("") + (NOTES[cur.id] && NOTES[cur.id].p ? `<button type="button" class="mean" data-b="${i}" aria-expanded="false">${lbl}</button><div class="note" id="note${i}" hidden></div>` : "") + `</div>`).join("");
  $("#over").hidden = true; $("#over").textContent = "";
  $("#overBtn").hidden = !(NOTES[cur.id] && NOTES[cur.id].o);
  $("#infoBox").hidden = true; $("#infoBtn").setAttribute("aria-expanded", "false");
  $("#live").textContent = ""; $("#timer").textContent = "0:00";
  show("read");
  warm();
}
$("#goHome").onclick = () => { stopAll(); renderHome(); show("home"); };
$("#back").onclick = () => { stopAll(); renderHome(); show("home"); };
$("#back2").onclick = () => show("read");
$("#sheet").addEventListener("click", e => { if (e.target.id === "sheet" || e.target.id === "shClose") $("#sheet").classList.remove("on"); });

$("#rText").addEventListener("click", async e => {
  const mb = e.target.closest(".mean");
  if (mb) {
    const i = +mb.dataset.b, box = $("#note" + i), open = mb.getAttribute("aria-expanded") === "true";
    mb.setAttribute("aria-expanded", String(!open)); box.hidden = open;
    if (!open && !box.textContent) para(box, NOTES[cur.id].p[i]);
    return;
  }
  const s = e.target.closest(".w"); if (!s) return;
  const old = $("#rText .wm"), was = document.querySelector("#rText .w.sel");
  if (old) old.remove(); if (was) was.classList.remove("sel");
  if (was === s) return;
  s.classList.add("sel");
  const w = s.dataset.w, g = cur.gloss[w], line = s.closest("p");
  const card = document.createElement("div"); card.className = "wm";
  const b = document.createElement("b"); b.textContent = w; card.appendChild(b);
  const m = document.createElement("span"); card.appendChild(m);
  line.after(card);
  if (g) { m.textContent = g; return; }
  m.textContent = "Looking it up…";
  try {
    const d = await api("/define?w=" + encodeURIComponent(w));
    if (!d.senses.length) { m.textContent = "No dictionary entry for this word."; return; }
    m.textContent = "";
    d.senses.slice(0, 3).forEach((x, k) => { const p = document.createElement("div"); p.textContent = (k + 1) + ". (" + x.pos + ") " + x.def; m.appendChild(p); });
  } catch (err) { m.textContent = err.message || "Couldn't look that up."; }
});
$("#overBtn").onclick = () => {
  const o = $("#over");
  if (!o.hidden) { o.hidden = true; return; }
  o.hidden = false;
  if (!o.textContent) para(o, NOTES[cur.id].o);
  o.scrollIntoView({behavior: "smooth", block: "center"});
};
$("#infoBtn").onclick = () => {
  const box = $("#infoBox"), btn = $("#infoBtn"), open = !box.hidden;
  box.hidden = open; btn.setAttribute("aria-expanded", String(!open));
  if (open) return;
  box.innerHTML = "";
  const inf = INFO[cur.id];
  if (inf) { para(box, inf[0]); para(box, inf[1]); } else para(box, "No background for this piece yet.");
};
$("#listen").onclick = () => {
  if (!cur || !window.speechSynthesis) return;
  if (speechSynthesis.speaking) { speechSynthesis.cancel(); return; }
  const u = new SpeechSynthesisUtterance(cur.text.replace(/\s+-\s*/g, ", ")); u.rate = .92; u.lang = "en-GB";
  speechSynthesis.speak(u);
};

/* ---------- recording ---------- */
let mr = null, chunks = [], t0 = 0, tick = null, stream = null, actx = null, raf = 0;
function stopAll() {
  clearInterval(tick); cancelAnimationFrame(raf);
  try { if (mr && mr.state !== "inactive") { mr.onstop = null; mr.stop(); } } catch (e) {}
  if (stream) stream.getTracks().forEach(t => t.stop());
  if (actx) { actx.close().catch(() => {}); actx = null; }
  $("#recBtn").classList.remove("on"); $("#meter").hidden = true;
  if (window.speechSynthesis) speechSynthesis.cancel();
}
function startMeter(st) {
  const m = $("#meter"); m.hidden = false; m.innerHTML = "<b></b>".repeat(8);
  try {
    actx = new (window.AudioContext || window.webkitAudioContext)();
    const an = actx.createAnalyser(); an.fftSize = 512;
    actx.createMediaStreamSource(st).connect(an);
    const buf = new Float32Array(an.fftSize), bars = [...m.children];
    const loop = () => {
      an.getFloatTimeDomainData(buf);
      let e = 0; for (const v of buf) e += v * v;
      const lvl = Math.min(1, Math.sqrt(e / buf.length) * 8);
      bars.forEach((b, i) => { b.style.height = (3 + lvl * 19 * (0.5 + 0.5 * Math.sin(i + Date.now() / 120))) + "px"; });
      raf = requestAnimationFrame(loop);
    };
    loop();
  } catch (e) {}
}
$("#recBtn").onclick = async () => {
  if (mr && mr.state === "recording") { mr.stop(); return; }
  warm();
  try {
    stream = await navigator.mediaDevices.getUserMedia({audio: {echoCancellation: false, noiseSuppression: true, autoGainControl: true}});
  } catch (e) {
    $("#shT").textContent = "Microphone needed";
    $("#shB").innerHTML = "<p>Speak needs the microphone to hear your reading. Allow it in the browser prompt, or in Settings, then Safari, then Microphone.</p>";
    $("#sheet").classList.add("on");
    return;
  }
  const type = ["audio/mp4", "audio/webm;codecs=opus", "audio/webm", ""].find(t => !t || (window.MediaRecorder && MediaRecorder.isTypeSupported(t)));
  mr = new MediaRecorder(stream, type ? {mimeType: type} : undefined);
  chunks = [];
  mr.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
  mr.onstop = () => {
    const blob = new Blob(chunks, {type: mr.mimeType || "audio/mp4"});
    stopAll();
    submit(blob);
  };
  mr.start(1000);
  $("#recBtn").classList.add("on"); startMeter(stream);
  t0 = performance.now();
  tick = setInterval(() => { const s = Math.floor((performance.now() - t0) / 1000); $("#timer").textContent = Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); if (s >= 235 && mr.state === "recording") mr.stop(); }, 250);
  $("#live").textContent = "Recording. Tap the red button when you finish.";
};
$("#file").onchange = e => { const f = e.target.files[0]; e.target.value = ""; if (f) submit(f); };

/* ---------- scoring ---------- */
let lastBlob = null;
async function submit(blob) {
  lastBlob = blob;
  show("result");
  const started = Date.now();
  $("#resBody").innerHTML = `<p style="margin-top:30px"><span class="spin"></span><span id="prog">Listening to your take…</span></p><p class="sample">Scoring runs on open-source models and usually takes 20 to 60 seconds. The first take after a while also wakes the scorer.</p>`;
  const pt = setInterval(() => { const p = $("#prog"); if (p) p.textContent = `Listening to your take… ${Math.round((Date.now() - started) / 1000)} s`; }, 1000);
  try {
    if (warming) await warming;
    const fd = new FormData();
    const ext = (blob.type || "").includes("webm") ? "webm" : (blob.type || "").includes("wav") ? "wav" : "m4a";
    fd.append("audio", blob, "take." + ext);
    fd.append("text", cur.text);
    fd.append("kind", cur.sec === "poems" ? "poem" : "prose");
    const r = await api("/score", {method: "POST", body: fd});
    clearInterval(pt);
    finish(r, URL.createObjectURL(blob));
  } catch (err) {
    clearInterval(pt);
    $("#resBody").innerHTML = `<div class="err"><b>Couldn't score that take.</b><p id="errMsg"></p></div><div class="acts"><button type="button" class="pri" id="retry">Try sending again</button><button type="button" id="again0">Record again</button></div>`;
    $("#errMsg").textContent = err.message || String(err);
    $("#retry").onclick = () => submit(lastBlob);
    $("#again0").onclick = () => openPiece(cur.id);
  }
}

const LABELS = {
  pronunciation: ["Pronunciation", "How clearly each sound came out, from a model trained on human ratings"],
  fluency: ["Fluency", "Smoothness: hesitations, fillers and rhythm"],
  expression: ["Expression", "Pitch and stress that bring the words to life"],
  pace: ["Pace", ""],
  pauses: ["Pauses", "Breaks at commas, line ends and full stops, without stopping mid-phrase"],
  completeness: ["Completeness", "Words read out of the whole text"]
};
function finish(r, url) {
  const prevBest = best(cur.id);
  const d = dayKey(), y = dayKey(new Date(Date.now() - 864e5));
  if (S.last !== d) { S.streak = S.last === y ? S.streak + 1 : 1; S.last = d; }
  const xp = r.overall + (S.streak > 1 ? 10 : 0);
  S.xp += xp;
  S.attempts.push({id: cur.id, day: d, overall: r.overall, wpm: r.wpm, scores: r.scores});
  if (S.attempts.length > 500) S.attempts = S.attempts.slice(-500);
  save(); header();
  const pb = prevBest === null || r.overall > prevBest;
  const sub = {pace: `${r.wpm} wpm, target ${r.target_wpm[0]} to ${r.target_wpm[1]}`, expression: `${r.pitch.spread_st} semitones of pitch spread`, pauses: `${Math.round(r.pause_hit_rate * 100)}% of breaks taken, ${r.hesitations} mid-phrase stop${r.hesitations === 1 ? "" : "s"}`, fluency: `${r.fillers.length} filler${r.fillers.length === 1 ? "" : "s"}, ${r.hesitations} hesitation${r.hesitations === 1 ? "" : "s"}`};
  const rows = Object.entries(r.scores).map(([k, v]) => `<div class="row"><div class="h"><b>${LABELS[k][0]}</b><span>${v}</span></div><div class="bar"><i style="width:${v}%;${v < 60 ? "background:var(--warn)" : ""}"></i></div><div class="note">${esc(sub[k] || LABELS[k][1])}</div></div>`).join("");
  $("#resBody").innerHTML = `
    <div class="big"><div class="n">${r.overall}</div><div class="s"><b>${pb ? (prevBest === null ? "First take" : "New personal best") : "Best is " + prevBest}</b><span>+${xp} XP · ${esc(cur.title)}</span></div></div>
    <div class="met">${rows}</div>
    ${r.pronunciation_model ? "" : `<p class="sample">Pronunciation scoring was unavailable for this take, so these are timing and pitch scores only.</p>`}
    <div class="coach"><h3>Coach</h3><ul id="tips"></ul></div>
    <h2>Your reading</h2>
    <div class="key"><span><span class="ps mid">0.8s</span>stopped mid-phrase</span><span><span class="ps">0.4s</span>pause</span><span><span class="fl">um</span>filler</span><span style="text-decoration:underline wavy var(--rec)">sound slipped</span><span style="text-decoration:line-through">missed</span></div>
    <div class="read2" id="read2"></div>
    <h2>Your take, second by second</h2><div class="fig" id="fig"></div>
    <div class="legend"><span><i style="background:var(--cob)"></i>Loudness</span><span><i style="background:var(--ink)"></i>Pitch</span><span><i style="background:color-mix(in srgb,var(--rec) 30%,transparent)"></i>Pause over 0.5 s</span></div>
    ${url ? `<audio controls src="${url}"></audio>` : ""}
    <div class="acts"><button type="button" class="pri" id="again">Try again</button><button type="button" id="next">Next piece</button></div>`;
  const tl = $("#tips"); r.tips.forEach(s => { const li = document.createElement("li"); li.textContent = s; tl.appendChild(li); });
  renderReading(r);
  $("#again").onclick = () => openPiece(cur.id);
  $("#next").onclick = () => { const list = PIECES.filter(p => p.sec === cur.sec); openPiece(list[(list.indexOf(cur) + 1) % list.length].id); };
  drawTake(r.chart);
}

function renderReading(r) {
  const box = $("#read2");
  let html = "", line = -1, prevLine = -1;
  const lines = cur.text.split("\n");
  const gapAfter = new Set(); { let li = -1; lines.forEach((l, k) => { if (l.trim()) li++; else if (li >= 0) gapAfter.add(li); }); }
  if (r.words[0] && r.words[0].fillers_before) html += r.words[0].fillers_before.map(f => `<span class="fl">${esc(f)}</span>`).join("");
  r.words.forEach((w, i) => {
    if (w.line !== line) { if (line >= 0) html += "</p>" + (gapAfter.has(line) ? `<div class="gap"></div>` : ""); html += "<p>"; line = w.line; }
    const cls = {mispronounced: "mis", missed: "miss", sub: "sub"}[w.status] || "";
    html += `<span class="x ${cls}" data-i="${i}">${esc(w.text)}</span>`;
    if (w.fillers) html += w.fillers.map(f => ` <span class="fl">${esc(f)}</span>`).join("");
    if (w.pause && w.pause.dur >= 0.3) html += ` <span class="ps${w.pause.kind === "mid" ? " mid" : ""}">${w.pause.dur.toFixed(1)}s</span>`;
    html += " ";
  });
  html += "</p>";
  box.innerHTML = html;
  box.onclick = e => {
    const s = e.target.closest(".x"); if (!s) return;
    const old = box.querySelector(".wm"); if (old) old.remove();
    const w = r.words[+s.dataset.i];
    let msg = "";
    if (w.status === "mispronounced") msg = w.phones && w.phones.length ? "Expected " + w.phones.map(p => `/${p.expected}/ but heard ${p.heard ? "/" + p.heard + "/" : "nothing"}`).join(", ") + "." : "This word didn't sound quite right.";
    else if (w.status === "missed") msg = "This word wasn't heard.";
    else if (w.status === "sub") msg = `Heard “${w.heard}” instead.`;
    else return;
    const c = document.createElement("div"); c.className = "wm";
    const b = document.createElement("b"); b.textContent = w.text.replace(/[.,;:!?"]/g, ""); c.appendChild(b);
    const m = document.createElement("span"); m.textContent = msg; c.appendChild(m);
    s.closest("p").after(c);
  };
}

let ro = null;
function drawTake(ch) {
  const s = $("#fig"); if (!s || !ch) return;
  if (ro) ro.disconnect();
  const draw = () => {
    const W = s.clientWidth, H = s.clientHeight; if (!W) return;
    const pad = 10, base = H - 22, mid = 70, X = t => pad + (t / ch.seconds) * (W - 2 * pad);
    let g = "";
    ch.pauses.forEach(p => { g += `<rect x="${X(p.start)}" y="0" width="${Math.max(2, X(p.start + p.dur) - X(p.start))}" height="${H}" style="fill:color-mix(in srgb, var(--rec) ${p.kind === "mid" ? 30 : 14}%, transparent)"/>`; });
    const n = ch.energy.length, cols = Math.min(n, Math.floor((W - 2 * pad) / 3)), bw = (W - 2 * pad) / cols;
    for (let c = 0; c < cols; c++) {
      const a = Math.floor(c * n / cols), b = Math.max(a + 1, Math.floor((c + 1) * n / cols));
      const v = Math.max(...ch.energy.slice(a, b)), h = Math.max(1, v * (base - mid));
      g += `<rect x="${(pad + c * bw).toFixed(1)}" y="${(base - h).toFixed(1)}" width="${Math.max(1, bw - 1).toFixed(1)}" height="${h.toFixed(1)}" rx="1" style="fill:var(--cob)"/>`;
    }
    const pn = ch.pitch.length;
    ch.pitch.forEach((v, k) => { if (v === null) return; g += `<circle cx="${X(k / pn * ch.seconds).toFixed(1)}" cy="${(38 - v * 2.6).toFixed(1)}" r="1.4" style="fill:var(--ink)" opacity=".75"/>`; });
    const m = Math.floor(ch.seconds / 60), sc = Math.round(ch.seconds % 60);
    g += `<text x="${pad}" y="${H - 6}" font-size="12" style="fill:var(--mut)">0:00</text><text x="${W - pad}" y="${H - 6}" font-size="12" text-anchor="end" style="fill:var(--mut)">${m}:${String(sc).padStart(2, "0")}</text>`;
    s.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Loudness and pitch over the take">${g}</svg>`;
  };
  ro = new ResizeObserver(draw); ro.observe(s); draw();
}

if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});
renderHome();
if (API) fetch(API + "/warm").catch(() => {});  // wake the container as soon as the app opens
}
