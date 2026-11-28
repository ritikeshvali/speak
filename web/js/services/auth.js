/* Google sign-in with Firebase Authentication.

   Sign-in gives the app a Firebase ID token (a signed JWT, valid 1 hour, refreshed automatically).
   The scoring API checks it; Firestore checks it against the security rules. */

import {auth} from "./firebase.js";
import {GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signInWithRedirect, signOut}
  from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

export function createAuth(onChange = () => {}) {
  let resolveReady;
  const ready = new Promise(r => (resolveReady = r));
  if (auth) onAuthStateChanged(auth, user => { resolveReady(); onChange(user); });
  else resolveReady();

  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({prompt: "select_account"});

  return {
    enabled: !!auth,
    ready,                                                  // resolves once Firebase knows if you're signed in
    user: () => auth?.currentUser || null,
    name: () => auth?.currentUser?.displayName || "Reader",
    email: () => auth?.currentUser?.email || "",
    /** The current ID token (refreshed when near expiry), or null when signed out. */
    token: async () => (auth?.currentUser ? auth.currentUser.getIdToken() : null),

    async signIn() {
      if (!auth) return;
      try {
        await signInWithPopup(auth, provider);
      } catch (e) {
        // some home-screen apps can't open pop-ups: fall back to a full-page redirect
        if (e.code === "auth/popup-blocked" || e.code === "auth/operation-not-supported-in-this-environment") {
          return signInWithRedirect(auth, provider);
        }
        if (e.code !== "auth/popup-closed-by-user" && e.code !== "auth/cancelled-popup-request") throw e;
      }
    },
    signOut: () => auth && signOut(auth),
  };
}
