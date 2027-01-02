// History storage: one SQLite file (Node's built-in node:sqlite, nothing to install).
// Keeps nodes, packets, messages, telemetry, heard links and pings across restarts.
import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import type { NodeState } from "./state.js";
import type { TeamInfo } from "./team.js";
import type { ReactionHashes } from "./reactions.js";

export const SCHEMA_VERSION = 19; // 2: neighbor reports, 3: favorite alerts, 4: environment (sensor) telemetry, 5: node role, hardware, channel use, 6: altitude,
// 7: node public keys (MeshCore) and sender names on messages, 8: MeshCore packets: sender name, copies heard, fingerprint,
// 9: replies and reactions on messages (the radio's packet id, the message answered, a reaction flag), 10: message routes,
// 11: MeshCore packet routes (the repeaters a flooded packet passed), 12: MeshCore packet regions,
// 13: MeshCore packets heard on a MediaMesh radio's second radio, and the key start of a sender or recipient not known,
// 14: what a node's team beacons say, 15: when a node was last heard on a MediaMesh radio's second radio, and which
// radio heard each link, 16: pieces of photos and videos heard on a channel, 17: which MeshCore packets are photo pieces
// or requests for them, 18: the hashes a phone app's reaction names a MeshCore message by, 19: the fewest and most hops
// a MeshCore packet's copies came through
export const DEFAULT_RETENTION_DAYS = 7;

export interface PacketRow {
  id?: number; time: number; from: number; to: number; relay: number | null; hops: number | null;
  port: string; snr?: number | null; rssi?: number | null; mqtt: boolean;
  /** MeshCore: the sender's name when the packet gives only that; a fingerprint of the packet; how many copies were heard */
  fromName?: string; pid?: string; heard?: number;
  /** MeshCore: the fewest and most hops its copies came through, when they differ (`hops`: the first one heard) */
  hopsMin?: number; hopsMax?: number;
  /** MeshCore, flooded packets: the repeaters it passed, oldest first (0: one that couldn't be told apart) */
  route?: number[];
  /** MeshCore: the region the packet is tagged with ("": a region not known here) */
  region?: string;
  /** MeshCore, MediaMesh firmware: heard on the radio's second radio (radio2), not its main one */
  radio2?: boolean;
  /** MeshCore: the start of the sender's / recipient's key (hex) when it isn't a node seen before */
  fromKey?: string; toKey?: string;
  /** MeshCore channel data: a piece of a photo or video ("piece"), or a request for pieces ("ask") */
  media?: "piece" | "ask";
}
/** The message a reply answers, as shown above the reply. */
export interface MessageQuote { from: number; fromName?: string; text: string }
/**
 * fromName: the sender's name when only that is known (a MeshCore channel message from someone not in the contacts).
 * mid: the saved row's id. pktId: the radio's packet id (Meshtastic), which replies on air refer to.
 * replyTo: the mid of the message this one answers; reaction: an emoji reacting to it. quote: that message, when saved.
 * react: the hashes a phone app's reaction names this message by (MeshCore, reactions.ts).
 */
export interface MessageRow {
  time: number; from: number; to: number; channel: number; text: string; fromName?: string;
  mid?: number; pktId?: number; replyTo?: number; reaction?: boolean; quote?: MessageQuote; path?: MessagePath;
  react?: ReactionHashes;
}
/**
 * A repeater on a message's route: the start of its key (hex, as the packet names it), and the node when exactly one
 * known node matches it (several can share one byte).
 */
export interface PathHop { id: string; num?: number }
/**
 * How a message got here, as far as the radio can tell.
 * - hops: how many times it was passed on (MeshCore: null when it came along a known route, which doesn't say).
 * - route: the repeaters it passed, in order from the sender (MeshCore channel messages, when the radio logged the packet).
 * - relay: the node our radio heard it from (Meshtastic: from one byte of its number, so a best guess).
 * - snr, rssi: the signal our radio heard it with; mqtt: it came over the internet, not the air (Meshtastic).
 * - copies: our own channel message (MeshCore): each copy heard from a repeater passing it on, with its route.
 */
export interface MessagePath {
  hops?: number | null; route?: PathHop[]; relay?: PathHop; snr?: number; rssi?: number; mqtt?: boolean;
  copies?: { route: PathHop[]; snr?: number }[];
  /** MeshCore, someone else's channel message: more copies heard after the first, as repeaters passed it on. */
  repeats?: number;
  /**
   * MeshCore channel message: the region (flood scope) it was tagged with: its name, "" for one not known here, or
   * "-" for one of ours sent without a region while the radio has one. Left out when it carried none.
   */
  region?: string;
}
export interface TelemetryRow {
  time: number; num: number; battery?: number | null; voltage?: number | null;
  channelUtil?: number | null; airUtilTx?: number | null; uptime?: number | null;
}
/** A weather/air sensor reading from a node: degrees C, percent, hectopascals, megaohms. Missing values are null. */
export interface EnvironmentRow {
  time: number; num: number; temperature?: number | null; humidity?: number | null;
  pressure?: number | null; gasResistance?: number | null;
}
/** heard1, heard2: how often the main radio and a MediaMesh radio's second radio heard it (none for links saved before that was kept). */
export interface LinkRow { a: number; b: number; count: number; last: number; snr: number | null; heard1?: number; heard2?: number }
export interface NeighborReportRow {
  reporter: number; time: number; interval: number | null;
  neighbors: { num: number; snr: number | null }[];
}
export type AlertKind = "quiet" | "back" | "battery" | "message" | "new" | "radio" | "channel" | "keyword" | "team";
export interface AlertSettings {
  quiet: boolean; quietMin: number;   // not heard for quietMin minutes (while the radio was listening)
  back: boolean;                      // heard again after going quiet
  battery: boolean; batteryPct: number;
  message: boolean;                   // a direct message from this node
}
export const DEFAULT_ALERT_SETTINGS: AlertSettings = { quiet: true, quietMin: 60, back: true, battery: true, batteryPct: 20, message: true };
export interface AlertRow { id?: number; time: number; num: number; kind: AlertKind; text: string; seen?: boolean }
export interface PingRow {
  time: number; num: number; ok: boolean; rtt?: number | null; error?: string | null;
  route?: number[]; routeBack?: number[]; snrTowards?: (number | null)[]; snrBack?: (number | null)[];
}

