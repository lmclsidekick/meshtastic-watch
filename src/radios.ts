// One radio session at a time (connection + history + state + alerts), switchable while running.
// History is kept per radio: data/radios/<node number in hex>.db
import { existsSync, mkdirSync, renameSync, rmSync, statSync } from "node:fs";
import { join } from "node:path";
import type { Types } from "@meshtastic/core";
import { RadioLink, type LinkOptions, type LinkStatus, type ReconnectingLink } from "./device.js";
import { MeshCoreLink } from "./meshcore-link.js";
import { MeshCoreDriver, type MeshCoreConnection } from "./drivers/meshcore.js";
import { MeshState, type Emit } from "./state.js";
import { MeshDb } from "./db.js";
import { AlertMonitor } from "./alerts.js";
import { AppConfig, type RecentRadio } from "./app-config.js";
import { connKey, connLabel, kindOf, openTransport, type Connection } from "./connections.js";

export const hexId = (n: number) => (n >>> 0).toString(16).padStart(8, "0");

export interface RadioInfo {
  /** Connection key ("ble:Meshtastic_dd24"); the page reloads when this changes. */
  key: string | null;
  connection: Connection | null;
  label: string;
  nodeNum: number | null;
  name: string | null;
  /** Database file in use, or null until the radio has said who it is. */
  history: string | null;
}

export interface ManagerOptions {
  dataDir: string;
  emit: Emit;
  retentionDays?: number;
  /** One fixed database for every radio (DB_PATH); disables per-radio history. */
  fixedDbPath?: string;
  open?: (c: Connection) => Promise<Types.Transport>;
  /** For tests: how to open a MeshCore radio (by default USB or WiFi through meshcore.js). */
  openMeshCore?: (c: Connection) => MeshCoreConnection;
  linkOptions?: Partial<LinkOptions>;
  alertCheckMs?: number;
  now?: () => number;
}

/** A radio in the recent list, with the size of its saved history (bytes) and whether another entry also uses it. */
export type RecentRadioInfo = RecentRadio & { historyBytes?: number; historyShared?: boolean };
const fileBytes = (path: string) => { try { return statSync(path).size; } catch { return 0; } };
const HISTORY_FILES = ["", "-wal", "-shm"];

const NO_LINK = (): LinkStatus => ({ state: "none", label: "", attempt: 0, since: Date.now() });

export class RadioManager {
  conn?: Connection;
  link?: ReconnectingLink;
  state: MeshState;
  alerts: AlertMonitor;
  db?: MeshDb;
  private dbPath?: string;
  private session = 0;
  private now: () => number;

  constructor(private o: ManagerOptions, readonly config: AppConfig) {
    this.now = o.now ?? (() => Date.now());
    this.state = this.newState();
    this.alerts = this.newAlerts();
  }

  get status(): LinkStatus { return this.link?.status ?? NO_LINK(); }

  info(): RadioInfo {
    const me = this.state.myNode;
    const n = me == null ? undefined : this.state.nodes.get(me);
    return {
      key: this.conn ? connKey(this.conn) : null, connection: this.conn ?? null,
      label: this.conn ? connLabel(this.conn) : "No radio selected",
      nodeNum: me ?? null, name: n?.name || n?.short || null, history: this.dbPath ?? null,
    };
  }

  dbFileFor(nodeNum: number) { return this.o.fixedDbPath ?? join(this.o.dataDir, "radios", `${hexId(nodeNum)}.db`); }

  /**
   * The recent radios, each with its saved history's size. Shared: another entry is the same radio (e.g. over USB and
   * Bluetooth), or it is the radio in use; its history then can't be deleted with this entry.
   */
  recentRadios(): RecentRadioInfo[] {
    const list = this.config.recent(), me = this.conn ? this.state.myNode : undefined;
    return list.map((r) => {
      if (r.nodeNum == null || this.o.fixedDbPath) return r;
      const path = this.dbFileFor(r.nodeNum), bytes = fileBytes(path) + fileBytes(path + "-wal");
      if (!bytes) return r;
      return { ...r, historyBytes: bytes, historyShared: r.nodeNum === me || list.some((x) => x !== r && x.nodeNum === r.nodeNum) };
    });
  }

