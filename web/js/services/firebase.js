/* Firebase connection (Google sign-in + Firestore). Everything is null when config.firebase is null,
   and the rest of the app then runs without accounts. */

import {initializeApp} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {getAuth} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {getFirestore} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import config from "../config.js";

export const app = config.firebase ? initializeApp(config.firebase) : null;
export const auth = app ? getAuth(app) : null;
export const db = app ? getFirestore(app) : null;
