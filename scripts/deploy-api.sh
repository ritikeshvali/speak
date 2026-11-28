#!/usr/bin/env bash
# Build the scoring API in Azure and run it on Container Apps, scaling to zero.
# Needs: az CLI logged in (az login) to your Visual Studio subscription.
# Usage: FIREBASE_PROJECT_ID=your-project ./scripts/deploy-api.sh   (no project id = sign-in off)
set -euo pipefail

RG="${RG:-speak-rg}"
LOCATION="${LOCATION:-centralindia}"
ACR="${ACR:-speakacr$(az account show --query id -o tsv | tr -d '-' | cut -c1-8)}"
ENV_NAME="${ENV_NAME:-speak-env}"
APP="${APP:-speak-api}"
TAG="${TAG:-v$(date +%Y%m%d%H%M)}"
CORS_ORIGINS="${CORS_ORIGINS:-https://speak.ritikeshvali.com}"
FIREBASE_PROJECT_ID="${FIREBASE_PROJECT_ID:-}"   # empty = sign-in off
DAILY_LIMIT="${DAILY_LIMIT:-30}"                 # scored takes per user per day
GLOBAL_DAILY_LIMIT="${GLOBAL_DAILY_LIMIT:-300}"  # all users together

cd "$(dirname "$0")/../api"
az extension add --name containerapp --upgrade -y >/dev/null
az provider register -n Microsoft.App --wait >/dev/null
az provider register -n Microsoft.OperationalInsights --wait >/dev/null

az group create -n "$RG" -l "$LOCATION" -o none
az acr show -n "$ACR" -g "$RG" -o none 2>/dev/null || az acr create -n "$ACR" -g "$RG" --sku Basic -o none

echo "Building image in Azure (downloads the models; takes 10-20 min the first time)..."
az acr build -r "$ACR" -t "speak-api:$TAG" .

az containerapp env show -n "$ENV_NAME" -g "$RG" -o none 2>/dev/null \
  || az containerapp env create -n "$ENV_NAME" -g "$RG" -l "$LOCATION" -o none

IMAGE="$ACR.azurecr.io/speak-api:$TAG"
ENVV=(CORS_ORIGINS="$CORS_ORIGINS" DAILY_LIMIT="$DAILY_LIMIT" GLOBAL_DAILY_LIMIT="$GLOBAL_DAILY_LIMIT" CPU_THREADS=2)
[ -n "$FIREBASE_PROJECT_ID" ] && ENVV+=(FIREBASE_PROJECT_ID="$FIREBASE_PROJECT_ID")
if az containerapp show -n "$APP" -g "$RG" -o none 2>/dev/null; then
  az containerapp update -n "$APP" -g "$RG" --image "$IMAGE" \
    --set-env-vars "${ENVV[@]}" -o none
else
  az containerapp create -n "$APP" -g "$RG" --environment "$ENV_NAME" \
    --image "$IMAGE" --registry-server "$ACR.azurecr.io" --registry-identity system \
    --target-port 8000 --ingress external \
    --cpu 2 --memory 4Gi --min-replicas 0 --max-replicas 1 \
    --env-vars "${ENVV[@]}" \
    -o none
fi

URL="https://$(az containerapp show -n "$APP" -g "$RG" --query properties.configuration.ingress.fqdn -o tsv)"
echo
echo "API: $URL"
echo "Check: curl $URL/v1/health"
echo "Put this URL in web/js/config.js as apiBase."