  /**
   * Take a radio off the recent list. With deleteHistory, also delete its saved history, unless another entry or the
   * radio in use still uses it. Not the radio in use. Resolves with the history file deleted, if any.
   */
  forget(conn: Connection, deleteHistory = false) {
    return this.serialized(async () => {
      const r = this.config.find(conn);
      if (!r) throw new Error("That radio isn't in your list");
      if (this.conn && connKey(this.conn) === connKey(conn)) throw new Error("This radio is in use: switch to another or disconnect it first");
      const shared = this.recentRadios().find((x) => connKey(x) === connKey(conn))?.historyShared;
      this.config.forget(conn);
      if (!deleteHistory || r.nodeNum == null || this.o.fixedDbPath || shared) return { deleted: null as string | null };
      const path = this.dbFileFor(r.nodeNum);
      if (!existsSync(path)) return { deleted: null };
      try { for (const ext of HISTORY_FILES) rmSync(path + ext, { force: true }); }
      catch (e) { throw new Error(`Removed from the list, but its history couldn't be deleted (${path}): ${(e as Error).message}`); }
      console.log(`[radio] deleted the history of ${hexId(r.nodeNum)}: ${path}`);
      return { deleted: path };
    });
  }

  /** Connect to a radio (replacing the current one). Opens its history right away if it was used before. */
  connect(conn: Connection) { return this.serialized(() => this.doConnect(conn)); }

  /** Stop the current radio session (releases the radio, saves pending changes). */
  disconnect(announce = true) { return this.serialized(() => this.doDisconnect(announce)); }

  // Switches can arrive while an earlier one is still running (e.g. waiting for a USB port to close); overlapping
  // them closed the same history database twice and left the radio half switched, so they run one at a time.
  private queue: Promise<unknown> = Promise.resolve();
  private serialized<T>(fn: () => Promise<T>): Promise<T> {
    const run = this.queue.then(fn);
    this.queue = run.catch(() => {});
    return run;
  }

  private async doConnect(conn: Connection) {
    await this.doDisconnect(false);
    const id = ++this.session;
    this.conn = conn;
    const known = this.o.fixedDbPath ? undefined : this.config.nodeFor(conn);
    let path = this.o.fixedDbPath ?? (known != null ? this.dbFileFor(known) : undefined);
    if (path) {
      try { this.openDb(path); }
      catch (e) {
        console.error(`[radio] could not open ${path}: ${(e as Error).message}`);
        this.o.emit({ type: "error", text: `Could not open this radio's history (${path}): ${(e as Error).message}` });
        path = undefined;
      }
    }
    this.state = this.newState();
    this.alerts = this.newAlerts();
    this.state.onMyNode = (num) => { if (id === this.session) this.identified(num); };

    const link = kindOf(conn) === "meshcore"
      ? new MeshCoreLink(conn, (mc) => { const d = new MeshCoreDriver(this.state, mc); this.state.useDriver(d); return d; },
        connLabel(conn), this.o.linkOptions, this.o.openMeshCore)
      : new RadioLink(() => (this.o.open ?? openTransport)(conn), connLabel(conn), this.o.linkOptions);
    this.link = link;
    link.on("device", (d) => { if (id === this.session) this.state.attach(d); });
    link.on("lost", () => { if (id === this.session) this.state.detach(); });
    link.on("status", (s) => {
      if (id !== this.session) return;
      this.o.emit({ type: "link", link: s }); this.alerts.linkChanged(s);
      if (s.state === "connected") this.rememberName(conn);
      // Never a usable radio (e.g. a repeater's USB console): don't pick it again on the next start
      if (s.state === "failed" && this.config.nodeFor(conn) == null) this.config.forget(conn);
    });
    this.config.remember(conn);
    this.alerts.start(this.o.alertCheckMs);
    link.start();
    console.log(`[radio] using ${connLabel(conn)}${path ? ` (history: ${path})` : " (new radio: history opens once it reports its id)"}`);
    this.announce();
  }

