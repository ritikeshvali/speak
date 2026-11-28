# Architecture

Speak is a static web app plus a scoring API. The web app does everything except listening; the API listens.

```
iPhone (Safari / home-screen app)                       Azure Container Apps (scales to zero)
┌───────────────────────────────────┐                   ┌──────────────────────────────────────────┐
│ web/  (GitHub Pages)              │   POST /v1/takes  │ api/  FastAPI                            │
│  views ──► services ──► api.js ───┼──────────────────►│  routes ──► services ──► domain          │
│   home      scorer      (fetch)   │   202 {id}        │   takes     jobs (queue, 1 worker)        │
│   reader    recorder              │◄──────────────────┤   health    scoring (the pipeline)       │
│   results   stats (localStorage)  │   GET /v1/takes/id│   define    transcriber   = Whisper       │
│             dictionary            │◄──────────────────┤             pronunciation = OpenPronounce │
│             speech, auth          │   {status,result} │             prosody (Praat), audio(ffmpeg)│
│  content/ (poems, notes, info)    │                   │             dictionary (WordNet)          │
└───────────────────────────────────┘                   └──────────────────────────────────────────┘
```

## A take, end to end

1. `views/reader.js` records with `services/recorder.js` and hands the audio to `views/results.js`.
2. `services/scorer.js` posts it to `POST /v1/takes` and gets back an id at once (HTTP 202).
3. `routes/takes.py` checks size and length (`services/audio.decode`, ffmpeg), counts it against the daily
   limit, and queues `ScoringService.score` on `services/jobs.py`.
4. The worker runs the pipeline in `services/scoring.py`:
   transcribe (Whisper) → align to the text (`domain/alignment`) → find silences and tie them to words
   (`services/audio`, `domain/pauses`) → pitch (`services/prosody`) → pronunciation per sentence
   (`services/pronunciation`) → scores (`domain/metrics`) → tips (`domain/tips`).
5. The web app polls `GET /v1/takes/{id}` every 1.5 s until `done`, then `services/storage.js` saves the result
   and `views/results.js` draws it.

## Where things go

| You want to... | Change |
|---|---|
| Add a poem, verse note or author note | `web/js/content/pieces.js` |
| Change how a screen looks or behaves | `web/js/views/*.js`, `web/css/app.css` |
| Point the app at another API | `web/js/config.js` |
| Change a score, a target or a tip | `api/app/domain/metrics.py`, `domain/tips.py` |
| Change how pauses are detected | `api/app/services/audio.py` (silences), `domain/pauses.py` (which word they follow) |
| Swap the speech-to-text model | write a class with `load()` / `transcribe()` in `services/transcriber.py`, use it in `container.py` |
| Swap the pronunciation model | same, in `services/pronunciation.py` |
| Score in the browser instead | add a scorer with `warm()` / `score()` next to `createServerScorer` in `web/js/services/scorer.js` |
| Add an API endpoint | a router in `api/app/routes/`, its shapes in `schemas.py`, register it in `main.py` |
| Change a setting | `api/app/config.py` (env variables) |

## Rules that keep it easy to change

- **Web:** views never call `fetch` or `localStorage`; they go through a service. Services never touch the DOM.
- **API:** routes only do HTTP (validate, call a service, return a schema). `domain/` has no I/O and no models,
  so it's tested with plain data. Services are built once in `container.py`; tests pass fakes instead.
- **Contract:** `api/app/schemas.py` is the JSON both sides agree on. Change it there first.

## Tests

`cd api && pytest`: unit tests for `domain/`, signal code and the job queue; API tests run the full pipeline with
the two models faked and synthetic audio. GitHub Actions runs them on every push to `api/`.

## Known limits (see ADR-0001)

- Job store and daily limit are in memory: fine for one replica; lost on restart.
- No sign-in by default; the API is open with a daily cap. Set `GOOGLE_CLIENT_ID` and `ALLOWED_EMAILS` to lock it.
- Scoring takes about 2x the recording on 2 vCPUs.

## Camera experiment (lips and jaw)

Optional, off by default, toggled with the Camera button in the reader. While recording, `services/lips.js` loads MediaPipe Face Landmarker (WASM, from jsDelivr, model from Google storage) on demand and samples the inner-lip gap / face height plus the `jawOpen` blendshape at about 25 fps, tagged with the mic level. `core/lipmetrics.js` turns the samples into opening, movement range, moves per second (compared with the syllable rate from the server's wpm) and voice sync (correlation with loudness). Everything stays on the device and nothing is saved; it does not change the score. Tests: `node --test web/tests/*.test.mjs`.