const u32 = (v: unknown) => Number(v) >>> 0;
const messageFromRow = (r: any): MessageRow => {
  const m: MessageRow = { time: Number(r.time), from: u32(r.from_num), to: u32(r.to_num), channel: Number(r.channel), text: r.text };
  if (r.from_name != null) m.fromName = r.from_name;
  if (r.id != null) m.mid = Number(r.id);
  if (r.pkt_id != null) m.pktId = u32(r.pkt_id);
  if (r.reply_to != null) m.replyTo = Number(r.reply_to);
  if (r.reaction) m.reaction = true;
  if (r.react_short != null && r.react_long != null) m.react = { short: r.react_short, long: r.react_long };
  if (r.q_text != null) m.quote = { from: u32(r.q_from), ...(r.q_name != null ? { fromName: r.q_name } : {}), text: r.q_text };
  if (r.path != null) { try { m.path = JSON.parse(r.path); } catch { /* a damaged route: leave it out */ } }
  return m;
};
/** Messages with the message each one answers (q_*), when it is still saved. */
const WITH_QUOTE = `SELECT m.*, q.from_num AS q_from, q.from_name AS q_name, q.text AS q_text
  FROM messages m LEFT JOIN messages q ON q.id = m.reply_to`;
const num = (v: unknown) => (v == null ? null : Number(v));

export class MeshDb {
  readonly db: DatabaseSync;
  readonly retentionDays: number;
  private pruneTimer?: NodeJS.Timeout;

