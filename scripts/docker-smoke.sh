#!/bin/sh
# Builds the Docker image, starts it and checks it works (run in GitHub Actions; works on any Linux with Docker).
#     sh scripts/docker-smoke.sh
set -eu
IMAGE=meshtastic-watch-smoke NAME=mw-smoke PORT=3999
fail() { echo "FAILED: $*"; docker logs "$NAME" 2>&1 | tail -40; exit 1; }
cleanup() { docker rm -f "$NAME" >/dev/null 2>&1 || true; docker volume rm -f mw-smoke-data >/dev/null 2>&1 || true; }
trap cleanup EXIT
cleanup

docker build -t "$IMAGE" .
docker run -d --name "$NAME" -p "127.0.0.1:$PORT:3000" -v mw-smoke-data:/data "$IMAGE" >/dev/null
url="http://localhost:$PORT"
up() { for _ in $(seq 1 30); do curl -fs "$url/api/status" >/dev/null && return 0; sleep 1; done; fail "the page never answered"; }
code() { curl -s -o /dev/null -w '%{http_code}' "$@"; }
up

echo "• the page loads"
curl -fsS "$url/" | grep -q "<title>" || fail "no page at /"
echo "• other host names are refused (this computer only)"
[ "$(code -H "Host: attacker.example" "$url/api/status")" = 403 ] || fail "answered a request for another host"
echo "• runs as a normal user and can write its data"
[ "$(docker exec "$NAME" id -un)" = node ] || fail "not running as the node user"
docker exec "$NAME" sh -c 'touch /data/.w && rm /data/.w' || fail "/data is not writable"
echo "• USB support loads"
docker exec "$NAME" node -e 'require("@serialport/bindings-cpp")' || fail "the USB (serialport) native module did not load"
[ "$(code "$url/api/radios/serial")" = 200 ] || fail "listing USB ports failed"
echo "• Bluetooth says it isn't available, and the server keeps running"
[ "$(code "$url/api/radios/ble?seconds=1")" = 500 ] || fail "Bluetooth scan did not report an error"
curl -fs "$url/api/status" >/dev/null || fail "the server stopped after a Bluetooth scan"
echo "• the page may change the radio's settings"
docker exec "$NAME" node -e '
  const WebSocket = require("ws"), ws = new WebSocket("ws://localhost:3000");
  ws.on("message", (d) => { const m = JSON.parse(d); process.exit(m.type === "snapshot" && m.canEditSettings === true ? 0 : 1); });
  setTimeout(() => process.exit(2), 5000);' || fail "settings are read-only"
echo "• the phone alert test runs"
docker exec "$NAME" node dist/notify-test.js 2>&1 | grep -q "No phone alerts are set up" || fail "notify-test did not run"
echo "• history copied in as the README says is usable by the server"
echo copied > /tmp/mw-smoke-import && docker cp /tmp/mw-smoke-import "$NAME":/data/imported
docker exec -u root "$NAME" chown -R node:node /data
docker exec "$NAME" sh -c 'echo more >> /data/imported' || fail "copied-in files are not writable after chown"
echo "• a restart keeps the data and stops cleanly"
docker exec "$NAME" sh -c 'echo kept > /data/marker'
docker restart -t 10 "$NAME" >/dev/null
up
[ "$(docker exec "$NAME" cat /data/marker)" = kept ] || fail "data was lost on restart"
docker logs "$NAME" 2>&1 | grep -q "Shutting down" || fail "it did not shut down cleanly on stop"

echo "✓ Docker image works"
