# Data model (Firestore)

Firestore is a document database: **collections** hold **documents** (JSON-like records), and a document
can hold its own sub-collections. Access is decided by `firebase/firestore.rules`, checked by Google on
every request, so the app talks to the database directly and safely without a server in between.

| Path | One per | Fields | Read | Write |
|---|---|---|---|---|
| `app/config` | app | `minVersion`, `features`, `announcement` | everyone | nobody (console only) |
| `users/{uid}` | user | `name, email, createdAt, lastSeen, xp, streak, lastDay, migrated` | owner | owner |
| `users/{uid}/takes/{id}` | take | `pieceId, createdAt, overall, scores{6}, wpm, seconds, tips[]` | owner | owner creates; never edited |
| `users/{uid}/pieces/{pieceId}` | piece you've read | `best, attempts, lastScore, lastAt` | owner | owner |
| `shares/{id}` | shared result | `owner, name, pieceId, title, overall, scores, createdAt` | everyone | owner creates / deletes |

- `uid` is the Firebase user id from Google sign-in. It never changes, even if your email does.
- The reading library (poems, notes) is not in the database: it ships with the app in `web/js/content/pieces.js`.
- Audio is never stored. Only the scores and tips of each take.
- `pieces/{id}` duplicates what's derivable from `takes` so the home screen loads with one small read.
- Scores are computed by the API but written by the app, so a user could fake their *own* scores. That only
  affects themselves; anything shared across users (leaderboards, averages) must be written by the API.

## Cost

Free tier (Spark plan): 1 GiB stored, 50,000 reads and 20,000 writes a day. A take is 3 writes; opening the
app is about 10 reads. That's thousands of daily readers before any bill, and Spark can't bill at all.
