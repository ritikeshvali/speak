/* Your progress, saved in Firestore under users/{uid}. See docs/data-model.md.

   The views read from an in-memory cache (fast, synchronous); writes update the cache at once and go to
   Firestore in the background. load() fills the cache after sign-in. Signed out, everything is empty. */

import {db} from "./firebase.js";
import {collection, doc, getDoc, getDocs, increment, limit, orderBy, query, runTransaction, serverTimestamp,
        setDoc, writeBatch, Timestamp} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import {dayKey, yesterdayKey} from "../core/dates.js";

const XP_PER_LEVEL = 400;
const LEGACY_KEY = "speak.v1";       // progress saved on the phone before accounts existed

const empty = () => ({me: {xp: 0, streak: 0, lastDay: ""}, pieces: {}, recent: []});

export function createStats({onError = () => {}} = {}) {
  let uid = null, cache = empty();

  const nextStreak = (me, today) =>
    me.lastDay === today ? me.streak : me.lastDay === yesterdayKey() ? me.streak + 1 : 1;

  async function load(user) {
    uid = user?.uid || null;
    cache = empty();
    if (!uid || !db) return;
    const userRef = doc(db, "users", uid);
    const snap = await getDoc(userRef);
    if (!snap.exists()) {
      await setDoc(userRef, {name: user.displayName || "", email: user.email || "", createdAt: serverTimestamp(),
                             lastSeen: serverTimestamp(), xp: 0, streak: 0, lastDay: ""});
    } else {
      cache.me = {...cache.me, ...snap.data()};
      setDoc(userRef, {lastSeen: serverTimestamp(), name: user.displayName || ""}, {merge: true}).catch(onError);
    }
    if (!cache.me.migrated) await migrateLocal(userRef);
    const [pieces, recent] = await Promise.all([
      getDocs(collection(userRef, "pieces")),
      getDocs(query(collection(userRef, "takes"), orderBy("createdAt", "desc"), limit(6))),
    ]);
    pieces.forEach(d => (cache.pieces[d.id] = d.data()));
    cache.recent = recent.docs.map(d => ({id: d.data().pieceId, overall: d.data().overall, wpm: d.data().wpm,
                                          day: dayKey(d.data().createdAt?.toDate() || new Date())}));
  }

  /** One-time upload of takes that were saved on this phone before sign-in existed. */
  async function migrateLocal(userRef) {
    let old = null;
    try { old = JSON.parse(localStorage.getItem(LEGACY_KEY) || "null"); } catch (e) {}
    const takes = old?.attempts || [];
    const best = {};
    for (let i = 0; i < takes.length; i += 400) {                 // Firestore batches hold up to 500 writes
      const batch = writeBatch(db);
      for (const t of takes.slice(i, i + 400)) {
        batch.set(doc(collection(userRef, "takes")), {pieceId: t.id, overall: t.overall, wpm: t.wpm || 0,
          scores: t.scores || {}, createdAt: Timestamp.fromDate(new Date(t.day + "T12:00:00")), migrated: true});
        const b = best[t.id] || {best: 0, attempts: 0};
        best[t.id] = {best: Math.max(b.best, t.overall), attempts: b.attempts + 1, lastScore: t.overall};
      }
      await batch.commit();
    }
    const batch = writeBatch(db);
    for (const [id, p] of Object.entries(best)) batch.set(doc(userRef, "pieces", id), p, {merge: true});
    batch.set(userRef, {migrated: true, ...(old ? {xp: old.xp || 0, streak: old.streak || 0, lastDay: old.last || ""} : {})},
              {merge: true});
    await batch.commit();
    if (old) {
      Object.assign(cache.me, {xp: old.xp || 0, streak: old.streak || 0, lastDay: old.last || ""});
      try { localStorage.removeItem(LEGACY_KEY); } catch (e) {}
    }
    cache.me.migrated = true;
  }

  const best = id => cache.pieces[id]?.best ?? null;

  return {
    load,
    signedIn: () => !!uid,
    best,
    hasRead: id => best(id) !== null,
    recent: () => cache.recent,
    summary() {
      const me = cache.me, alive = me.lastDay === dayKey() || me.lastDay === yesterdayKey();
      return {streak: alive ? me.streak : 0, level: 1 + Math.floor(me.xp / XP_PER_LEVEL),
              levelPct: (me.xp % XP_PER_LEVEL) / XP_PER_LEVEL * 100};
    },

    /** Save a scored take. Updates the cache now (for the results screen) and Firestore in the background. */
    record(pieceId, result) {
      const today = dayKey(), prevBest = best(pieceId);
      const streak = nextStreak(cache.me, today);
      const xp = result.overall + (streak > 1 ? 10 : 0);
      Object.assign(cache.me, {xp: cache.me.xp + xp, streak, lastDay: today});
      const p = cache.pieces[pieceId] || {best: 0, attempts: 0};
      cache.pieces[pieceId] = {best: Math.max(p.best || 0, result.overall), attempts: (p.attempts || 0) + 1, lastScore: result.overall};
      cache.recent = [{id: pieceId, overall: result.overall, wpm: result.wpm, day: today}, ...cache.recent].slice(0, 6);

      if (uid && db) {
        const userRef = doc(db, "users", uid);
        runTransaction(db, async tx => {                             // streak and xp can't race between devices
          const me = (await tx.get(userRef)).data() || {xp: 0, streak: 0, lastDay: ""};
          const s = nextStreak(me, today);
          tx.set(userRef, {xp: (me.xp || 0) + result.overall + (s > 1 ? 10 : 0), streak: s, lastDay: today,
                           lastSeen: serverTimestamp()}, {merge: true});
          tx.set(doc(collection(userRef, "takes")), {pieceId, createdAt: serverTimestamp(), overall: result.overall,
            scores: result.scores, wpm: result.wpm, seconds: result.speaking_seconds, tips: result.tips});
          tx.set(doc(userRef, "pieces", pieceId), {best: cache.pieces[pieceId].best, attempts: increment(1),
            lastScore: result.overall, lastAt: serverTimestamp()}, {merge: true});
        }).catch(onError);
      }
      return {xp, prevBest, personalBest: prevBest === null || result.overall > prevBest};
    },
  };
}
