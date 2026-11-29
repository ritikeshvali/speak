/* Questions about the reading library. Pure functions over the content files.
   Add a batch: create batchN.js with the same exports as pieces.js and list it in BATCHES. */

import * as base from "./pieces.js";
import * as batch1 from "./batch1.js";
import {AUTHORS} from "./authors.js";

const BATCHES = [base, batch1];
const PIECES = BATCHES.flatMap(b => b.PIECES);
const NOTES = Object.assign({}, ...BATCHES.map(b => b.NOTES));
const INFO = Object.assign({}, ...BATCHES.map(b => b.INFO));
for (const p of PIECES) p.author ||= AUTHORS[p.a]?.name || "";   // display name, unless a piece overrides it
import {dayNumber} from "../core/dates.js";

export const SECTIONS = [["poems", "Poems"], ["prose", "Speeches and prose"], ["ideas", "Ideas"]];

export const words = text => text.match(/[A-Za-z0-9][A-Za-z0-9'’-]*/g) || [];

/** "Disaster," -> "disaster" (same rule as the API). */
export const normWord = tok => tok.toLowerCase().replace(/[^a-z'’-]/g, "").replace(/^['’-]+|['’-]+$/g, "");

export const all = () => PIECES;
export const byId = id => PIECES.find(p => p.id === id);
export const bySection = sec => PIECES.filter(p => p.sec === sec);
export const kindOf = piece => (piece.sec === "poems" ? "poem" : "prose");
export const notesFor = id => NOTES[id] || {};
export const infoFor = id => INFO[id];                          // context of this piece (string)
export const authorFor = piece => AUTHORS[piece.a] || null;     // shared card {name, bio}
export const piecesBy = a => PIECES.filter(p => p.a === a);
export const minutesAloud = piece => Math.max(1, Math.round(words(piece.text).length / 140));

/** Next piece in the same section, wrapping around. */
export function next(piece) {
  const list = bySection(piece.sec);
  return list[(list.indexOf(piece) + 1) % list.length];
}

/** Today's piece: one you haven't read yet if any, rotating daily. */
export function today(hasRead) {
  const fresh = PIECES.filter(p => !hasRead(p.id));
  const pool = fresh.length ? fresh : PIECES;
  return pool[dayNumber() % pool.length];
}

/** Word of the day: a glossary word, its meaning, and the line it appears in. */
export function wordOfDay() {
  const pairs = PIECES.flatMap(p => Object.keys(p.gloss).filter(k => p.text.toLowerCase().includes(k)).map(k => [p, k]));
  const [piece, word] = pairs[(dayNumber() * 7) % pairs.length];
  const line = piece.text.split("\n").find(l => l.toLowerCase().includes(word)).trim();
  return {piece, word, meaning: piece.gloss[word], line};
}
