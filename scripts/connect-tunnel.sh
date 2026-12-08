#!/usr/bin/env bash
# Reads the current Cloudflare quick-tunnel URL from the `tunnel` container and points
# Convex's N8N_LOAN_EVENTS_WEBHOOK_URL at it. The URL is not a secret (requests to it
# must still carry a valid HMAC signature), but it changes every time the tunnel restarts.
set -euo pipefail
cd "$(dirname "$0")/.."

url="$(docker compose logs tunnel 2>/dev/null | grep -Eo 'https://[a-z0-9-]+\.trycloudflare\.com' | tail -1 || true)"
if [[ -z "$url" ]]; then
  echo "No tunnel URL yet. Start it with: docker compose --profile tunnel up -d" >&2
  exit 1
fi

webhook="${url}/webhook/lendloop-loan-events"
npx convex env set N8N_LOAN_EVENTS_WEBHOOK_URL "$webhook" > /dev/null
echo "Convex will now send loan events to ${webhook}"
