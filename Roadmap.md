# Roadmap

What to build next for Meshtastic Watch. Last updated January 2027, for release 10.

Meshtastic Watch is a single-user local tool, so the aim is what makes it more useful for one person watching a mesh.
Ideas come from a comparison with [MeshMonitor](https://meshmonitor.org/) (November 2026) and a look at other open
source mesh clients (January 2027). Both were read from their websites and documentation, not tried.

## Next

| Item | Why | Size |
|---|---|---|
| Notes and nicknames for nodes | Names on a mesh change or say little. Your own stay with the node, on this computer only. | S-M |
| Saved paths | Set paths are typed again each time. Name one once and pick it for a contact or channel. | S-M |
| Messages while the radio is disconnected | They can't be sent now. Hold them, show them as waiting, and send them when it is back. | M |
| Keyboard shortcuts | Search, and moving between channels, without the mouse. | S |

## Later

| Item | Why | Size |
|---|---|---|
| Scheduled traceroutes with history, and a traceroute explorer | Pings are on demand only. On a schedule they need an airtime limit. | M |
| Sending a direct message again when it isn't confirmed | With a limit, and a way to cancel. | S-M |
| Line of sight between two nodes | Shows why a link is weak. Needs elevation data from the internet. | M |
| Waypoints on the map | Ones in messages open on the map, but there is no list and none can be made. | M |
| An installable phone page (PWA) | Opens like an app on a phone. Needs https, which the page doesn't have by itself. | M |
| Asking for photos sent to you in a direct message | Watch asks for photos on channels, and sends them in direct messages, but can't ask there yet. | M |

## Big bets, only if wanted

- **Several radios at once.** A merged node list with each radio in its own color. The switcher uses one radio at a
  time, so this means reworking the single-radio session. Decide it deliberately.
- **Opt-in automation.** Welcoming new nodes, answering range tests, scheduled announcements. It transmits on the mesh,
  so it needs airtime limits, loop protection and rate limits.

## Probably skip

Reticulum support, an embedded MQTT broker or bridge, SSO/OIDC and multi-user roles, a desktop app, Kubernetes or
Proxmox packaging, translations, OTA firmware.

## Done

- **The first plan's small items:** local-only by default with an optional access token, phone alerts, exports and
  backup, Windows start script, radio, channel and keyword alerts, new-node alerts that wait for the name.
- **From its medium items:** the mesh health report, the readings table, coloring nodes by hops, grouping crowded nodes,
  replies, reactions and hop counts on messages, message routes, and Docker.
- **Once listed to skip or as a big bet:** MeshCore radios, colour themes, radio settings, and managing MeshCore
  repeaters over the mesh.
- **Release 10:** see its release notes.

## Not yet tried for real

Checked in tests and against simulated radios only, as far as this page knows:

- Direct messages, photos and voice clips along a set path.
- Flood and nearby advert labels in Traffic.
- An alert arriving on a phone, including for a channel set to **Every message**.
- Swiping the channel tabs, and scrolling back through messages, on a touch screen.
