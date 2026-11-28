/* Share a result: saves a public card in shares/{id} and hands back a link for the share sheet,
   copy, or WhatsApp. Anyone with the link can see the card; only you can create or delete yours. */

import {db} from "./firebase.js";
import {addDoc, collection, doc, getDoc, serverTimestamp}
  from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const linkFor = id => `${location.origin}${location.pathname}#s-${id}`;

export function createShare(auth) {
  return {
    available: () => !!db && !!auth.user(),

    /** Create the public card; returns {url, text, whatsapp}. */
    async create(piece, result) {
      const ref = await addDoc(collection(db, "shares"), {
        owner: auth.user().uid, name: auth.name(), pieceId: piece.id, title: piece.title,
        overall: result.overall, scores: result.scores, createdAt: serverTimestamp(),
      });
      const url = linkFor(ref.id);
      const text = `I scored ${result.overall} reading "${piece.title}" aloud on Speak. Try it:`;
      return {url, text, whatsapp: `https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`};
    },

    /** The phone's own share sheet (iPhone, Android); false where it doesn't exist. */
    async native({url, text}) {
      if (!navigator.share) return false;
      try { await navigator.share({title: "Speak", text, url}); } catch (e) {}  // closing the sheet isn't an error
      return true;
    },

    /** Read a shared card by id (public). */
    async get(id) {
      const snap = await getDoc(doc(db, "shares", id));
      return snap.exists() ? snap.data() : null;
    },
  };
}
