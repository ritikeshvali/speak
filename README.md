# Speak

Read poems and prose aloud, get scored, and learn as you go. A personal PWA plus a
scoring API that uses only open-source models. Live at https://speak.ritikeshvali.com.

```
web/        the PWA: plain HTML/CSS/JS modules, no build step (GitHub Pages via Actions)
  js/views/       screens: home, reader, results
  js/services/    api, scorer, recorder, stats, dictionary, speech, auth
  js/content/     the reading library
api/        the scoring API (FastAPI in Docker, Azure Container Apps)
  app/routes/     HTTP endpoints
  app/services/   audio, transcriber, pronunciation, prosody, scoring, jobs, auth, ...
  app/domain/     pure scoring logic
docs/       architecture.md and ADRs
scripts/    run-local.sh, deploy-api.sh
```

Start with [docs/architecture.md](docs/architecture.md): it maps every kind of change to the file that holds it.

## How a take is scored

1. The phone records you (MediaRecorder) and posts the audio with the text to `POST /v1/takes`, then polls
   `GET /v1/takes/{id}` until the score is ready.
2. **faster-whisper** (`base.en`, int8) writes down what you said with a timestamp per word.
   A prompt nudges it to keep fillers like "um".
3. Your words are aligned to the text: missed words, substituted words, fillers.
4. Silences are found from the audio's energy and attached to the word they follow, so the
   app knows whether you paused at a comma or line end (good) or mid-phrase (a hesitation).
5. **Praat** (via parselmouth) measures pitch: how much your voice moves, in semitones.
6. **OpenPronounce** (a wav2vec2 phone recognizer plus scorers trained on human ratings)
   scores pronunciation, fluency and prosody, and flags mispronounced words with the sound
   that slipped. Long takes are scored sentence by sentence and averaged.
7. The API returns six scores (pronunciation, fluency, expression, pace, pauses, completeness),
   a word-by-word view, a loudness and pitch chart, and three rule-based tips.

Word meanings come from **WordNet**. Verse notes, overviews and author background are
stored in `web/js/content/pieces.js`.

## 1. Run it locally (optional)

Needs Docker and Python 3. The first build downloads about 1.5 GB of models.

```bash
# set apiBase in web/js/config.js to "http://localhost:8000" first
./scripts/run-local.sh
# then open http://localhost:8080
```

Auth is off locally (no `GOOGLE_CLIENT_ID`). Scoring a one-minute take takes roughly 20 to 60
seconds on a laptop CPU.

## 2. Google sign-in (one time)

1. Go to Google Cloud Console, then APIs and Services, then Credentials.
2. Create an OAuth client ID of type **Web application**.
3. Authorised JavaScript origins: `https://speak.ritikeshvali.com` and `http://localhost:8080`.
4. Copy the client ID. It goes in two places: the API's `GOOGLE_CLIENT_ID` and `web/js/config.js`.

The API checks Google's signature on every request (authentication) and then checks the email
against `ALLOWED_EMAILS` (authorization). Anyone else gets a 403.

## 3. Deploy the API to Azure

```bash
az login
./scripts/deploy-api.sh
# optional sign-in: GOOGLE_CLIENT_ID=xxxx.apps.googleusercontent.com ALLOWED_EMAILS=you@gmail.com ./scripts/deploy-api.sh
```

The script creates a resource group, a Basic container registry, builds the image in Azure
(`az acr build`, so nothing heavy runs on your machine), and creates a Container App with
2 vCPU / 4 GiB, **min replicas 0, max 1**. It prints the API URL; check it with `curl <url>/v1/health`.

Settings: `LOCATION` (default `centralindia`), `RG`, `APP`, `CORS_ORIGINS`
(default `https://speak.ritikeshvali.com`), `DAILY_LIMIT` (default 60). Run the same script again to deploy a new version.

## 4. Deploy the web app

Push to `main`. The workflow in `.github/workflows/pages.yml` publishes `web/` to GitHub Pages
(repo Settings, then Pages, Source: GitHub Actions; custom domain `speak.ritikeshvali.com`, Enforce HTTPS on).
The domain is a Cloudflare CNAME `speak` to `ritikeshvali.github.io`, DNS only (grey cloud).

When you change the web files, bump `VERSION` in `web/sw.js` so installed apps pick up the new version.

## Cost (approximate, check current Azure pricing)

| Item | Approx. per month |
| --- | --- |
| Container registry, Basic | about $5 |
| Container Apps, scale to zero, ~15 min use a day | $0 (inside the monthly free grant) |
| GitHub Pages | $0 |

A budget alert at $20 in Azure Cost Management is a good safety net.

## Cold starts

The image is about 3 GB, so the first request after the app has been idle can take 1 to 2
minutes while Azure pulls it and the models load. The PWA pings `/v1/health` as soon as it opens
and shows a dot in the record bar: grey while waking, amber while loading, green when ready.
By the time you've read the piece once, it's usually ready. If you want no wait at your usual
practice time, set min replicas to 1 for that hour (costs a little).

## Tests

- `cd api && pip install fastapi uvicorn python-multipart numpy praat-parselmouth google-auth nltk httpx pytest && pytest`:
  unit tests for the scoring logic, signal code and job queue, plus API tests that run the whole pipeline with
  the two models faked. GitHub Actions runs them on every push to `api/`.
- The real models were checked on Azure with Whisper's own `jfk.flac` sample: correct transcript, all six scores.
- Logs: `az containerapp logs show -n speak-api -g speak-rg --follow`

## Cost guard

`EMAIL=you@example.com,you@gmail.com ./scripts/cost-guard.sh` sets a $20/month budget on `speak-rg`: it emails you at 50%, 80% and
100%, and at 100% a Logic App stops the container app. Azure's cost data lags a few hours, so it can overshoot
slightly. Restart with `./scripts/cost-guard.sh start`. The Visual Studio subscription also has its own hard
limit at the $150 monthly credit.

## Known limits

- English only. OpenPronounce's scorers were trained on speechocean762 (English read by
  Mandarin speakers), so absolute numbers may run a little high or low for your accent.
  Watch your trend over time more than any single score.
- The pause and pace targets (100 to 150 wpm for verse, 120 to 165 for prose) are starting
  guesses. Tune them in `api/app/analysis.py` after a week of takes.
- Stats live in the phone's browser storage. Clearing Safari data clears them.

## Licences

Your code is yours. Dependencies: faster-whisper (MIT), Whisper models (MIT), wav2vec2
espeak model (Apache-2.0), OpenPronounce 1.x (**AGPL-3.0**), Praat/parselmouth (GPL-3.0),
espeak-ng (GPL-3.0, run as a separate program), WordNet (WordNet licence). For a personal app
this is fine. If you ever open it to other people, AGPL means offering them the API's source.
