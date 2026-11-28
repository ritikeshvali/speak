/* Small DOM helpers shared by the views. */

export const $ = (sel, root = document) => root.querySelector(sel);

/** Escape text before it goes into an HTML string. */
export const esc = s => String(s).replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));

/** Append a <p> with plain text. */
export function para(el, text, cls) {
  const p = document.createElement("p");
  p.textContent = text;
  if (cls) p.className = cls;
  el.appendChild(p);
  return p;
}

/** Show one screen (home | read | result), hide the others. */
export function showScreen(id) {
  for (const s of document.querySelectorAll("main[data-screen]")) s.hidden = s.id !== id;
  window.scrollTo(0, 0);
}

/** A red bar at the top for errors; tap to hide. */
export function toast(text) {
  let d = $("#toast");
  if (!d) {
    d = document.createElement("div");
    d.id = "toast";
    d.className = "toast";
    d.onclick = () => d.remove();
    document.body.appendChild(d);
  }
  d.textContent = String(text).slice(0, 220) + " (tap to hide)";
}

/** The modal bottom sheet. */
export function sheet(title, html) {
  $("#shT").textContent = title;
  $("#shB").innerHTML = html;
  $("#sheet").classList.add("on");
}
