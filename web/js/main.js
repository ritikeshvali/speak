/* Boot: build the services once, build the views, and connect them.

   views/     screens; they call services, never fetch or localStorage directly
   services/  api, scorer, recorder, stats, dictionary, speech, auth
   content/   the reading library (data + pure functions)
   core/      DOM and date helpers */

import config from "./config.js";
import {$, toast} from "./core/dom.js";
import {createApi} from "./services/api.js";
import {createAuth} from "./services/auth.js";
import {createDictionary} from "./services/dictionary.js";
import {createRecorder} from "./services/recorder.js";
import {createServerScorer} from "./services/scorer.js";
import {createSpeech} from "./services/speech.js";
import {createStats} from "./services/storage.js";
import {createHeader} from "./views/header.js";
import {createHome} from "./views/home.js";
import {createReader} from "./views/reader.js";
import {createResults} from "./views/results.js";

window.addEventListener("error", e => toast("Error: " + e.message));
window.addEventListener("unhandledrejection", e => toast("Error: " + (e.reason?.message || e.reason)));

let header = null;
const auth = createAuth(config.googleClientId, () => header?.render());
const api = createApi({base: config.apiBase, getToken: auth.token, onUnauthorized: () => { auth.signOut(); auth.signIn(); }});
const services = {
  api, auth,
  scorer: createServerScorer(api),
  recorder: createRecorder(),
  stats: createStats(),
  dictionary: createDictionary(api),
  speech: createSpeech(),
};

const go = {};
header = createHeader(services);
const home = createHome({services, go, header});
const reader = createReader({services, go});
const results = createResults({services, go, header});
go.home = () => home.show();
go.read = id => reader.open(id);
go.result = (piece, blob) => results.run(piece, blob);

$("#goHome").onclick = () => go.home();
$("#sheet").addEventListener("click", e => { if (e.target.id === "sheet" || e.target.id === "shClose") $("#sheet").classList.remove("on"); });
if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});

go.home();
services.scorer.warm();  // wake the API as soon as the app opens
