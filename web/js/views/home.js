/* Home: today's piece, word of the day, the library by section, recent takes. */

import {$, esc, showScreen} from "../core/dom.js";
import * as lib from "../content/library.js";

export function createHome({services: {stats}, go, header}) {
  let section = "poems";

  function render() {
    header.render();
    const t = lib.today(stats.hasRead);
    $("#todayTitle").textContent = t.title;
    $("#todayBy").textContent = `${t.author}, ${t.year} · about ${lib.minutesAloud(t)} min aloud`;
    $("#todayLine").textContent = t.text.split("\n").find(l => l.trim()).trim();
    $("#todayGo").onclick = () => go.read(t.id);

    const w = lib.wordOfDay();
    $("#wod").innerHTML = `<span class="k">Word of the day</span><b>${esc(w.word)}</b><span>${esc(w.meaning)}</span><q>${esc(w.line)}</q><span class="k">From ${esc(w.piece.title)}, ${esc(w.piece.author)}</span>`;
    $("#wod").onclick = () => go.read(w.piece.id);

    $("#chips").innerHTML = lib.SECTIONS.map(([k, n]) => `<button type="button" data-s="${k}" aria-pressed="${k === section}">${n}</button>`).join("");
    $("#pieces").innerHTML = lib.bySection(section).map(p => {
      const b = stats.best(p.id);
      return `<li><button type="button" data-p="${p.id}"><span><b>${esc(p.title)}</b><span class="m">${esc(p.author)} · ${lib.words(p.text).length} words</span></span><span class="score">${b === null ? "New" : "Best " + b}</span></button></li>`;
    }).join("");
    const recent = stats.recent();
    $("#recent").innerHTML = recent.length ? recent.map(a => {
      const p = lib.byId(a.id);
      return `<li><button type="button" data-p="${esc(a.id)}"><span><b>${esc(p ? p.title : a.id)}</b><span class="m">${esc(a.day)} · ${a.wpm} wpm</span></span><span class="score">${a.overall}</span></button></li>`;
    }).join("") : `<li class="empty">No takes yet. Today's piece is a good first one.</li>`;
  }

  $("#chips").addEventListener("click", e => { const b = e.target.closest("button[data-s]"); if (b) { section = b.dataset.s; render(); } });
  $("#home").addEventListener("click", e => { const b = e.target.closest("button[data-p]"); if (b) go.read(b.dataset.p); });

  return {show() { render(); showScreen("home"); }};
}
