// Bridge: Meshtastic node (TCP, serial or Bluetooth) -> WebSocket -> browser UI.
// Usage: npm start -- tcp 192.168.1.50  |  npm start -- serial /dev/ttyACM0  |  npm start -- ble [name]
// The web page starts immediately; the radio connects (and reconnects) in the background.
import { TransportNode } from "@meshtastic/transport-node";
import { TransportNodeSerial } from "@meshtastic/transport-node-serial";
import type { Types } from "@meshtastic/core";
import { TransportNodeBle } from "./transport-ble.js";
import { RadioLink } from "./device.js";
import { MeshState } from "./state.js";
import { createWeb } from "./web.js";
import { MeshDb, DEFAULT_RETENTION_DAYS } from "./db.js";
import { AlertMonitor } from "./alerts.js";

const MODES = ["tcp", "serial", "ble"] as const;
const [mode = "tcp", targetArg] = process.argv.slice(2);
if (!(MODES as readonly string[]).includes(mode)) {
  console.error(`Unknown connection type "${mode}". Use one of: ${MODES.join(", ")}\n` +
    `  npm start -- tcp 192.168.1.50\n  npm start -- serial /dev/ttyACM0\n  npm start -- ble [name]`);
  process.exit(1);
}
const target = targetArg ?? (mode === "ble" ? "" : "meshtastic.local");
const PORT = Number(process.env.PORT ?? 3000);
const label = `${mode} ${target || "(first node found)"}`;
const DB_PATH = process.env.DB_PATH ?? "data/mesh.db";
const RETENTION_DAYS = Number(process.env.RETENTION_DAYS ?? DEFAULT_RETENTION_DAYS);

const open = (): Promise<Types.Transport> =>
  mode === "serial" ? TransportNodeSerial.create(target)
  : mode === "ble" ? TransportNodeBle.create(target)
  : TransportNode.create(target);

// web <-> state <-> link reference each other through getters
let state: MeshState;
let link: RadioLink;
let db: MeshDb;
try {
  db = new MeshDb(DB_PATH, { retentionDays: RETENTION_DAYS });
} catch (e) {
  console.error(`Could not open the history database at ${DB_PATH}: ${(e as Error).message}`);
  process.exit(1);
}
db.startPruning();
const web = createWeb({ port: PORT, state: () => state, link: () => link.status, history: () => db.stats(), db: () => db });
state = new MeshState(web.broadcast, () => link.device, () => Date.now(), db);
link = new RadioLink(open, label);
const alerts = new AlertMonitor({
  emit: web.broadcast, now: () => Date.now(), db,
  nodes: () => state.nodes.values(), node: (n) => state.nodes.get(n), myNode: () => state.myNode,
  listeningSince: () => (link.status.state === "connected" ? link.status.since : undefined),
}).start();
state.alerts = alerts;
link.on("device", (d) => state.attach(d));
link.on("lost", () => state.detach());
link.on("status", (s) => web.broadcast({ type: "link", link: s }));

// A library promise rejecting in the background must not take the whole server down.
process.on("unhandledRejection", (e) => console.error("[unhandled]", e));

try {
  await web.listen();
} catch (e) {
  console.error((e as Error).message);
  process.exit(1);
}
console.log(`Open http://localhost:${PORT}   (radio: ${label})`);
const st = db.stats();
console.log(`History: ${DB_PATH} (${st.nodes} nodes, ${st.packets} packets, ${st.messages} messages; packets kept ${RETENTION_DAYS} days)`);
link.start();

let quitting = false;
async function quit() {
  if (quitting) process.exit(1); // second Ctrl+C: force
  quitting = true;
  console.log("\nShutting down and releasing the radio...");
  alerts.stop();
  await link.stop();
  await web.close();
  state.flush();
  db.close();
  process.exit(0);
}
process.on("SIGINT", quit);
process.on("SIGTERM", quit);
// Ctrl+Z pauses the server but keeps the port busy, which makes the page hang. Say so, then pause.
process.on("SIGTSTP", () => {
  console.log(`\nPaused. Port ${PORT} stays in use and the page will not load until you resume.\n` +
    `Type "fg" to resume, then Ctrl+C to quit.`);
  process.kill(process.pid, "SIGSTOP");
});
