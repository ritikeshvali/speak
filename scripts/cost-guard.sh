#!/usr/bin/env bash
# Cost guard for Speak: a $20/month budget on speak-rg that emails you at 50%, 80% and 100%,
# and at 100% stops the container app automatically (a Logic App calls Azure's "stop" on it).
#
# Usage (Azure Cloud Shell):  EMAIL=you@example.com,other@gmail.com ./scripts/cost-guard.sh
# Restart after a stop:        ./scripts/cost-guard.sh start
#
# Pieces created (all in speak-rg):
#   speak-stop        Logic App with a managed identity allowed to stop/start speak-api
#   speak-cost-guard  Action group: emails you and calls the Logic App
#   speak-monthly     Budget: $20/month, alerts at 50/80/100% actual and 100% forecast
set -euo pipefail

RG="${RG:-speak-rg}"
APP="${APP:-speak-api}"
LOCATION="${LOCATION:-centralindia}"
BUDGET="${BUDGET:-20}"
SUB=$(az account show --query id -o tsv)
APP_ID="/subscriptions/$SUB/resourceGroups/$RG/providers/Microsoft.App/containerApps/$APP"
API="api-version=2024-03-01"

if [ "${1:-}" = "start" ]; then
  az rest --method post --url "https://management.azure.com$APP_ID/start?$API" -o none
  echo "Started $APP."; exit 0
fi
if [ "${1:-}" = "stop" ]; then
  az rest --method post --url "https://management.azure.com$APP_ID/stop?$API" -o none
  echo "Stopped $APP."; exit 0
fi

: "${EMAIL:?set EMAIL=you@example.com (comma-separate several)}"
EMAILS_JSON=$(echo "$EMAIL" | tr ',' '\n' | sed '/^$/d; s/.*/"&"/' | paste -sd, -)
RECEIVERS_JSON=$(echo "$EMAIL" | tr ',' '\n' | sed '/^$/d' | awk '{printf "%s{\"name\": \"email%d\", \"emailAddress\": \"%s\", \"useCommonAlertSchema\": true}", (NR>1?",":""), NR, $0}')
RG_ID="/subscriptions/$SUB/resourceGroups/$RG"

echo "1/4 Logic App that stops the container app"
WF_ID="$RG_ID/providers/Microsoft.Logic/workflows/speak-stop"
cat > /tmp/wf.json <<EOF
{
  "location": "$LOCATION",
  "identity": {"type": "SystemAssigned"},
  "properties": {
    "state": "Enabled",
    "definition": {
      "\$schema": "https://schema.management.azure.com/providers/Microsoft.Logic/schemas/2016-06-01/workflowdefinition.json#",
      "contentVersion": "1.0.0.0",
      "triggers": {"budget_alert": {"type": "Request", "kind": "Http", "inputs": {"schema": {}}}},
      "actions": {
        "stop_container_app": {
          "type": "Http",
          "runAfter": {},
          "inputs": {
            "method": "POST",
            "uri": "https://management.azure.com$APP_ID/stop?$API",
            "authentication": {"type": "ManagedServiceIdentity", "audience": "https://management.azure.com/"}
          }
        }
      },
      "outputs": {}
    }
  }
}
EOF
az rest --method put --url "https://management.azure.com$WF_ID?api-version=2019-05-01" --body @/tmp/wf.json -o none
PRINCIPAL=$(az rest --method get --url "https://management.azure.com$WF_ID?api-version=2019-05-01" --query identity.principalId -o tsv)
CALLBACK=$(az rest --method post --url "https://management.azure.com$WF_ID/triggers/budget_alert/listCallbackUrl?api-version=2019-05-01" --query value -o tsv)

echo "2/4 Allow it to stop $APP (and nothing else)"
for i in 1 2 3 4 5 6; do   # a new identity can take a minute to appear
  az role assignment create --assignee-object-id "$PRINCIPAL" --assignee-principal-type ServicePrincipal \
    --role Contributor --scope "$APP_ID" -o none 2>/dev/null && break
  sleep 10
done

echo "3/4 Action group: email + Logic App"
AG_ID="$RG_ID/providers/microsoft.insights/actionGroups/speak-cost-guard"
cat > /tmp/ag.json <<EOF
{
  "location": "Global",
  "properties": {
    "groupShortName": "speakguard",
    "enabled": true,
    "emailReceivers": [$RECEIVERS_JSON],
    "logicAppReceivers": [{"name": "stop-app", "resourceId": "$WF_ID", "callbackUrl": "$CALLBACK", "useCommonAlertSchema": true}]
  }
}
EOF
az rest --method put --url "https://management.azure.com$AG_ID?api-version=2023-01-01" --body @/tmp/ag.json -o none

echo "4/4 Budget: \$$BUDGET a month on $RG"
START=$(date -u +%Y-%m-01T00:00:00Z)
note() { # name threshold type [action group]
  local groups="[]"; [ -n "${4:-}" ] && groups="[\"$4\"]"
  echo "\"$1\": {\"enabled\": true, \"operator\": \"GreaterThanOrEqualTo\", \"threshold\": $2, \"thresholdType\": \"$3\", \"contactEmails\": [$EMAILS_JSON], \"contactGroups\": $groups}"
}
cat > /tmp/budget.json <<EOF
{
  "properties": {
    "category": "Cost",
    "amount": $BUDGET,
    "timeGrain": "Monthly",
    "timePeriod": {"startDate": "$START"},
    "notifications": {
      $(note actual_50 50 Actual),
      $(note actual_80 80 Actual),
      $(note actual_100 100 Actual "$AG_ID"),
      $(note forecast_100 100 Forecasted)
    }
  }
}
EOF
az rest --method put --url "https://management.azure.com$RG_ID/providers/Microsoft.Consumption/budgets/speak-monthly?api-version=2023-05-01" --body @/tmp/budget.json -o none

echo
echo "Done. Emails go to $EMAIL at \$$((BUDGET/2)), \$$((BUDGET*8/10)) and \$$BUDGET; at \$$BUDGET the API is stopped."
echo "Test the stop now (it restarts with: ./scripts/cost-guard.sh start):"
echo "  curl -s -X POST '$CALLBACK' -H 'Content-Type: application/json' -d '{}'"
