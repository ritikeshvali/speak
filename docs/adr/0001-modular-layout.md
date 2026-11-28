# ADR-0001: Modular layout for the web app and the scoring API

**Status:** Accepted
**Date:** 2026-11-29
**Deciders:** Ritikesh

## Context

The MVP works, but it grew as a prototype:

- The web app is one 400-line `app.js` that mixes recording, HTTP, storage, scoring and rendering.
- The API puts audio decoding, scoring logic and HTTP handling in one `main.py` and one `analysis.py`.
- `/score` holds the request open while the models run (about 2x the take's length). Takes over
  ~2 minutes hit Azure Container Apps' 240 s request limit, and locking the phone mid-wait loses the take.
- The web app lives in `docs/` only because GitHub Pages' branch mode can serve `/` or `/docs`.
- We may move most scoring into the browser later (privacy, cost). Today that would mean rewriting the app.

Constraints: one developer, one or two users, no build step wanted, Azure credits, GitHub Pages hosting.

## Decision

1. **Repo layout:** `web/` (the PWA), `api/` (the scoring API), `docs/` (developer docs and ADRs),
   `scripts/` (deploy), `.github/workflows/` (Pages deploy). Pages deploys `web/` through a GitHub Actions workflow.
2. **Web app as native ES modules, no bundler.** Three layers, each depending only on the layers below:
   - `views/`: render screens, handle clicks. No `fetch`, no `localStorage`.
   - `services/`: one job each (api, scorer, recorder, storage, dictionary, speech, auth).
   - `core/` and `content/`: helpers and the reading library (pure data and functions).
3. **API in three layers:** `routes/` (HTTP only) → `services/` (one capability each, models behind
   interfaces) → `domain/` (pure scoring logic, no I/O, no models). Wired together in one place (`container.py`)
   and injected into routes, so tests replace any service.
4. **Scoring as a job.** `POST /v1/takes` stores the audio, queues it and returns an id at once;
   `GET /v1/takes/{id}` returns `queued`, `running`, `done` (with the result) or `failed`. One worker thread,
   results kept 15 minutes.
5. **A `Scorer` interface on both sides.** The web app calls `scorer.score(blob, piece)`, which today uses the server.
   A browser scorer can be added later as a second implementation without touching the views. The API's
   `Transcriber` and `PronunciationScorer` are interfaces too, so Whisper or OpenPronounce can be swapped.
6. **Typed contract.** The API response is a Pydantic model (`schemas.py`); its JSON is the contract the web app reads.

## Options considered

### A: Keep the flat MVP layout
| Dimension | Assessment |
|---|---|
| Complexity | Low now, grows with every feature |
| Cost | None |
| Fit for browser scoring later | Poor: scoring is tangled with UI |

**Pros:** nothing to change. **Cons:** hard to find things, hard to test pieces, the 240 s limit stays.

### B: Layers and services, no build step (chosen)
| Dimension | Assessment |
|---|---|
| Complexity | Medium: more files, each small and single-purpose |
| Cost | None at runtime |
| Fit for browser scoring later | Good: add one `Scorer` implementation |

**Pros:** clear place for every change, testable services, long takes work. **Cons:** more files; native modules
mean one HTTP request per file (fine for ~20 files, and the service worker caches them).

### C: Framework rewrite (React + Vite, or similar)
| Dimension | Assessment |
|---|---|
| Complexity | High: toolchain, build step, deploy changes |
| Cost | None at runtime |
| Fit for browser scoring later | Good |

**Pros:** components, ecosystem. **Cons:** a build step and a framework for an app with four screens; more to learn
before fixing anything.

## Trade-off analysis

B gets most of C's structure without a toolchain: modules give clear boundaries, and plain files keep "open the
file, read it, fix it" true. The job API costs a few dozen lines and an in-memory store; that store is lost on a
restart, which is fine because a take is re-sent with one tap and there is only one replica.

## Consequences

- Easier: finding where a change goes; testing domain logic without models; swapping a model; adding browser scoring.
- Harder: the web app now needs an Actions workflow to deploy (one file, already written).
- Revisit when: more than one API replica is needed (move the job store and rate limit to Redis or Table Storage);
  the web app grows past ~10 screens (consider a framework); scoring moves to the browser (ADR-0002).

## Action items

1. [x] Move files into the new layout; split code by layer.
2. [x] Job-based takes API and web polling.
3. [x] Pages deploy from `web/` via Actions.
4. [ ] ADR-0002: browser-side scoring (hybrid vs. phone-only).
5. [ ] Durable rate limit or sign-in before sharing the app more widely.
