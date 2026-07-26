#!/bin/bash
# Starts the relay + a free cloudflare tunnel, then prints the exact line to
# paste into .env.local. Re-run this every session — the free tunnel URL is
# different every time. Requires `cloudflared` (brew install cloudflared).
set -e
cd "$(dirname "$0")"

RELAY_PORT=8788
echo "Starting relay server on :$RELAY_PORT..."
node --env-file=../.env.local server.mjs > /tmp/kuno-relay.log 2>&1 &
RELAY_PID=$!
sleep 2

echo "Starting cloudflare tunnel..."
cloudflared tunnel --url "http://localhost:$RELAY_PORT" > /tmp/kuno-tunnel.log 2>&1 &
TUNNEL_PID=$!
sleep 6

URL=$(grep -o "https://[a-z0-9-]*\.trycloudflare\.com" /tmp/kuno-tunnel.log | head -1)
if [ -z "$URL" ]; then
  echo "Tunnel URL not found yet — check /tmp/kuno-tunnel.log, it may need a few more seconds."
  echo "Once you have it, run: grep -o 'https://[a-z0-9-]*\\.trycloudflare\\.com' /tmp/kuno-tunnel.log"
else
  WSS_URL="${URL/https:/wss:}"
  echo ""
  echo "======================================================================"
  echo "Add this line to .env.local (replacing any existing"
  echo "LIVE_TRANSCRIPT_WSS_URL line), then restart 'npm run dev':"
  echo ""
  echo "LIVE_TRANSCRIPT_WSS_URL=$WSS_URL"
  echo "======================================================================"
fi

echo ""
echo "Relay PID: $RELAY_PID | Tunnel PID: $TUNNEL_PID"
echo "Logs: /tmp/kuno-relay.log and /tmp/kuno-tunnel.log"
echo "To stop both: kill $RELAY_PID $TUNNEL_PID"
wait
