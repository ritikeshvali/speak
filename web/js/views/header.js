/* Top bar: streak, level, and the account button (Sign in, or your initial). */

import {$, esc, sheet} from "../core/dom.js";

export function createHeader({stats, auth}) {
  function openAccount() {
    sheet(auth.name(), `<p>${esc(auth.email())}</p><p class="sample">Your takes, best scores and streak are saved to this Google account.</p>
      <div class="acts"><button type="button" class="ghost" id="signOut">Sign out</button></div>`);
    $("#signOut").onclick = async () => { await auth.signOut(); $("#sheet").classList.remove("on"); };
  }

  function render() {
    const s = stats.summary();
    $("#streak").textContent = `${s.streak} day streak`;
    $("#level").textContent = `Lv ${s.level}`;
    $("#lvlbar").style.width = s.levelPct + "%";
    const a = $("#acct");
    if (!auth.enabled) { a.innerHTML = ""; return; }
    if (auth.user()) {
      a.innerHTML = `<button type="button" class="avatar" aria-label="Account">${esc(auth.name().slice(0, 1).toUpperCase())}</button>`;
      a.querySelector("button").onclick = openAccount;
    } else {
      a.innerHTML = `<button type="button" class="signin pri">Sign in</button>`;
      a.querySelector("button").onclick = () => auth.signIn().catch(e => alertSheet(e));
    }
  }

  const alertSheet = e => sheet("Couldn't sign in", `<p>${esc(e.message || e)}</p>`);
  return {render};
}
