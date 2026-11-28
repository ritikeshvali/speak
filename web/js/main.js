/* Boot: build the services once, build the views, and connect them.

   views/     screens; they call services, never fetch, Firestore or localStorage directly
   services/  api, scorer, recorder, lips (camera, experimental), stats (Firestore), share, dictionary, speech, auth (Firebase)
   content/   the reading library (data + pure functions)
   core/      DOM and date helpers */

import config from "./config.js";
import {$, toast} from "./core/dom.js";
import {createApi} from "./services/api.js";
import {createAuth} from "./services/auth.js";
import {createDictionary} from "./services/dictionary.js";
import {createLips} from "./services/lips.js";
import {createRecorder} from "./services/recorder.js";
import {createServerScorer} from "./services/scorer.js";
import {createShare} from "./services/share.js";
import {createSpeech} from "./services/speech.js";
import {createStats} from "./services/storage.js";
import {createHeader} from "./views/header.js";
import {createHome} from "./views/home.js";
import {createReader} from "./views/reader.js";
import {createResults} from "./views/results.js";
import {createShared} from "./views/shared.js";

window.addEventListener("error", e => toast("Error: " + e.message));
window.addEventListener("unhandledrejection", e => toast("Error: " + (e.reason?.message || e.reason)));

const go = {};
const stats = createStats({onError: e => toast("Couldn't save progress: " + (e.message || e))});
const auth = createAuth(async user => {          // runs on page load and on every sign-in / sign-out
  try { await stats.load(user); } catch (e) { toast("Couldn't load your progress: " + (e.message || e)); }
  if (!$("#home").hidden) go.home(); else header.render();
});
const api = createApi({base: config.apiBase, getToken: auth.token, onUnauthorized: () => auth.signIn()});
const services = {
  api, auth, stats,
  scorer: createServerScorer(api),
  recorder: createRecorder(),
  lips: createLips(),
  share: createShare(auth),
  dictionary: createDictionary(api),
  speech: createSpeech(),
};

const header = createHeader(services);
const home = createHome({services, go, header});
const reader = createReader({services, go});
const results = createResults({services, go, header});
const shared = createShared({services, go});
go.home = () => home.show();
go.read = id => reader.open(id);
go.result = (piece, blob, face) => results.run(piece, blob, face);

function route() {                               // only one route has its own URL: a shared result
  const m = location.hash.match(/^#s-([A-Za-z0-9]{10,40})$/);
  if (m) shared.show(m[1]); else go.home();
}
window.addEventListener("hashchange", route);

$("#goHome").onclick = () => { if (location.hash) history.replaceState(null, "", location.pathname); go.home(); };
$("#sheet").addEventListener("click", e => { if (e.target.id === "sheet" || e.target.id === "shClose") $("#sheet").classList.remove("on"); });
if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});

route();
services.scorer.warm();  // wake the API as soon as the app opens
