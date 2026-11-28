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

## Development workflow

Branches: `development` → `staging` → `main`

1. Work on `development` (or a feature branch off it, merged into `development` by PR).
2. When ready for a release candidate, open a PR **development → staging** and test the staging build.
3. When staging is good, open a PR **staging → main** to release.

Build checks (`npm run check`) type-check the server, syntax-check the page, and bundle the server.
They run automatically:
- **Before every `git push`** (pre-push hook in `.githooks/`, enabled by `npm install`). A failing check blocks the push.
- **On GitHub** for every push and PR to `development`, `staging` and `main` (GitHub Actions, `.github/workflows/ci.yml`).