  /** @param path a file path, or ":memory:" for tests */
  constructor(path: string, opts: { retentionDays?: number } = {}) {
    if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });
    this.db = new DatabaseSync(path);
    this.retentionDays = opts.retentionDays ?? DEFAULT_RETENTION_DAYS;
    try {
      this.db.exec("PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL; PRAGMA foreign_keys = ON;");
      this.migrate();
    } catch (e) {
      // A damaged file fails here; don't leave it open (on Windows that locks the file against deletion)
      try { this.db.close(); } catch { /* already closed */ }
      throw e;
    }
  }

  private migrate() {
    const v = Number((this.db.prepare("PRAGMA user_version").get() as any).user_version);
    if (v >= SCHEMA_VERSION) return;
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT);
      CREATE TABLE IF NOT EXISTS nodes (
        num INTEGER PRIMARY KEY, name TEXT, short TEXT, lat REAL, lon REAL, snr REAL,
        last_heard INTEGER NOT NULL DEFAULT 0, battery REAL, voltage REAL, fav INTEGER NOT NULL DEFAULT 0, hops_away INTEGER,
        role TEXT, hw TEXT, channel_util REAL, air_util_tx REAL, alt INTEGER);
      CREATE TABLE IF NOT EXISTS packets (
        id INTEGER PRIMARY KEY AUTOINCREMENT, time INTEGER NOT NULL, from_num INTEGER NOT NULL, to_num INTEGER NOT NULL,
        relay INTEGER, hops INTEGER, port TEXT NOT NULL, snr REAL, rssi REAL, mqtt INTEGER NOT NULL DEFAULT 0);
      CREATE INDEX IF NOT EXISTS packets_time ON packets(time);
      CREATE INDEX IF NOT EXISTS packets_from_time ON packets(from_num, time);
      CREATE TABLE IF NOT EXISTS messages (
        id INTEGER PRIMARY KEY AUTOINCREMENT, time INTEGER NOT NULL, from_num INTEGER NOT NULL, to_num INTEGER NOT NULL,
        channel INTEGER NOT NULL DEFAULT 0, text TEXT NOT NULL);
      CREATE INDEX IF NOT EXISTS messages_time ON messages(time);
      CREATE TABLE IF NOT EXISTS telemetry (
        id INTEGER PRIMARY KEY AUTOINCREMENT, time INTEGER NOT NULL, num INTEGER NOT NULL,
        battery REAL, voltage REAL, channel_util REAL, air_util_tx REAL, uptime INTEGER);
      CREATE INDEX IF NOT EXISTS telemetry_num_time ON telemetry(num, time);
      CREATE TABLE IF NOT EXISTS links (
        a INTEGER NOT NULL, b INTEGER NOT NULL, count INTEGER NOT NULL DEFAULT 0, last INTEGER NOT NULL, snr REAL,
        PRIMARY KEY (a, b));
      CREATE TABLE IF NOT EXISTS pings (
        id INTEGER PRIMARY KEY AUTOINCREMENT, time INTEGER NOT NULL, num INTEGER NOT NULL, ok INTEGER NOT NULL,
        rtt INTEGER, error TEXT, route TEXT, route_back TEXT, snr_towards TEXT, snr_back TEXT);
      CREATE INDEX IF NOT EXISTS pings_num_time ON pings(num, time);
      -- v2: each node's latest neighbor report (who it hears directly); a new report replaces the old one
      CREATE TABLE IF NOT EXISTS neighbor_reports (reporter INTEGER PRIMARY KEY, time INTEGER NOT NULL, interval INTEGER);
      CREATE TABLE IF NOT EXISTS neighbors (
        reporter INTEGER NOT NULL REFERENCES neighbor_reports(reporter) ON DELETE CASCADE,
        num INTEGER NOT NULL, snr REAL, PRIMARY KEY (reporter, num));
      -- v3: favorite alerts (settings per node; raised alerts with a "seen" flag so missed ones show later)
      CREATE TABLE IF NOT EXISTS alert_settings (
        num INTEGER PRIMARY KEY, quiet INTEGER NOT NULL, quiet_min INTEGER NOT NULL, back INTEGER NOT NULL,
        battery INTEGER NOT NULL, battery_pct INTEGER NOT NULL, message INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS alerts (
        id INTEGER PRIMARY KEY AUTOINCREMENT, time INTEGER NOT NULL, num INTEGER NOT NULL, kind TEXT NOT NULL,
        text TEXT NOT NULL, seen INTEGER NOT NULL DEFAULT 0);
      CREATE INDEX IF NOT EXISTS alerts_num_kind ON alerts(num, kind, id);
      -- v4: weather / air sensor readings (environment telemetry), pruned with the rest of the telemetry
      CREATE TABLE IF NOT EXISTS environment (
        id INTEGER PRIMARY KEY AUTOINCREMENT, time INTEGER NOT NULL, num INTEGER NOT NULL,
        temperature REAL, humidity REAL, pressure REAL, gas_resistance REAL);
      CREATE INDEX IF NOT EXISTS environment_num_time ON environment(num, time);
      -- v7: a node's full public key (MeshCore identifies nodes by key; num is its first 4 bytes)
      CREATE TABLE IF NOT EXISTS node_keys (num INTEGER PRIMARY KEY, pubkey TEXT NOT NULL);
      -- v16: pieces of photos and videos flooded on a channel (media.ts), by clip session id; kept like messages
      CREATE TABLE IF NOT EXISTS media_pieces (sid TEXT NOT NULL, idx INTEGER NOT NULL, data BLOB NOT NULL, time INTEGER NOT NULL,
        PRIMARY KEY (sid, idx));
    `);
    // v5: columns added to an existing nodes table (CREATE TABLE IF NOT EXISTS doesn't add columns)
    const have = new Set((this.db.prepare("PRAGMA table_info(nodes)").all() as any[]).map((c) => c.name));
    for (const [col, type] of [["role", "TEXT"], ["hw", "TEXT"], ["channel_util", "REAL"], ["air_util_tx", "REAL"], ["alt", "INTEGER"], ["team", "TEXT"], ["mm", "INTEGER"]]) { // v14: team, v15: mm
      if (!have.has(col)) this.db.exec(`ALTER TABLE nodes ADD COLUMN ${col} ${type}`);
    }
    const msgCols = new Set((this.db.prepare("PRAGMA table_info(messages)").all() as any[]).map((c) => c.name));
    if (!msgCols.has("from_name")) this.db.exec("ALTER TABLE messages ADD COLUMN from_name TEXT"); // v7
    for (const [col, type] of [["pkt_id", "INTEGER"], ["reply_to", "INTEGER"], ["reaction", "INTEGER"], ["path", "TEXT"], ["react_short", "TEXT"], ["react_long", "TEXT"]]) // v9, v10, v18
      if (!msgCols.has(col)) this.db.exec(`ALTER TABLE messages ADD COLUMN ${col} ${type}`);
    this.db.exec("CREATE INDEX IF NOT EXISTS messages_pkt ON messages(pkt_id)");
    const pktCols = new Set((this.db.prepare("PRAGMA table_info(packets)").all() as any[]).map((c) => c.name));
    for (const [col, type] of [["from_name", "TEXT"], ["pid", "TEXT"], ["heard", "INTEGER"], ["route", "TEXT"], ["region", "TEXT"], ["radio2", "INTEGER"], ["from_key", "TEXT"], ["to_key", "TEXT"], ["media", "TEXT"], ["hops_min", "INTEGER"], ["hops_max", "INTEGER"]]) // v8, v11, v12, v13, v17, v19
      if (!pktCols.has(col)) this.db.exec(`ALTER TABLE packets ADD COLUMN ${col} ${type}`);
    const linkCols = new Set((this.db.prepare("PRAGMA table_info(links)").all() as any[]).map((c) => c.name));
    for (const col of ["heard1", "heard2"]) // v15: how often each radio heard the link
      if (!linkCols.has(col)) this.db.exec(`ALTER TABLE links ADD COLUMN ${col} INTEGER`);
    this.db.exec(`PRAGMA user_version = ${SCHEMA_VERSION}`);
  }

  close() { clearInterval(this.pruneTimer); this.db.close(); }

  // ---- meta ----
  getMeta(key: string): string | undefined {
    const r = this.db.prepare("SELECT value FROM meta WHERE key = ?").get(key) as any;
    return r?.value ?? undefined;
  }
  setMeta(key: string, value: string) {
    this.db.prepare("INSERT INTO meta(key, value) VALUES(?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").run(key, value);
  }
  get myNode(): number | undefined { const v = this.getMeta("myNode"); return v == null ? undefined : u32(v); }
  set myNode(n: number | undefined) { if (n != null) this.setMeta("myNode", String(n >>> 0)); }

  // ---- nodes ----
  saveNodes(nodes: Iterable<NodeState>) {
    const stmt = this.db.prepare(`
      INSERT INTO nodes(num, name, short, lat, lon, snr, last_heard, battery, voltage, fav, hops_away, role, hw, channel_util, air_util_tx, alt, team, mm)
      VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(num) DO UPDATE SET name = excluded.name, short = excluded.short, lat = excluded.lat, lon = excluded.lon,
        snr = excluded.snr, last_heard = excluded.last_heard, battery = excluded.battery, voltage = excluded.voltage,
        fav = excluded.fav, hops_away = excluded.hops_away, role = excluded.role, hw = excluded.hw,
        channel_util = excluded.channel_util, air_util_tx = excluded.air_util_tx, alt = excluded.alt, team = excluded.team, mm = excluded.mm`);
    this.tx(() => {
      for (const n of nodes) {
        stmt.run(n.num >>> 0, n.name ?? null, n.short ?? null, n.lat ?? null, n.lon ?? null, n.snr ?? null,
          Math.round(n.lastHeard || 0), n.battery ?? null, n.voltage ?? null, n.fav ? 1 : 0, n.hopsAway ?? null,
          n.role ?? null, n.hw ?? null, n.channelUtil ?? null, n.airUtilTx ?? null, n.alt ?? null, n.team ? JSON.stringify(n.team) : null, n.mm ?? null);
      }
    });
  }
  loadNodes(): NodeState[] {
    return (this.db.prepare("SELECT * FROM nodes").all() as any[]).map((r) => {
      const n: NodeState = { num: u32(r.num), lastHeard: Number(r.last_heard) };
      if (r.name != null) n.name = r.name;
      if (r.short != null) n.short = r.short;
      if (r.lat != null) { n.lat = r.lat; n.lon = r.lon; }
      if (r.snr != null) n.snr = r.snr;
      if (r.battery != null) n.battery = r.battery;
      if (r.voltage != null) n.voltage = r.voltage;
      if (r.fav) n.fav = true;
      if (r.hops_away != null) n.hopsAway = Number(r.hops_away);
      if (r.role != null) n.role = r.role;
      if (r.hw != null) n.hw = r.hw;
      if (r.channel_util != null) n.channelUtil = r.channel_util;
      if (r.air_util_tx != null) n.airUtilTx = r.air_util_tx;
      if (r.alt != null) n.alt = Number(r.alt);
      const team = teamFromRow(r.team);
      if (team) n.team = team;
      if (r.mm != null) n.mm = Number(r.mm);
      return n;
    });
  }

  // ---- packets ----
  addPacket(p: PacketRow) {
    this.db.prepare("INSERT INTO packets(time, from_num, to_num, relay, hops, port, snr, rssi, mqtt, from_name, pid, heard, route, region, radio2, from_key, to_key, media) VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
      .run(p.time, p.from >>> 0, p.to >>> 0, p.relay, p.hops, p.port, p.snr ?? null, p.rssi ?? null, p.mqtt ? 1 : 0,
        p.fromName ?? null, p.pid ?? null, p.pid ? 1 : null, p.route?.length ? JSON.stringify(p.route.map((n) => n >>> 0)) : null, p.region ?? null,
        p.radio2 ? 1 : null, p.fromKey ?? null, p.toKey ?? null, p.media ?? null);
  }
  /** Another copy of a packet already saved (a MeshCore repeater passing it on): counted on the newest one with that fingerprint since `since`. */
  countCopy(pid: string, since: number, hops: number | null = null) {
    // (SQLite's two-value MIN and MAX give NULL when either is: a copy or a packet without a hop count leaves the other's)
    this.db.prepare("UPDATE packets SET heard = COALESCE(heard, 1) + 1, hops_min = COALESCE(MIN(COALESCE(hops_min, hops), ?1), ?1, hops_min), " +
      "hops_max = COALESCE(MAX(COALESCE(hops_max, hops), ?1), ?1, hops_max) WHERE id = (SELECT id FROM packets WHERE time >= ?2 AND pid = ?3 ORDER BY id DESC LIMIT 1)")
      .run(hops, since, pid);
  }
  /** Newest `limit` packets, returned oldest first. */
  recentPackets(limit = 200): PacketRow[] {
    return (this.db.prepare("SELECT * FROM packets ORDER BY time DESC, id DESC LIMIT ?").all(limit) as any[]).reverse().map(packetFromRow);
  }
  packetsBetween(from: number, to: number, limit = 5000): PacketRow[] {
    return (this.db.prepare("SELECT * FROM packets WHERE time >= ? AND time <= ? ORDER BY time, id LIMIT ?").all(from, to, limit) as any[]).map(packetFromRow);
  }

  // Bucketing note: node:sqlite binds JS numbers as REAL, so bucket sizes are CAST to INTEGER to get whole buckets.

  /** Packet counts per time bucket (all nodes), for the timeline's activity bars. */
  packetHistogram(from: number, to: number, bucketMs: number): { t: number; count: number }[] {
    return (this.db.prepare(`SELECT (time / CAST(? AS INTEGER)) * CAST(? AS INTEGER) AS t, COUNT(*) AS c FROM packets WHERE time >= ? AND time <= ? GROUP BY t ORDER BY t`)
      .all(bucketMs, bucketMs, from, to) as any[]).map((r) => ({ t: Number(r.t), count: Number(r.c) }));
  }

  /**
   * One node's activity per time bucket: packets heard from it, and the average SNR of the
   * packets heard directly (0 hops), which is the signal between it and this radio.
   */
  nodeActivity(numId: number, since: number, bucketMs: number): { t: number; count: number; snr: number | null }[] {
    return (this.db.prepare(`
      SELECT (time / CAST(? AS INTEGER)) * CAST(? AS INTEGER) AS t, COUNT(*) AS c, AVG(CASE WHEN hops = 0 AND snr IS NOT NULL THEN snr END) AS snr
      FROM packets WHERE from_num = ? AND time >= ? GROUP BY t ORDER BY t`).all(bucketMs, bucketMs, numId >>> 0, since) as any[])
      .map((r) => ({ t: Number(r.t), count: Number(r.c), snr: r.snr == null ? null : Math.round(Number(r.snr) * 100) / 100 }));
  }

  // ---- messages ----
  /** Saves a message. @returns its row id (the message's `mid`) */
  addMessage(m: MessageRow): number {
    const r = this.db.prepare("INSERT INTO messages(time, from_num, to_num, channel, text, from_name, pkt_id, reply_to, reaction, path, react_short, react_long) VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
      .run(m.time, m.from >>> 0, m.to >>> 0, m.channel ?? 0, m.text, m.fromName ?? null,
        m.pktId == null ? null : m.pktId >>> 0, m.replyTo ?? null, m.reaction ? 1 : null, m.path ? JSON.stringify(m.path) : null,
        m.react?.short ?? null, m.react?.long ?? null);
    return Number(r.lastInsertRowid);
  }
  /** Replaces a saved message's route (our own channel message, as copies of it are heard). */
  setMessagePath(mid: number, path: MessagePath) {
    this.db.prepare("UPDATE messages SET path = ? WHERE id = ?").run(JSON.stringify(path), mid);
  }
  /** Sets a saved message's reaction hashes (our own, once the radio has taken it: they cover the time it went). */
  setMessageReact(mid: number, react: ReactionHashes) {
    this.db.prepare("UPDATE messages SET react_short = ?, react_long = ? WHERE id = ?").run(react.short, react.long, mid);
  }
  /** The newest message since `since` in a conversation that a reaction's hash names (not a reaction itself). */
  messageByReact(kind: keyof ReactionHashes, hash: string, where: { channel: number } | { peer: number; me: number }, since: number): MessageRow | undefined {
    const [inConv, ...args] = "peer" in where
      ? ["((m.from_num = ? AND m.to_num = ?) OR (m.from_num = ? AND m.to_num = ?))", where.peer >>> 0, where.me >>> 0, where.me >>> 0, where.peer >>> 0]
      : ["m.to_num = 4294967295 AND m.channel = ?", where.channel];
    const r = this.db.prepare(`${WITH_QUOTE} WHERE m.react_${kind === "short" ? "short" : "long"} = ? AND ${inConv} AND m.time >= ? AND m.reaction IS NULL ORDER BY m.time DESC, m.id DESC LIMIT 1`)
      .get(hash, ...(args as any[]), since);
    return r ? messageFromRow(r) : undefined;
  }
  /** Newest `limit` messages, returned oldest first. */
  recentMessages(limit = 100): MessageRow[] {
    return (this.db.prepare(`${WITH_QUOTE} ORDER BY m.time DESC, m.id DESC LIMIT ?`).all(limit) as any[]).reverse()
      .map(messageFromRow);
  }
  /** The newest `each` messages of every conversation (each channel, and direct messages together), oldest first. */
  recentByConversation(each: number): MessageRow[] {
    return (this.db.prepare(`${WITH_QUOTE} WHERE m.id IN (SELECT id FROM (
        SELECT id, ROW_NUMBER() OVER (PARTITION BY CASE WHEN to_num = 4294967295 THEN channel ELSE -1 END ORDER BY time DESC, id DESC) AS n
        FROM messages) WHERE n <= ?)
      ORDER BY m.time, m.id`).all(each) as any[]).map(messageFromRow);
  }
  /** Up to `limit` messages of one conversation (a channel, or "direct") from just before the one given, oldest first. */
  messagesBefore(conv: number | "direct", before: { time: number; id: number }, limit: number): MessageRow[] {
    const [where, args]: [string, number[]] = conv === "direct" ? ["m.to_num <> 4294967295", []] : ["m.to_num = 4294967295 AND m.channel = ?", [conv]];
    return (this.db.prepare(`${WITH_QUOTE} WHERE ${where} AND (m.time < ? OR (m.time = ? AND m.id < ?)) ORDER BY m.time DESC, m.id DESC LIMIT ?`)
      .all(...args, before.time, before.time, before.id, limit) as any[]).reverse().map(messageFromRow);
  }
  message(mid: number): MessageRow | undefined {
    const r = this.db.prepare(`${WITH_QUOTE} WHERE m.id = ?`).get(mid);
    return r ? messageFromRow(r) : undefined;
  }
  /** The newest message with this radio packet id (what a Meshtastic reply refers to). */
  messageByPktId(pktId: number): MessageRow | undefined {
    const r = this.db.prepare(`${WITH_QUOTE} WHERE m.pkt_id = ? ORDER BY m.id DESC LIMIT 1`).get(pktId >>> 0);
    return r ? messageFromRow(r) : undefined;
  }
  /**
   * The newest message since `since` in a conversation (a channel, or the direct messages with `peer`) sent by a node
   * (`from`) or by a sender known by name only (`fromName`): what a MeshCore "@[Name]" reply answers.
   */
  lastMessageBy(who: { from?: number; fromName?: string }, where: { channel: number } | { peer: number; me: number }, since: number): MessageRow | undefined {
    const by = who.from != null ? ["m.from_num = ?", who.from >>> 0] : ["m.from_name = ?", who.fromName ?? ""];
    const [inConv, ...args] = "peer" in where
      ? ["((m.from_num = ? AND m.to_num = ?) OR (m.from_num = ? AND m.to_num = ?))", where.peer >>> 0, where.me >>> 0, where.me >>> 0, where.peer >>> 0]
      : ["m.to_num = 4294967295 AND m.channel = ?", where.channel];
    const r = this.db.prepare(`${WITH_QUOTE} WHERE ${by[0]} AND ${inConv} AND m.time >= ? AND m.reaction IS NULL ORDER BY m.time DESC, m.id DESC LIMIT 1`)
      .get(by[1], ...(args as any[]), since);
    return r ? messageFromRow(r) : undefined;
  }

  /** Every saved message, oldest first (for export). */
  allMessages(): MessageRow[] {
    return (this.db.prepare(`${WITH_QUOTE} ORDER BY m.time, m.id`).all() as any[])
      .map(messageFromRow);
  }
  /** Every saved packet (the last RETENTION_DAYS), oldest first (for export). */
  allPackets(): PacketRow[] {
    return (this.db.prepare("SELECT * FROM packets ORDER BY time, id").all() as any[]).map(packetFromRow);
  }

  /**
   * Messages whose text contains `query`, or that were sent by a node whose name contains it (case-insensitive for
   * plain letters), newest first. The query is matched literally: % and _ are not wildcards.
   */
  searchMessages(query: string, limit = 100): MessageRow[] {
    const like = "%" + query.replace(/[\\%_]/g, "\\$&") + "%";
    return (this.db.prepare(`
      ${WITH_QUOTE}
      WHERE m.text LIKE ?1 ESCAPE '\\'
         OR m.from_num IN (SELECT num FROM nodes WHERE name LIKE ?1 ESCAPE '\\' OR short LIKE ?1 ESCAPE '\\')
         OR m.from_name LIKE ?1 ESCAPE '\\'
      ORDER BY m.time DESC, m.id DESC LIMIT ?2`).all(like, limit) as any[])
      .map(messageFromRow);
  }

  // ---- node keys (MeshCore) ----
  setNodeKey(num: number, pubkey: string) {
    this.db.prepare("INSERT INTO node_keys(num, pubkey) VALUES(?, ?) ON CONFLICT(num) DO UPDATE SET pubkey = excluded.pubkey").run(num >>> 0, pubkey);
  }
  nodeKeys(): Map<number, string> {
    return new Map((this.db.prepare("SELECT num, pubkey FROM node_keys").all() as any[]).map((r) => [u32(r.num), String(r.pubkey)]));
  }

  // ---- telemetry ----
  addTelemetry(t: TelemetryRow) {
    this.db.prepare("INSERT INTO telemetry(time, num, battery, voltage, channel_util, air_util_tx, uptime) VALUES(?, ?, ?, ?, ?, ?, ?)")
      .run(t.time, t.num >>> 0, t.battery ?? null, t.voltage ?? null, t.channelUtil ?? null, t.airUtilTx ?? null, t.uptime ?? null);
  }
  telemetryFor(numId: number, since = 0): TelemetryRow[] {
    return (this.db.prepare("SELECT * FROM telemetry WHERE num = ? AND time >= ? ORDER BY time").all(numId >>> 0, since) as any[])
      .map((r) => ({ time: Number(r.time), num: u32(r.num), battery: num(r.battery), voltage: num(r.voltage),
        channelUtil: num(r.channel_util), airUtilTx: num(r.air_util_tx), uptime: num(r.uptime) }));
  }

  // ---- environment (sensor) telemetry ----
  addEnvironment(e: EnvironmentRow) {
    this.db.prepare("INSERT INTO environment(time, num, temperature, humidity, pressure, gas_resistance) VALUES(?, ?, ?, ?, ?, ?)")
      .run(e.time, e.num >>> 0, e.temperature ?? null, e.humidity ?? null, e.pressure ?? null, e.gasResistance ?? null);
  }
  environmentFor(numId: number, since = 0): EnvironmentRow[] {
    return (this.db.prepare("SELECT * FROM environment WHERE num = ? AND time >= ? ORDER BY time").all(numId >>> 0, since) as any[])
      .map((r) => ({ time: Number(r.time), num: u32(r.num), temperature: num(r.temperature), humidity: num(r.humidity),
        pressure: num(r.pressure), gasResistance: num(r.gas_resistance) }));
  }
  /** Each node's latest sensor reading in the kept history (for the readings table). */
  latestEnvironment(): EnvironmentRow[] {
    return (this.db.prepare(`SELECT e.* FROM environment e JOIN (SELECT num, MAX(time) AS t FROM environment GROUP BY num) m
      ON e.num = m.num AND e.time = m.t GROUP BY e.num`).all() as any[])
      .map((r) => ({ time: Number(r.time), num: u32(r.num), temperature: num(r.temperature), humidity: num(r.humidity),
        pressure: num(r.pressure), gasResistance: num(r.gas_resistance) }));
  }

  /**
   * Saved messages that carry media or a place (voice clips, photos, videos, GIFs, map markers, waypoints), newest
   * first: every message starting the way those do (the caller checks each with codedMessage).
   */
  mediaMessages(limit: number): MessageRow[] {
    return (this.db.prepare(`${WITH_QUOTE}
      WHERE m.reaction IS NULL AND (m.text GLOB 'V[EMIV][1-3]:*' OR m.text GLOB 'im[34]:*' OR m.text GLOB 'g:*' OR m.text GLOB 'm:*' OR m.text GLOB '#WAY:*')
      ORDER BY m.time DESC, m.id DESC LIMIT ?`).all(limit) as any[]).map(messageFromRow);
  }
  /** The newest message announcing the photo, video or Codec2 voice clip with this session id (8 hex digits). */
  mediaAnnouncement(sid: string): MessageRow | undefined {
    const b36 = parseInt(sid, 16).toString(36);
    const r = this.db.prepare(`${WITH_QUOTE} WHERE m.text GLOB 'VI1:' || ?1 || ':*' OR m.text GLOB 'VV1:' || ?1 || ':*' OR m.text GLOB 'VE3:' || ?1 || ':*' ORDER BY m.id DESC LIMIT 1`).get(b36);
    return r ? messageFromRow(r) : undefined;
  }
  /** Keeps one piece of a clip. @returns false when it was already here. */
  addMediaPiece(sid: string, idx: number, data: Uint8Array, time: number): boolean {
    return Number(this.db.prepare("INSERT OR IGNORE INTO media_pieces(sid, idx, data, time) VALUES(?, ?, ?, ?)").run(sid, idx, data, time).changes) > 0;
  }
  mediaPieces(sid: string): Map<number, Uint8Array> {
    return new Map((this.db.prepare("SELECT idx, data FROM media_pieces WHERE sid = ?").all(sid) as any[]).map((r) => [Number(r.idx), new Uint8Array(r.data)]));
  }
  /** How many pieces are here for each of these clips. */
  mediaPieceCounts(): Map<string, number> {
    return new Map((this.db.prepare("SELECT sid, COUNT(*) AS n FROM media_pieces GROUP BY sid").all() as any[]).map((r) => [String(r.sid), Number(r.n)]));
  }

  /** The channels with saved messages (by slot). */
  messageChannels(): Set<number> {
    return new Set((this.db.prepare("SELECT DISTINCT channel FROM messages WHERE to_num = 4294967295").all() as any[]).map((r) => Number(r.channel)));
  }

  // ---- links (hops our radio actually heard; stored with a < b) ----
  noteLink(x: number, y: number, time: number, snr: number | null = null, radio2 = false) {
    if (x === y) return;
    const [a, b] = (x >>> 0) < (y >>> 0) ? [x >>> 0, y >>> 0] : [y >>> 0, x >>> 0];
    this.db.prepare(`
      INSERT INTO links(a, b, count, last, snr, heard1, heard2) VALUES(?, ?, 1, ?, ?, ?, ?)
      ON CONFLICT(a, b) DO UPDATE SET count = count + 1, last = MAX(last, excluded.last), snr = COALESCE(excluded.snr, snr),
        heard1 = COALESCE(heard1, 0) + excluded.heard1, heard2 = COALESCE(heard2, 0) + excluded.heard2`)
      .run(a, b, time, snr, radio2 ? 0 : 1, radio2 ? 1 : 0);
  }
  recentLinks(since: number): LinkRow[] {
    return (this.db.prepare("SELECT * FROM links WHERE last >= ? ORDER BY last").all(since) as any[])
      .map((r) => ({ a: u32(r.a), b: u32(r.b), count: Number(r.count), last: Number(r.last), snr: num(r.snr),
        ...(r.heard1 ? { heard1: Number(r.heard1) } : {}), ...(r.heard2 ? { heard2: Number(r.heard2) } : {}) }));
  }

  // ---- pings ----
  addPing(p: PingRow) {
    const j = (v: unknown) => (v == null ? null : JSON.stringify(v));
    this.db.prepare("INSERT INTO pings(time, num, ok, rtt, error, route, route_back, snr_towards, snr_back) VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?)")
      .run(p.time, p.num >>> 0, p.ok ? 1 : 0, p.rtt ?? null, p.error ?? null, j(p.route), j(p.routeBack), j(p.snrTowards), j(p.snrBack));
  }
  /** The latest ping result for every node. */
  latestPings(): PingRow[] {
    const rows = this.db.prepare(`
      SELECT p.* FROM pings p JOIN (SELECT num, MAX(id) id FROM pings GROUP BY num) l ON l.id = p.id ORDER BY p.time`).all() as any[];
    const parse = (s: string | null) => (s == null ? undefined : JSON.parse(s));
    return rows.map((r) => ({ time: Number(r.time), num: u32(r.num), ok: !!r.ok, rtt: num(r.rtt), error: r.error,
      route: parse(r.route), routeBack: parse(r.route_back), snrTowards: parse(r.snr_towards), snrBack: parse(r.snr_back) }));
  }

  // ---- neighbor reports ----
  saveNeighborReport(r: NeighborReportRow) {
    this.tx(() => {
      this.db.prepare(`INSERT INTO neighbor_reports(reporter, time, interval) VALUES(?, ?, ?)
        ON CONFLICT(reporter) DO UPDATE SET time = excluded.time, interval = excluded.interval`).run(r.reporter >>> 0, r.time, r.interval);
      this.db.prepare("DELETE FROM neighbors WHERE reporter = ?").run(r.reporter >>> 0);
      const ins = this.db.prepare("INSERT OR REPLACE INTO neighbors(reporter, num, snr) VALUES(?, ?, ?)");
      for (const n of r.neighbors) ins.run(r.reporter >>> 0, n.num >>> 0, n.snr);
    });
  }
  /** Latest report of every node that reported since `since`, oldest first. */
  neighborReports(since = 0): NeighborReportRow[] {
    const reports = this.db.prepare("SELECT * FROM neighbor_reports WHERE time >= ? ORDER BY time").all(since) as any[];
    const nb = this.db.prepare("SELECT num, snr FROM neighbors WHERE reporter = ? ORDER BY num");
    return reports.map((r) => ({ reporter: u32(r.reporter), time: Number(r.time), interval: num(r.interval),
      neighbors: (nb.all(r.reporter) as any[]).map((n) => ({ num: u32(n.num), snr: num(n.snr) })) }));
  }

  // ---- favorite alerts ----
  /** Saved settings per node; nodes without a row use DEFAULT_ALERT_SETTINGS. */
  alertSettings(): Map<number, AlertSettings> {
    return new Map((this.db.prepare("SELECT * FROM alert_settings").all() as any[]).map((r) => [u32(r.num), {
      quiet: !!r.quiet, quietMin: Number(r.quiet_min), back: !!r.back, battery: !!r.battery, batteryPct: Number(r.battery_pct), message: !!r.message,
    }]));
  }
  saveAlertSettings(numId: number, a: AlertSettings) {
    this.db.prepare(`INSERT INTO alert_settings(num, quiet, quiet_min, back, battery, battery_pct, message) VALUES(?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(num) DO UPDATE SET quiet = excluded.quiet, quiet_min = excluded.quiet_min, back = excluded.back,
        battery = excluded.battery, battery_pct = excluded.battery_pct, message = excluded.message`)
      .run(numId >>> 0, a.quiet ? 1 : 0, a.quietMin, a.back ? 1 : 0, a.battery ? 1 : 0, a.batteryPct, a.message ? 1 : 0);
  }
  addAlert(a: AlertRow): number {
    return Number(this.db.prepare("INSERT INTO alerts(time, num, kind, text, seen) VALUES(?, ?, ?, ?, ?)")
      .run(a.time, a.num >>> 0, a.kind, a.text, a.seen ? 1 : 0).lastInsertRowid);
  }
  /** Alerts not yet marked seen, oldest first (the newest `limit`). */
  unseenAlerts(limit = 50): AlertRow[] {
    return (this.db.prepare("SELECT * FROM alerts WHERE seen = 0 ORDER BY id DESC LIMIT ?").all(limit) as any[]).reverse().map(alertFromRow);
  }
  markAlertsSeen(upToId: number) { this.db.prepare("UPDATE alerts SET seen = 1 WHERE id <= ? AND seen = 0").run(upToId); }
  /** The most recent alert of any of `kinds` per node, to restore "already alerted" state after a restart. */
  lastAlerts(kinds: AlertKind[]): AlertRow[] {
    const q = kinds.map(() => "?").join(",");
    return (this.db.prepare(`SELECT a.* FROM alerts a JOIN (SELECT num, MAX(id) id FROM alerts WHERE kind IN (${q}) GROUP BY num) l ON l.id = a.id`)
      .all(...kinds) as any[]).map(alertFromRow);
  }

  // ---- clearing nodes ----
  /**
   * Delete nodes and everything saved about them: their row, telemetry, sensor readings, pings, heard links,
   * neighbor reports (theirs, and mentions in others'), alert settings and alerts, packets they sent,
   * and messages they sent or that were sent to them directly. Returns rows deleted per table.
   */
  deleteNodes(nums: number[]): Record<string, number> {
    const out: Record<string, number> = {};
    const del = (table: string, where: string, n: number, times = 1) => {
      out[table] = (out[table] ?? 0) + Number(this.db.prepare(`DELETE FROM ${table} WHERE ${where}`).run(...Array(times).fill(n)).changes);
    };
    this.tx(() => {
      for (const raw of nums) {
        const n = raw >>> 0;
        del("nodes", "num = ?", n);
        del("telemetry", "num = ?", n);
        del("environment", "num = ?", n);
        del("pings", "num = ?", n);
        del("links", "a = ? OR b = ?", n, 2);
        del("neighbors", "reporter = ? OR num = ?", n, 2);
        del("neighbor_reports", "reporter = ?", n);
        del("alert_settings", "num = ?", n);
        del("alerts", "num = ?", n);
        del("packets", "from_num = ?", n);
        del("messages", "from_num = ? OR to_num = ?", n, 2);
        del("node_keys", "num = ?", n);
      }
    });
    return out;
  }

  // ---- retention ----
  /** Delete packets (and telemetry) older than the retention window. Returns rows deleted. */
  prune(now = Date.now()): number {
    const cutoff = now - this.retentionDays * 86_400_000;
    let deleted = 0;
    this.tx(() => {
      deleted += Number(this.db.prepare("DELETE FROM packets WHERE time < ?").run(cutoff).changes);
      deleted += Number(this.db.prepare("DELETE FROM telemetry WHERE time < ?").run(cutoff).changes);
      deleted += Number(this.db.prepare("DELETE FROM environment WHERE time < ?").run(cutoff).changes);
    });
    return deleted;
  }
  startPruning(everyMs = 3_600_000) {
    this.prune();
    this.pruneTimer = setInterval(() => this.prune(), everyMs);
    this.pruneTimer.unref();
  }

  /**
   * A consistent copy of the whole database in one file (SQLite's VACUUM INTO), safe while the radio is writing.
   * The target must not exist yet.
   */
  backupTo(path: string) {
    this.db.prepare("VACUUM INTO ?").run(path);
  }

  stats() {
    const c = (t: string) => Number((this.db.prepare(`SELECT COUNT(*) c FROM ${t}`).get() as any).c);
    return { nodes: c("nodes"), packets: c("packets"), messages: c("messages"), telemetry: c("telemetry"), environment: c("environment"), links: c("links"),
      pings: c("pings"), neighborReports: c("neighbor_reports"), alerts: c("alerts"), retentionDays: this.retentionDays };
  }

  private tx(fn: () => void) {
    this.db.exec("BEGIN");
    try { fn(); this.db.exec("COMMIT"); } catch (e) { this.db.exec("ROLLBACK"); throw e; }
  }
}

function alertFromRow(r: any): AlertRow {
  return { id: Number(r.id), time: Number(r.time), num: u32(r.num), kind: r.kind, text: r.text, seen: !!r.seen };
}

function packetFromRow(r: any): PacketRow {
  return { id: Number(r.id), time: Number(r.time), from: u32(r.from_num), to: u32(r.to_num), relay: num(r.relay), hops: num(r.hops),
    port: r.port, snr: num(r.snr), rssi: num(r.rssi), mqtt: !!r.mqtt,
    ...(r.from_name != null ? { fromName: r.from_name } : {}), ...(r.pid != null ? { pid: r.pid, heard: Number(r.heard ?? 1) } : {}),
    ...(r.hops_min != null && r.hops_max != null && (r.hops_min !== r.hops || r.hops_max !== r.hops) ? { hopsMin: Number(r.hops_min), hopsMax: Number(r.hops_max) } : {}),
    ...routeFromRow(r.route), ...(typeof r.region === "string" ? { region: r.region } : {}),
    ...(r.radio2 ? { radio2: true } : {}), ...(r.from_key ? { fromKey: r.from_key } : {}), ...(r.to_key ? { toKey: r.to_key } : {}),
    ...(r.media === "piece" || r.media === "ask" ? { media: r.media } : {}) };
}
/** A node's saved team details, or nothing when there are none or they can't be read. */
function teamFromRow(v: unknown): TeamInfo | undefined {
  if (typeof v !== "string") return undefined;
  try {
    const t = JSON.parse(v);
    return t && typeof t === "object" && typeof t.callsign === "string" && typeof t.color === "string" && typeof t.at === "number" ? t : undefined;
  } catch { return undefined; }
}
/** A saved packet route, or nothing when there is none or it can't be read. */
function routeFromRow(v: unknown): { route?: number[] } {
  if (typeof v !== "string") return {};
  try {
    const a = JSON.parse(v);
    return Array.isArray(a) && a.length && a.every((n) => Number.isInteger(n) && n >= 0) ? { route: a.map((n) => n >>> 0) } : {};
  } catch { return {}; }
}
