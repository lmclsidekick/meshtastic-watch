# Roadmap

What to build next for Meshtastic Watch, drawn from a comparison with [MeshMonitor](https://meshmonitor.org/)
(read from its website and documentation in November 2026).

MeshMonitor is a multi-user server product: accounts and permissions, many radio sources at once, Docker, MQTT.
Meshtastic Watch is a single-user local tool, so the aim is not to copy all of it, only what makes this app more useful
for one person watching a mesh. Where this page says Meshtastic Watch lacks something, it means it is not in this
README. A few MeshMonitor items (3D terrain, public-instance mode, OTA firmware) appeared only on its home page, so
treat those as claimed rather than confirmed.

## Where we already match or lead

- Map, links, neighbor info and packet-path inference.
- Per-radio history, plus timeline replay of the last 24 hours (not seen in MeshMonitor's documentation).
- Favorite alerts and new-node alerts, message search, per-node charts including weather and air sensors.
- USB, Bluetooth and WiFi radios, switchable from the page.

## Phase 1: small and high value (done)

**Done** (November 2026): all six items are merged into `development`.

| Item | Status | What was built |
|---|---|---|
| Bind to localhost by default, with an optional password or token | Done, #23 | This computer only by default (Host check against DNS rebinding); WebSockets refused from other websites, which closed a hole where any page in another tab could send messages through the radio; `ACCESS_TOKEN` sign-in; `BIND_ADDRESS` for other devices. |
| Phone alerts through ntfy, Telegram or a webhook | Done, #24 | `NOTIFY_*` settings, a per-minute cap, `npm run notify:test`. |
| Export and backup: CSV and GPX, a backup of the data folder, and a retention setting | Done, #25 | Downloads in the map legend: nodes (CSV, GPX), messages, packets, and a consistent history backup. Retention was already configurable (`RETENTION_DAYS`). |
| Windows polish: a start script, and README notes on the Bluetooth rebuild and the PowerShell script policy | Done, #26 | `run.cmd` (not `start.cmd`, which clashes with Windows' START command), `settings.example.cmd`, a README Windows section, and a fix for `npm install` failing on Windows without git tools on the PATH. |
| More alerts: radio lost or regained, high channel use, keyword matches, muting channels | Done, #27 | A ⚙ panel in the Alerts header: radio disconnected (and back), busy channel on this radio, keywords with per-channel muting. |
| New-node alerts that wait for the node's name | Done, #28 | Waits up to a minute for the name, then falls back to the id. |

Not yet tried for real: a phone receiving ntfy or Telegram alerts, and a real busy channel or keyword over the air.

## Phase 2: medium

| Item | Why | Size |
|---|---|---|
| Scheduled auto-traceroute with history, and a traceroute explorer | MeshMonitor runs traceroutes on a schedule and has a Traceroute Explorer. We only ping on demand. | M |
| Mesh health report: duplicate or weak encryption keys, nodes with bad settings, weak links | MeshMonitor has mesh-issue checks and key monitoring. | M |
| A "latest readings" table for all nodes: battery, sensors, signal, last heard | MeshMonitor has a Latest tab. Ours are per-node cards only. | S-M |
| Map options: color by hops, clustering, a line-of-sight and link-profile tool, waypoints | MeshMonitor has these on its map. | M |
| Message extras: replies, reactions, delivery details, hop count per message | MeshMonitor has these. | M |
| Docker image and an installable phone page (PWA) | MeshMonitor offers Docker and a PWA. | M |

## Phase 3: big bets, only if wanted

- **Several radios at once.** MeshMonitor's headline idea: a merged node list with each radio in its own color. The
  switcher today uses one radio at a time, so this means reworking the single-radio session. Decide it deliberately.
- **Opt-in automation.** Auto-welcome new nodes, auto-reply to ranging tests, scheduled announcements. It transmits on
  the mesh, so it needs airtime limits, loop protection and rate limits.
- **Remote radio admin.** Start read-only with a config viewer and channel URL or QR export. Editing and reboot last.

## Probably skip

MeshCore and Reticulum support, an embedded MQTT broker or bridge, SSO/OIDC and multi-user roles, a desktop app,
Kubernetes or Proxmox packaging, themes, translations, OTA firmware.

## Suggested order

Phase 1 is done. Next, from Phase 2:

1. Auto-traceroute with history, and the mesh health report.
2. The "latest readings" table for all nodes.
3. Then the map options and message extras.
