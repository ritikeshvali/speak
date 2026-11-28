/* A shared result, opened from a link like speak.ritikeshvali.com/#s-<id>. Read-only, no sign-in needed. */

import {$, esc, showScreen} from "../core/dom.js";
import * as lib from "../content/library.js";

const NAMES = {pronunciation: "Pronunciation", fluency: "Fluency", expression: "Expression", pace: "Pace",
               pauses: "Pauses", completeness: "Completeness"};

export function createShared({services: {share}, go}) {
  async function show(id) {
    showScreen("shared");
    const box = $("#sharedBody");
    box.innerHTML = `<p class="busy" style="margin-top:30px">Loading…</p>`;
    let s = null;
    try { s = await share.get(id); } catch (e) {}
    if (!s) {
      box.innerHTML = `<p style="margin-top:30px">This shared result doesn't exist any more.</p><div class="acts"><button type="button" class="pri" id="sHome">Open Speak</button></div>`;
      $("#sHome").onclick = () => { history.replaceState(null, "", location.pathname); go.home(); };
      return;
    }
    const piece = lib.byId(s.pieceId);
    box.innerHTML = `
      <p class="sample" style="margin-top:18px">${esc(s.name)} read</p>
      <h1 class="title" style="margin-top:4px">${esc(s.title)}</h1>
      <div class="big"><div class="n">${Number(s.overall) || 0}</div><div class="s"><b>out of 100</b><span>${esc(piece ? piece.author : "")}</span></div></div>
      <div class="met">${Object.entries(s.scores || {}).filter(([k]) => NAMES[k]).map(([k, v]) => `<div class="row"><div class="h"><b>${NAMES[k]}</b><span>${Number(v) || 0}</span></div><div class="bar"><i style="width:${Number(v) || 0}%"></i></div></div>`).join("")}</div>
      <div class="acts"><button type="button" class="pri" id="sTry">Read it yourself</button></div>`;
    $("#sTry").onclick = () => { history.replaceState(null, "", location.pathname); piece ? go.read(piece.id) : go.home(); };
  }
  return {show};
}
