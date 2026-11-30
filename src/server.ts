// Bridge: Meshtastic node (TCP, serial or Bluetooth) -> WebSocket -> browser UI.
// Usage: npm start                     (reconnects to the last radio, or pick one on the page)
//        npm start -- ble [name]  |  npm start -- serial /dev/ttyACM0  |  npm start -- tcp 192.168.1.50[:4403]
// The web page starts immediately; the radio connects (and reconnects) in the background, and can be switched
// from the page. History is kept per radio in data/radios/<node id>.db (or one file with DB_PATH).
import { createWeb } from "./web.js";
import { DEFAULT_RETENTION_DAYS } from "./db.js";
import { AppConfig } from "./app-config.js";
import { RadioManager, migrateLegacyDb } from "./radios.js";
import { MODES, connLabel, validConnection, listSerialPorts, scanBluetooth, type Connection } from "./connections.js";
import { Notifier, channelsFor, notifyConfigFromEnv, describe as describeNotify } from "./notify.js";

const DATA_DIR = process.env.DATA_DIR ?? "data";
const PORT = Number(process.env.PORT ?? 3000);
const RETENTION_DAYS = Number(process.env.RETENTION_DAYS ?? DEFAULT_RETENTION_DAYS);
const DB_PATH = process.env.DB_PATH; // optional: one database for every radio

// Command line: optional "<mode> [target]"
const [modeArg, targetArg] = process.argv.slice(2);
let initial: Connection | undefined;
const config = new AppConfig(`${DATA_DIR}/app.json`);
if (modeArg) {
  try {
    initial = validConnection({ mode: modeArg, target: targetArg ?? (modeArg === "tcp" ? "meshtastic.local" : "") });
  } catch (e) {
    console.error(`${(e as Error).message}\n  npm start\n  npm start -- ble [name]\n  npm start -- serial /dev/ttyACM0\n  npm start -- tcp 192.168.1.50`);
    process.exit(1);
  }
} else initial = config.last();

if (!DB_PATH) {
  const moved = migrateLegacyDb(DATA_DIR);
  if (moved) console.log(`History moved to per-radio storage: ${moved}`);
}

// Phone alerts (ntfy / Telegram / webhook), from NOTIFY_* environment variables; off when none are set.
let notifier: Notifier;
try {
  const nc = notifyConfigFromEnv();
  notifier = new Notifier(channelsFor(nc), nc);
} catch (e) {
  console.error((e as Error).message);
  process.exit(1);
}
if (notifier.enabled) console.log(`Phone alerts: ${describeNotify(notifyConfigFromEnv())}`);

let manager: RadioManager;
const web = createWeb({
  port: PORT,
  state: () => manager.state, link: () => manager.status, db: () => manager.db, history: () => manager.db?.stats(),
  radios: {
    info: () => manager.info(),
    recent: () => config.recent(),
    connect: (c) => manager.connect(c),
    disconnect: () => manager.disconnect(),
    listSerial: listSerialPorts,
    scanBle: scanBluetooth,
  },
});
manager = new RadioManager({ dataDir: DATA_DIR, emit: (m: any) => { web.broadcast(m); if (m?.type === "alert") void notifier.alert(m.alert); }, retentionDays: RETENTION_DAYS, fixedDbPath: DB_PATH }, config);

// A library promise rejecting in the background must not take the whole server down.
process.on("unhandledRejection", (e) => console.error("[unhandled]", e));

try {
  await web.listen();
} catch (e) {
  console.error((e as Error).message);
  process.exit(1);
}
console.log(`Open http://localhost:${PORT}`);
if (initial) {
  console.log(`Radio: ${connLabel(initial)}${modeArg ? "" : " (last used; pick another on the page)"}`);
  await manager.connect(initial);
  const st = manager.db?.stats();
  if (st) console.log(`History: ${manager.info().history} (${st.nodes} nodes, ${st.packets} packets, ${st.messages} messages; packets kept ${RETENTION_DAYS} days)`);
} else {
  console.log(`No radio yet: choose one on the page (types: ${MODES.join(", ")})`);
}

let quitting = false;
async function quit() {
  if (quitting) process.exit(1); // second Ctrl+C: force
  quitting = true;
  console.log("\nShutting down and releasing the radio...");
  await manager.disconnect(false);
  await web.close();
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
