// Bridge: Meshtastic node (TCP, serial or Bluetooth) -> WebSocket -> browser UI.
// Usage: npm start                     (reconnects to the last radio, or pick one on the page)
//        npm start -- ble [name]  |  npm start -- serial /dev/ttyACM0  |  npm start -- tcp 192.168.1.50[:4403]
// The web page starts immediately; the radio connects (and reconnects) in the background, and can be switched
// from the page. History is kept per radio in data/radios/<node id>.db (or one file with DB_PATH).
import { networkInterfaces } from "node:os";
import { createWeb } from "./web.js";
import { isLoopback, MIN_TOKEN_LENGTH } from "./access.js";
import { DEFAULT_RETENTION_DAYS } from "./db.js";
import { AppConfig } from "./app-config.js";
import { RadioManager, migrateLegacyDb } from "./radios.js";
import { MODES, connLabel, validConnection, listSerialPorts, scanBluetooth, type Connection } from "./connections.js";
import { Notifier, channelsFor, notifyConfigFromEnv, describe as describeNotify } from "./notify.js";
import { Gifs } from "./gifs.js";

const DATA_DIR = process.env.DATA_DIR ?? "data";
const PORT = Number(process.env.PORT ?? 3000);
const RETENTION_DAYS = Number(process.env.RETENTION_DAYS ?? DEFAULT_RETENTION_DAYS);
const DB_PATH = process.env.DB_PATH; // optional: one database for every radio
// Who can reach the page: this computer only by default. BIND_ADDRESS=0.0.0.0 opens it to the network
// (not HOST: some shells set HOST to the computer's name, which would quietly expose the server).
const BIND = process.env.BIND_ADDRESS?.trim() || "127.0.0.1";
const ACCESS_TOKEN = process.env.ACCESS_TOKEN?.trim() || undefined;
// In a container: listen on every address there, but answer as this computer only (the port is published on 127.0.0.1)
const THIS_PC_ONLY = /^(1|true|yes|on)$/i.test(process.env.THIS_PC_ONLY?.trim() ?? "");
if (ACCESS_TOKEN && ACCESS_TOKEN.length < MIN_TOKEN_LENGTH) {
  console.error(`ACCESS_TOKEN must be at least ${MIN_TOKEN_LENGTH} characters (a long random one is best).`);
  process.exit(1);
}

// Command line: optional "[meshcore] <mode> [target]"
const args = process.argv.slice(2);
const kindArg = args[0] === "meshcore" || args[0] === "meshtastic" ? args.shift() : undefined;
const [modeArg, targetArg] = args;
let initial: Connection | undefined;
const config = new AppConfig(`${DATA_DIR}/app.json`);
if (modeArg) {
  try {
    initial = validConnection({ mode: modeArg, kind: kindArg, target: targetArg ?? (modeArg === "tcp" && kindArg !== "meshcore" ? "meshtastic.local" : "") });
  } catch (e) {
    console.error(`${(e as Error).message}\n  npm start\n  npm start -- ble [name]\n  npm start -- serial /dev/ttyACM0\n  npm start -- tcp 192.168.1.50\n  npm start -- meshcore serial COM5\n  npm start -- meshcore tcp 192.168.1.60`);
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

// GIF search: the GIPHY key from GIPHY_API_KEY, or else the one set in the page's GIF panel (kept in app.json)
const ENV_GIPHY_KEY = process.env.GIPHY_API_KEY?.trim() || undefined;
const gifs = new Gifs(() => ENV_GIPHY_KEY ?? config.giphyKey());

let manager: RadioManager;
const web = createWeb({
  gifs, ...(ENV_GIPHY_KEY ? {} : { setGifKey: (k: string | undefined) => config.setGiphyKey(k) }),
  port: PORT, bind: BIND, accessToken: ACCESS_TOKEN, thisPcOnly: THIS_PC_ONLY,
  state: () => manager.state, link: () => manager.status, db: () => manager.db, history: () => manager.db?.stats(),
  radios: {
    info: () => manager.info(),
    recent: () => manager.recentRadios(),
    forget: (c, deleteHistory) => manager.forget(c, deleteHistory),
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
if (THIS_PC_ONLY && !isLoopback(BIND)) {
  console.log(`Only this computer can open it${ACCESS_TOKEN ? " (sign in with ACCESS_TOKEN)" : ""}: publish the port on 127.0.0.1 only ` +
    `(e.g. -p 127.0.0.1:${PORT}:${PORT}). To use it from other devices, see "Docker" in the README.`);
} else if (isLoopback(BIND)) {
  console.log(`Only this computer can open it${ACCESS_TOKEN ? " (sign in with ACCESS_TOKEN)" : ""}. To use it from other devices, see "Access from other devices" in the README.`);
} else {
  const lan = BIND === "0.0.0.0" || BIND === "::"
    ? Object.values(networkInterfaces()).flat().filter((a) => a && a.family === "IPv4" && !a.internal).map((a) => a!.address)
    : [BIND];
  for (const a of lan) console.log(`From other devices: http://${a}:${PORT}`);
  if (ACCESS_TOKEN) console.log("Sign in with ACCESS_TOKEN. Use it only on a network you trust: the connection is not encrypted (http).");
  else console.warn(
    "\n*** WARNING: open to the network WITHOUT an access token. Anyone who can reach this computer can read your mesh,\n" +
    "*** send messages from your radio and switch radios. Set ACCESS_TOKEN (see the README), or leave BIND_ADDRESS unset.\n");
}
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