  private async doDisconnect(announce: boolean) {
    this.session++;
    const { link, alerts, state, db } = this;
    alerts.stop();
    if (link) { link.removeAllListeners(); await link.stop(); }
    // The link's "lost" no longer reaches the state (its listeners are gone): end the driver's pings, polls and
    // waits here, before its history closes. Else they ran on, on a closed connection and database.
    state.detach();
    state.releaseDb(); alerts.releaseDb();
    db?.close();
    this.link = undefined; this.db = undefined; this.dbPath = undefined;
    if (announce) {
      this.conn = undefined;
      this.state = this.newState(); this.alerts = this.newAlerts();
      this.announce();
    }
  }

  /** The radio told us its node number: make sure we are writing to its own history. */
  private identified(num: number) {
    const path = this.dbFileFor(num);
    if (path !== this.dbPath) {
      // Open the new file fully before switching to it, so a failure leaves the current history in use
      let next: MeshDb;
      try { next = new MeshDb(path, { retentionDays: this.o.retentionDays }); next.prune(); }
      catch (e) {
        const msg = `Could not open the history for radio ${hexId(num)} (${path}): ${(e as Error).message}`;
        console.error(`[radio] ${msg}`);
        this.o.emit({ type: "error", text: msg });
        return;
      }
      const old = this.db;
      this.useOpenedDb(next, path);
      this.state.useDb(next);
      this.alerts.useDb(next);
      old?.close();
      console.log(`[radio] ${hexId(num)} history: ${path}`);
    }
    if (this.conn) {
      const n = this.state.nodes.get(num);
      this.config.remember(this.conn, { nodeNum: num, name: n?.name || n?.short });
    }
    this.announce();
  }

  /** Once set up, the radio's own name is known (on a first connect it comes after its node id): keep it for the list. */
  private rememberName(conn: Connection) {
    const me = this.state.myNode, n = me == null ? undefined : this.state.nodes.get(me);
    if (me == null || !(n?.name || n?.short)) return;
    if (this.config.find(conn)?.name === (n.name || n.short)) return;
    this.config.remember(conn, { nodeNum: me, name: n.name || n.short });
    this.announce();
  }

  private openDb(path: string) { this.useOpenedDb(new MeshDb(path, { retentionDays: this.o.retentionDays }), path); }
  private useOpenedDb(db: MeshDb, path: string) { this.db = db; this.dbPath = path; db.startPruning(); }

  /** Tell every page what radio this is now, with a full snapshot. */
  private announce() {
    this.o.emit({ type: "snapshot", ...this.state.snapshot(), link: this.status, radio: this.info() });
  }

  private newState() { return new MeshState(this.o.emit, () => this.link?.device, this.now, this.db); }

  private newAlerts() {
    const a = new AlertMonitor({
      emit: this.o.emit, now: this.now, db: this.db,
      nodes: () => this.state.nodes.values(), node: (n) => this.state.nodes.get(n), myNode: () => this.state.myNode,
      listeningSince: () => (this.link?.status.state === "connected" ? this.link.status.since : undefined),
      channelName: (i) => this.state.channels().find((c) => c.index === i)?.name,
    });
    this.state.alerts = a;
    return a;
  }
}

/**
 * Before per-radio history, everything lived in data/mesh.db. Move it to its radio's file once
 * (the radio is known from its saved node number). Returns the new path, or undefined if nothing moved.
 */
export function migrateLegacyDb(dataDir: string): string | undefined {
  const legacy = join(dataDir, "mesh.db");
  if (!existsSync(legacy)) return;
  let me: number | undefined;
  try { const db = new MeshDb(legacy); me = db.myNode; db.close(); } catch { return; }
  if (me == null) return;
  const target = join(dataDir, "radios", `${hexId(me)}.db`);
  if (existsSync(target)) return;
  mkdirSync(join(dataDir, "radios"), { recursive: true });
  for (const ext of ["", "-wal", "-shm"]) if (existsSync(legacy + ext)) renameSync(legacy + ext, target + ext);
  return target;
}
