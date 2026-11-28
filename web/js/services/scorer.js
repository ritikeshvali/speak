/* Scoring, behind one interface so the engine can change without touching the views.

   interface Scorer {
     warm(onStatus): Promise<void>        // wake the engine; onStatus("waking" | "loading" | "ready" | "basic" | "offline")
     score(blob, piece, onProgress): Promise<ScoreResult>   // ScoreResult = the API's schemas.ScoreResult
   }

   ServerScorer sends the take to the API and polls for the result. A browser scorer (ADR-0002) would
   implement the same two methods. */

import {kindOf} from "../content/library.js";

const sleep = ms => new Promise(r => setTimeout(r, ms));

export function createServerScorer(api) {
  let warming = null, ready = false;

  function warm(onStatus = () => {}) {
    if (ready) { onStatus("ready"); return Promise.resolve(); }
    if (warming) return warming;
    warming = (async () => {
      const t0 = Date.now();
      onStatus("waking");
      while (Date.now() - t0 < 240000) {
        try {
          const h = await api.get("/v1/health");
          if (h.ready) { ready = true; onStatus(h.pronunciation ? "ready" : "basic"); break; }
          onStatus("loading");
        } catch (e) { onStatus("waking"); }
        await sleep(4000);
      }
      if (!ready) onStatus("offline");
      warming = null;
    })();
    return warming;
  }

  async function score(blob, piece, onProgress = () => {}) {
    if (warming) await warming;
    const form = new FormData();
    const type = blob.type || "";
    form.append("audio", blob, "take." + (type.includes("webm") ? "webm" : type.includes("wav") ? "wav" : "m4a"));
    form.append("text", piece.text);
    form.append("kind", kindOf(piece));
    onProgress({stage: "uploading"});
    const {id} = await api.postForm("/v1/takes", form);
    const t0 = Date.now();
    while (Date.now() - t0 < 10 * 60 * 1000) {
      await sleep(1500);
      const t = await api.get(`/v1/takes/${id}`);
      if (t.status === "done") return t.result;
      if (t.status === "failed") throw new Error(t.error || "Scoring failed.");
      onProgress({stage: t.status, position: t.position, seconds: Math.round((Date.now() - t0) / 1000)});
    }
    throw new Error("Scoring took too long. Try a shorter take.");
  }

  return {warm, score};
}
