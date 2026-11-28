# Speak

Read poems and prose aloud, get scored, and learn as you go. A personal PWA plus a
scoring API that uses only open-source models.

```
docs/        the PWA (static files: GitHub Pages)
api/        the scoring API (FastAPI in Docker: Azure Container Apps, scales to zero)
scripts/    run-local.sh, deploy-api.sh
```

## How a take is scored

1. The phone records you (MediaRecorder) and posts the audio with the text to `/score`.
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
stored in `docs/content.js`.

## 1. Run it locally (optional)

Needs Docker and Python 3. The first build downloads about 1.5 GB of models.

```bash
./scripts/run-local.sh
# then open http://localhost:8080
```

Auth is off locally (no `GOOGLE_CLIENT_ID`). Scoring a one-minute take takes roughly 20 to 60
seconds on a laptop CPU.

## 2. Google sign-in (one time)

1. Go to Google Cloud Console, then APIs and Services, then Credentials.
2. Create an OAuth client ID of type **Web application**.
3. Authorised JavaScript origins: `https://speak.ritikeshvali.com` and `http://localhost:8080`.
4. Copy the client ID. It goes in two places: the API's `GOOGLE_CLIENT_ID` and `docs/config.js`.

The API checks Google's signature on every request (authentication) and then checks the email
against `ALLOWED_EMAILS` (authorization). Anyone else gets a 403.

## 3. Deploy the API to Azure

```bash
az login
GOOGLE_CLIENT_ID=xxxx.apps.googleusercontent.com \
ALLOWED_EMAILS=you@gmail.com \
./scripts/deploy-api.sh
```

The script creates a resource group, a Basic container registry, builds the image in Azure
(`az acr build`, so nothing heavy runs on your machine), and creates a Container App with
2 vCPU / 4 GiB, **min replicas 0, max 1**. It prints the API URL; check it with `curl <url>/warm`.

Settings: `LOCATION` (default `centralindia`), `RG`, `APP`, `CORS_ORIGINS`
(default `https://speak.ritikeshvali.com`). Run the same script again to deploy a new version.

## 4. Deploy the web app

1. Put the API URL and the Google client ID in `docs/config.js`.
2. Publish the `docs/` folder to GitHub Pages on `speak.ritikeshvali.com` (CNAME through
   Cloudflare, like your other projects). It must be served over https for the microphone.
3. On the iPhone: open it in Safari, Share, then Add to Home Screen.

When you change the web files, bump `VERSION` in `docs/sw.js` so phones pick up the new version.

## Cost (approximate, check current Azure pricing)

| Item | Approx. per month |
| --- | --- |
| Container registry, Basic | about $5 |
| Container Apps, scale to zero, ~15 min use a day | $0 (inside the monthly free grant) |
| GitHub Pages | $0 |

A budget alert at $20 in Azure Cost Management is a good safety net.

## Cold starts

The image is about 3 GB, so the first request after the app has been idle can take 1 to 2
minutes while Azure pulls it and the models load. The PWA pings `/warm` as soon as it opens
and shows a dot in the record bar: grey while waking, amber while loading, green when ready.
By the time you've read the piece once, it's usually ready. If you want no wait at your usual
practice time, set min replicas to 1 for that hour (costs a little).

## Tested, and not yet

- **Tested here:** the alignment, pause, pitch and scoring code on synthetic audio with real
  Praat; the full `/score` endpoint with the two neural models stubbed; auth (401/403);
  WordNet lookups; the web app end to end in a simulated browser with a real API response.
  Run the API tests with `cd api && pip install -r requirements.txt pytest && pytest`.
- **Not yet run:** Whisper and OpenPronounce themselves. The workspace that built this
  couldn't download models. The first real run is the Azure image build and your first take.
  If something breaks there, `az containerapp logs show -n speak-api -g speak-rg --follow`.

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
