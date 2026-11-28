/* Top bar: streak, level, sign-in. */

import {$, esc} from "../core/dom.js";

export function createHeader({stats, auth}) {
  function render() {
    const s = stats.summary();
    $("#streak").textContent = `${s.streak} day streak`;
    $("#level").textContent = `Lv ${s.level}`;
    $("#lvlbar").style.width = s.levelPct + "%";
    const a = $("#acct");
    if (!auth.enabled) a.innerHTML = "";
    else if (auth.token()) a.innerHTML = `<span class="acct">${esc(auth.email().split("@")[0])}</span>`;
    else {
      a.innerHTML = `<button type="button" class="signin pri">Sign in</button>`;
      a.querySelector("button").onclick = auth.signIn;
    }
  }
  return {render};
}
