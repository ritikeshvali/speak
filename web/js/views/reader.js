/* Reader: the piece, word meanings, verse notes, background, and the record dock. */

import {$, esc, para, sheet, showScreen, toast} from "../core/dom.js";
import * as lib from "../content/library.js";

const STATUS = {waking: ["", "Waking scorer"], loading: ["warm", "Loading models"], ready: ["ready", "Scorer ready"],
                basic: ["ready", "Scorer ready (basic)"], offline: ["down", "Scorer offline"]};
const MAX_SECONDS = 235;

export function createReader({services: {scorer, recorder, dictionary, speech, auth, lips}, go}) {
  let piece = null, tick = null;

  function renderText() {
    const prose = piece.sec !== "poems";
    const notes = lib.notesFor(piece.id);
    const blocks = piece.text.split(/\n\s*\n/);
    const label = prose ? "What this paragraph means" : blocks.length > 1 ? "What this verse means" : "What this means";
    $("#rText").className = "text" + (prose ? " prose" : "");
    $("#rText").innerHTML = blocks.map((b, i) => `<div class="blk">${b.split("\n").filter(l => l.trim()).map(line => {
      const indent = (line.match(/^ +/) || [""])[0].length;
      const html = line.trim().split(/(\s+)/).map(tok => {
        if (/^\s+$/.test(tok)) return tok;
        const w = lib.normWord(tok);
        return w ? `<span class="w${piece.gloss[w] ? " g" : ""}" data-w="${esc(w)}">${esc(tok)}</span>` : esc(tok);
      }).join("");
      return `<p${indent ? ' class="ind"' : ""}>${html}</p>`;
    }).join("")}${notes.p ? `<button type="button" class="mean" data-b="${i}" aria-expanded="false">${label}</button><div class="vnote" id="note${i}" hidden></div>` : ""}</div>`).join("");
  }

  function open(id) {
    piece = lib.byId(id);
    if (!piece) return go.home();
    stop();
    $("#rTitle").textContent = piece.title;
    $("#rBy").textContent = `${piece.author}, ${piece.year}`;
    renderText();
    $("#over").hidden = true; $("#over").textContent = "";
    $("#overBtn").hidden = !lib.notesFor(piece.id).o;
    $("#infoBox").hidden = true; $("#infoBtn").setAttribute("aria-expanded", "false");
    $("#live").textContent = ""; $("#timer").textContent = "0:00";
    showScreen("read");
    scorer.warm(setStatus);
  }

  function setStatus(s) {
    const [cls, txt] = STATUS[s] || STATUS.waking;
    $("#dot").className = "dot " + cls;
    $("#dotTxt").textContent = txt;
  }

  async function showMeaning(span) {
    const old = $("#rText .wm"), was = $("#rText .w.sel");
    if (old) old.remove();
    if (was) was.classList.remove("sel");
    if (was === span) return;
    span.classList.add("sel");
    const card = document.createElement("div");
    card.className = "wm";
    const b = document.createElement("b"); b.textContent = span.dataset.w; card.appendChild(b);
    const m = document.createElement("span"); m.textContent = "Looking it up…"; card.appendChild(m);
    span.closest("p").after(card);
    try {
      const d = await dictionary.define(span.dataset.w, piece);
      m.textContent = "";
      if (!d.senses.length) { m.textContent = "No dictionary entry for this word."; return; }
      d.senses.forEach((x, k) => {
        const row = document.createElement("div");
        row.textContent = d.source === "glossary" ? x.definition : `${k + 1}. (${x.pos}) ${x.definition}`;
        m.appendChild(row);
      });
    } catch (e) { m.textContent = e.message || "Couldn't look that up."; }
  }

  function toggleNote(btn) {
    const i = +btn.dataset.b, box = $("#note" + i), open = btn.getAttribute("aria-expanded") === "true";
    btn.setAttribute("aria-expanded", String(!open));
    box.hidden = open;
    if (!open && !box.textContent) para(box, lib.notesFor(piece.id).p[i]);
  }

  // ---- recording
  function stop() {
    clearInterval(tick);
    recorder.cancel();
    lips.cancel();
    $("#cam").hidden = true;
    speech.stop();
    $("#recBtn").classList.remove("on");
    $("#meter").hidden = true;
  }

  async function toggleRecord() {
    if (recorder.recording) {
      clearInterval(tick);
      $("#recBtn").classList.remove("on");
      $("#meter").hidden = true;
      const face = lips.stop();
      $("#cam").hidden = true;
      const blob = await recorder.stop();
      if (blob) go.result(piece, blob, face);
      return;
    }
    if (auth.enabled && !auth.user()) return askSignIn();
    scorer.warm(setStatus);
    const bars = $("#meter");
    bars.innerHTML = "<b></b>".repeat(8);
    let level = 0;
    try {
      await recorder.start(l => { level = l; [...bars.children].forEach((b, i) => {
        b.style.height = (3 + l * 19 * (0.5 + 0.5 * Math.sin(i + Date.now() / 120))) + "px";
      }); });
    } catch (e) {
      sheet("Microphone needed", "<p>Speak needs the microphone to hear your reading. Allow it in the browser prompt, or in Settings, then Safari, then Microphone.</p>");
      return;
    }
    bars.hidden = false;
    $("#recBtn").classList.add("on");
    if (lips.enabled) {                          // camera is optional: if it fails, the audio take carries on
      const cam = $("#cam");
      cam.hidden = false;
      lips.start(cam, () => level).catch(e => { cam.hidden = true; toast("Camera off for this take: " + (e.message || e)); });
    }
    $("#live").textContent = "Recording. Tap the red button when you finish.";
    const t0 = performance.now();
    tick = setInterval(() => {
      const s = Math.floor((performance.now() - t0) / 1000);
      $("#timer").textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
      if (s >= MAX_SECONDS && recorder.recording) toggleRecord();
    }, 250);
  }

  function askSignIn() {
    sheet("Sign in to score your reading", `<p>Scores, best results and your streak are saved to your Google account, so they're there on any device.</p>
      <div class="acts"><button type="button" class="pri" id="gsi">Sign in with Google</button></div>`);
    $("#gsi").onclick = async () => { $("#sheet").classList.remove("on"); await auth.signIn(); };
  }

  // ---- events (bound once)
  $("#rText").addEventListener("click", e => {
    const mb = e.target.closest(".mean");
    if (mb) return toggleNote(mb);
    const w = e.target.closest(".w");
    if (w) showMeaning(w);
  });
  $("#overBtn").onclick = () => {
    const o = $("#over");
    if (!o.hidden) { o.hidden = true; return; }
    o.hidden = false;
    if (!o.textContent) para(o, lib.notesFor(piece.id).o);
    o.scrollIntoView({behavior: "smooth", block: "center"});
  };
  $("#infoBtn").onclick = () => {
    const box = $("#infoBox"), open = !box.hidden;
    box.hidden = open;
    $("#infoBtn").setAttribute("aria-expanded", String(!open));
    if (open) return;
    box.innerHTML = "";
    const who = lib.authorFor(piece), ctx = lib.infoFor(piece.id);
    if (who) {
      const h = document.createElement("h4"); h.textContent = "About " + who.name; box.appendChild(h);
      para(box, who.bio);
      const more = lib.piecesBy(piece.a).filter(p => p.id !== piece.id);
      if (more.length) {
        const m = document.createElement("p"); m.className = "more";
        m.append("Also in Speak: ");
        more.forEach((p, i) => { const b = document.createElement("button"); b.type = "button"; b.className = "link"; b.textContent = p.title; b.onclick = () => go.read(p.id); m.append(...(i ? [", ", b] : [b])); });
        box.appendChild(m);
      }
    }
    if (ctx) { const h = document.createElement("h4"); h.textContent = "About this piece"; box.appendChild(h); para(box, ctx); }
    if (!who && !ctx) para(box, "No background for this piece yet.");
  };
  function camLabel() {
    const b = $("#camBtn");
    b.hidden = !lips.supported;
    b.setAttribute("aria-pressed", String(lips.enabled));
    b.textContent = lips.enabled ? "Camera on" : "Camera";
  }
  $("#camBtn").onclick = () => {
    if (!lips.enabled) {
      sheet("Camera (experimental)", `<p>While you record, the camera watches your lips and jaw and reports how open and how active your mouth was, and whether it moved with your voice.</p>
        <p>It runs on this device. Video is never uploaded or saved, and these numbers don't change your score.</p>
        <div class="acts"><button type="button" class="pri" id="camOn">Turn on</button></div>`);
      $("#camOn").onclick = () => { lips.enabled = true; camLabel(); $("#sheet").classList.remove("on"); };
    } else { lips.enabled = false; camLabel(); }
  };
  camLabel();
  $("#listen").onclick = () => speech.toggle(piece.text);
  $("#back").onclick = () => { stop(); go.home(); };
  $("#recBtn").onclick = toggleRecord;
  $("#file").onchange = e => {
    const f = e.target.files[0]; e.target.value = "";
    if (f && auth.enabled && !auth.user()) return askSignIn();
    if (f) go.result(piece, f);
  };

  return {open, current: () => piece};
}
