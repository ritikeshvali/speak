#!/usr/bin/env bash
# Run the API in Docker and serve the web app, both on this machine.
# Open http://localhost:8080 (microphone works on localhost without https).
set -euo pipefail
cd "$(dirname "$0")/.."
docker build -t speak-api ./api
docker rm -f speak-api >/dev/null 2>&1 || true
docker run -d --name speak-api -p 8000:8000 -e CORS_ORIGINS=http://localhost:8080 speak-api
echo "API starting on http://localhost:8000 (models load in ~30-60 s; check /warm)"
cd docs && python3 -m http.server 8080
