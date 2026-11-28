# Meshtastic Watch
    npm install
    npm start -- tcp 192.168.1.50        # node on WiFi (TCP 4403)
    npm start -- serial /dev/ttyACM0     # node over USB (COM3 on Windows)
    npm start -- ble                     # Bluetooth: first Meshtastic node found
    npm start -- ble Meshtastic_1a2b     # Bluetooth: match by name, id or MAC

Bluetooth notes: Bluetooth must be on and the node not already connected to your phone app.
On macOS, allow your terminal (or VS Code) under System Settings > Privacy & Security > Bluetooth.
When asked to pair, enter the PIN shown on the node's screen (default 123456 on nodes without a screen).
Open http://localhost:3000

## Connection and reconnecting

The web page starts right away; the radio connects in the background. The status box (top left of the map) shows
the radio's state: connecting, loading node data, connected, or disconnected with a countdown to the next retry.
If the link drops (out of Bluetooth range, node rebooted, WiFi blip, USB unplugged) the server reconnects by itself,
waiting 2s, 4s, 8s ... up to 60s between attempts. Nodes, links and messages already on the page are kept.

- Quit with **Ctrl+C**: it releases the radio cleanly so the next start (or your phone) can connect.
- Avoid **Ctrl+Z**: it only pauses the server, keeps port 3000 busy, and the page will hang. If you did, type `fg`, then Ctrl+C.
- Run a second copy on another port with `PORT=3001 npm start -- ...`
- `GET /api/status` returns the radio link state as JSON.

Code layout: `src/server.ts` (startup), `src/device.ts` (radio connection + reconnect), `src/state.ts` (nodes, pings,
favorites), `src/web.ts` (page + WebSocket), `src/transport-ble.ts` (Bluetooth).

## Development workflow

Branches: `development` → `staging` → `main`

1. Work on `development` (or a feature branch off it, merged into `development` by PR).
2. When ready for a release candidate, open a PR **development → staging** and test the staging build.
3. When staging is good, open a PR **staging → main** to release.

Build checks (`npm run check`) type-check the server, syntax-check the page, and bundle the server.
They run automatically:
- **Before every `git push`** (pre-push hook in `.githooks/`, enabled by `npm install`). A failing check blocks the push.
- **On GitHub** for every push and PR to `development`, `staging` and `main` (GitHub Actions, `.github/workflows/ci.yml`).
