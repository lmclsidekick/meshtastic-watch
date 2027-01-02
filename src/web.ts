// Web page + WebSocket. Starts immediately, independent of the radio connection.
import express from "express";
import { createServer } from "node:http";
import { WebSocketServer, WebSocket } from "ws";
import type { MeshState } from "./state.js";
import { routingError } from "./state.js";
import { MEDIA_PHOTO_MAX_BYTES, MEDIA_VOICE_MAX_BYTES } from "./media.js";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { rm } from "node:fs/promises";
import { nodesCsv, nodesGpx, messagesCsv, packetsCsv, namesFrom, exportName } from "./export.js";
import { MAX_CHANNEL } from "./drivers/types.js";
import type { LinkStatus } from "./device.js";
import type { MeshDb } from "./db.js";
import { meshHealth, HEALTH } from "./health.js";
import { codedMessage } from "./msg-label.js";
import { joinPieces, mediaAnnouncement, usableClip } from "./media.js";
import { connKey, validConnection, type Connection } from "./connections.js";
import type { RecentRadio } from "./app-config.js";
import { createAccess, fromThisPc } from "./access.js";
import { GIPHY_KEY, type Gifs } from "./gifs.js";

/** Switching radios from the page. */
export interface RadioControl {
  info: () => unknown;
  recent: () => RecentRadio[];
  /** Take a radio off the recent list (deleteHistory: and its saved history, when no other entry uses it). */
  forget?: (c: Connection, deleteHistory: boolean) => Promise<{ deleted: string | null }>;
  connect: (c: Connection) => Promise<void>;
  disconnect: () => Promise<void>;
  listSerial: () => Promise<{ path: string; manufacturer?: string; vendorId?: string; likely?: boolean }[]>;
  scanBle: (ms: number, kind?: "meshtastic" | "meshcore") => Promise<{ name: string; id: string; rssi: number }[]>;
}

export interface Web {
  /** Bound port (useful with port 0 in tests). */
  port: () => number;
  broadcast: (msg: unknown) => void;
  listen: () => Promise<void>;
  close: () => Promise<void>;
}

export const API_LIMITS = {
  maxPackets: 20_000, maxRangeMs: 31 * 86_400_000, minBucketMs: 60_000, maxBuckets: 2_000,
  defaultMessages: 100, maxMessages: 500, maxSearchChars: 100, defaultSearchResults: 100, maxSearchResults: 500,
};
const HOUR = 3_600_000;

/** Parse an integer query value; undefined when missing, NaN when present but invalid. */
const qint = (v: unknown) => (v === undefined || v === "" ? undefined : /^-?\d+$/.test(String(v)) ? Number(v) : NaN);

export function createWeb(opts: {
  port: number; state: () => MeshState; link: () => LinkStatus; history?: () => unknown; db?: () => MeshDb | undefined;
  now?: () => number; radios?: RadioControl;
  /** Address to listen on; default 127.0.0.1 (this computer only). */
  bind?: string;
  /** When set, the page, API and WebSocket need it (see access.ts). */
  accessToken?: string;
  /** This computer only while listening on every address (a container): see access.ts. */
  thisPcOnly?: boolean;
  /** Whether a connection comes from the PC running this (can change the radio's settings); for tests. */
  thisPc?: (remoteAddress: string | undefined) => boolean;
  /** GIF search (gifs.ts); setKey saves a GIPHY API key set on the page (none: it comes from GIPHY_API_KEY). */
  gifs?: Gifs; setGifKey?: (key: string | undefined) => void;
}): Web {
  const now = opts.now ?? (() => Date.now());
  const bind = opts.bind ?? "127.0.0.1";
  const access = createAccess({ bind, token: opts.accessToken, thisPcOnly: opts.thisPcOnly, now });
  const app = express();
  app.disable("x-powered-by");
  access.install(app); // before the page and the API
  app.use(express.static("public"));
  app.get("/api/status", (_req, res) => res.json({ link: opts.link(), nodes: opts.state().nodes.size, history: opts.history?.() }));

  // ---- radios: recent list, USB ports, Bluetooth scan ----
  const needRadios = (res: express.Response) => { if (!opts.radios) res.status(503).json({ error: "Switching radios is not available" }); return opts.radios; };
  app.get("/api/radios", (_req, res) => {
    const r = needRadios(res); if (!r) return;
    res.json({ current: r.info(), recent: r.recent() });
  });
  app.get("/api/radios/serial", async (_req, res) => {
    const r = needRadios(res); if (!r) return;
    try { res.json({ ports: await r.listSerial() }); } catch (e) { res.status(500).json({ error: "Could not list USB ports: " + (e as Error).message }); }
  });
  let scanning: Promise<unknown> | undefined;
  app.get("/api/radios/ble", async (req, res) => {
    const r = needRadios(res); if (!r) return;
    const seconds = qint(req.query.seconds) ?? 6;
    if (Number.isNaN(seconds) || seconds < 1 || seconds > 30) return bad(res, "seconds must be 1 to 30");
    if (scanning) return res.status(409).json({ error: "A Bluetooth scan is already running" });
    const kind = req.query.kind === "meshcore" ? "meshcore" : undefined;
    try { scanning = r.scanBle(seconds * 1000, kind); res.json({ radios: await scanning }); }
    catch (e) { res.status(500).json({ error: "Bluetooth scan failed: " + (e as Error).message }); }
    finally { scanning = undefined; }
  });

  // ---- history API (timeline + node charts) ----
  const needDb = (res: express.Response) => { const db = opts.db?.(); if (!db) res.status(503).json({ error: "History is not available" }); return db; };
  const bad = (res: express.Response, error: string) => res.status(400).json({ error });
  /** from/to (ms epoch) with defaults: the last 24 h. */
  function range(q: any, res: express.Response): { from: number; to: number } | undefined {
    const to = qint(q.to) ?? now(), from = qint(q.from) ?? to - 24 * HOUR;
    if (Number.isNaN(from) || Number.isNaN(to)) { bad(res, "from and to must be times in milliseconds"); return; }
    if (from > to) { bad(res, "from must be before to"); return; }
    if (to - from > API_LIMITS.maxRangeMs) { bad(res, "range is limited to 31 days"); return; }
    return { from, to };
  }

  /** GET /api/packets?from=&to=&limit= : packets in a time range, oldest first. */
  app.get("/api/packets", (req, res) => {
    const db = needDb(res); if (!db) return;
    const r = range(req.query, res); if (!r) return;
    const limit = qint(req.query.limit) ?? API_LIMITS.maxPackets;
    if (Number.isNaN(limit) || limit < 1) return bad(res, "limit must be a positive number");
    const capped = Math.min(limit, API_LIMITS.maxPackets);
    const packets = db.packetsBetween(r.from, r.to, capped + 1);
    res.json({ ...r, truncated: packets.length > capped, packets: packets.slice(0, capped) });
  });

  /** GET /api/histogram?from=&to=&bucket= : packet counts per bucket (default 15 min). */
  app.get("/api/histogram", (req, res) => {
    const db = needDb(res); if (!db) return;
    const r = range(req.query, res); if (!r) return;
    const bucket = qint(req.query.bucket) ?? 15 * 60_000;
    if (Number.isNaN(bucket) || bucket < API_LIMITS.minBucketMs) return bad(res, "bucket must be at least 60000 ms");
    if ((r.to - r.from) / bucket > API_LIMITS.maxBuckets) return bad(res, "too many buckets; use a larger bucket");
    res.json({ ...r, bucket, buckets: db.packetHistogram(r.from, r.to, bucket) });
  });

  /**
   * GET /api/messages?channel=&before=&id=&limit= (or direct=1 instead of channel): one conversation's saved messages from
   * just before the message with that time and id, oldest first. `more`: there are older ones still.
   */
  app.get("/api/messages", (req, res) => {
    const db = needDb(res); if (!db) return;
    const direct = req.query.direct === "1", channel = qint(req.query.channel);
    if (direct === (channel !== undefined)) return bad(res, "give either channel or direct=1");
    if (channel !== undefined && !(channel >= 0 && channel <= MAX_CHANNEL)) return bad(res, `channel must be 0 to ${MAX_CHANNEL}`);
    const before = qint(req.query.before), id = qint(req.query.id) ?? 0;
    if (before === undefined || Number.isNaN(before) || Number.isNaN(id)) return bad(res, "before must be a time in milliseconds, and id a message id");
    const limit = qint(req.query.limit) ?? API_LIMITS.defaultMessages;
    if (Number.isNaN(limit) || limit < 1) return bad(res, "limit must be a positive number");
    const capped = Math.min(limit, API_LIMITS.maxMessages);
    const found = db.messagesBefore(direct ? "direct" : channel!, { time: before, id }, capped + 1);
    res.json({ more: found.length > capped, messages: found.slice(-capped) });
  });

  /** GET /api/messages/search?q=&limit= : saved messages containing the text (or sent by a node with that name), newest first. */
  app.get("/api/messages/search", (req, res) => {
    const db = needDb(res); if (!db) return;
    const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
    if (!q || q.length > API_LIMITS.maxSearchChars) return bad(res, `q must be 1 to ${API_LIMITS.maxSearchChars} characters`);
    const limit = qint(req.query.limit) ?? API_LIMITS.defaultSearchResults;
    if (Number.isNaN(limit) || limit < 1) return bad(res, "limit must be a positive number");
    const capped = Math.min(limit, API_LIMITS.maxSearchResults);
    const found = db.searchMessages(q, capped + 1);
    res.json({ q, truncated: found.length > capped, messages: found.slice(0, capped) });
  });

  /**
   * GET /api/media?limit= : saved messages with media or a place (voice clips, photos, videos, GIFs, map markers,
   * waypoints), newest first. Photos, videos and voice clips say how many of their pieces Watch has heard.
   */
  app.get("/api/media", (req, res) => {
    const db = needDb(res); if (!db) return;
    const limit = qint(req.query.limit) ?? 200;
    if (Number.isNaN(limit) || limit < 1) return bad(res, "limit must be a positive number");
    const capped = Math.min(limit, API_LIMITS.maxSearchResults), counts = db.mediaPieceCounts();
    const found = db.mediaMessages(capped * 2 + 1).flatMap((m) => {
      const c = codedMessage(m.text);
      if (!c || c.kind === "beacon") return [];
      const clip = mediaAnnouncement(m.text);
      return [{ ...m, kind: c.kind, label: c.label, ...("lat" in c ? { lat: c.lat, lon: c.lon } : {}),
        ...(usableClip(clip) ? { clip: { sid: clip.sid, pieces: clip.pieces, have: Math.min(counts.get(clip.sid) ?? 0, clip.pieces) } } : {}) }];
    });
    res.json({ truncated: found.length > capped, messages: found.slice(0, capped) });
  });
  /**
   * GET /api/media/:sid : how much of a photo, video or voice clip Watch has heard, and its leading pieces joined
   * (base64). A voice clip also has `parts`, every piece by itself (null for one not heard), so the page can play it
   * with gaps, and its codec `mode`.
   */
  app.get("/api/media/:sid", (req, res) => {
    const db = needDb(res); if (!db) return;
    const sid = String(req.params.sid);
    if (!/^[0-9a-f]{8}$/.test(sid)) return bad(res, "sid must be 8 hex digits");
    const m = db.mediaAnnouncement(sid), clip = m ? mediaAnnouncement(m.text) : null;
    if (!clip) return void res.status(404).json({ error: "No message announced that clip" });
    const held = db.mediaPieces(sid), j = joinPieces(held, clip.pieces);
    const voice = clip.kind === "voice" ? { mode: clip.mode, parts: Array.from({ length: clip.pieces }, (_, i) => held.has(i) ? Buffer.from(held.get(i)!).toString("base64") : null) } : {};
    res.json({ sid, kind: clip.kind, pieces: clip.pieces, have: j.have, complete: j.complete, data: Buffer.from(j.prefix).toString("base64"), ...voice });
  });

  /** GET /api/nodes/:num/history?hours= : telemetry, sensor readings and per-hour activity for one node (default 24 h). */
  app.get("/api/nodes/:num/history", (req, res) => {
    const db = needDb(res); if (!db) return;
    const num = qint(req.params.num), hours = qint(req.query.hours) ?? 24;
    if (num === undefined || Number.isNaN(num) || num < 0 || num > 0xffffffff) return bad(res, "node number must be 0 to 4294967295");
    if (Number.isNaN(hours) || hours < 1 || hours > 31 * 24) return bad(res, "hours must be 1 to 744");
    const since = now() - hours * HOUR;
    res.json({ num, hours, since, telemetry: db.telemetryFor(num, since), environment: db.environmentFor(num, since),
      activity: db.nodeActivity(num, since, HOUR) });
  });
  /** GET /api/readings : each node's latest sensor reading (the readings table; the rest comes with the nodes). */
  // GIPHY search for the GIF panel: { configured, results, next? }
  app.get("/api/gifs", async (req, res) => {
    const g = opts.gifs;
    if (!g?.configured) return res.json({ configured: false, results: [] });
    const offset = qint(req.query.offset);
    if (Number.isNaN(offset)) return res.status(400).json({ error: "offset must be a whole number" });
    try { res.json({ configured: true, ...(await g.search(typeof req.query.q === "string" ? req.query.q : "", offset ?? 0)) }); }
    catch (e) { res.status(502).json({ error: (e as Error).message }); }
  });
  app.get("/api/readings", (_req, res) => {
    const db = needDb(res); if (!db) return;
    res.json({ environment: db.latestEnvironment() });
  });
  /** GET /api/health : the mesh health report (low batteries, quiet repeaters, weak or one-way links...). */
  app.get("/api/health", (_req, res) => {
    const s = opts.state(), db = opts.db?.(), t = now();
    res.json(meshHealth({ nodes: s.nodes.values(), myNode: s.myNode, now: t, meshcore: s.driver.kind === "meshcore", neighbors: s.neighbors, staleDays: s.staleDays,
      links: db?.recentLinks(t - HEALTH.linkWindowMs), pings: db?.latestPings() }));
  });
  // ---- downloads: nodes (CSV, GPX), messages and packets (CSV), and a backup of the whole history ----
  const download = (res: express.Response, type: string, name: string, body: string) => {
    res.setHeader("Content-Type", type);
    res.setHeader("Content-Disposition", `attachment; filename="${name}"`);
    res.setHeader("Cache-Control", "no-store");
    res.send(body);
  };
  const fileName = (what: string, ext: string) => exportName(what, ext, opts.state().myNode, now());
  app.get("/api/export/nodes.csv", (_req, res) => download(res, "text/csv; charset=utf-8", fileName("nodes", "csv"), nodesCsv(opts.state().nodes.values())));
  app.get("/api/export/nodes.gpx", (_req, res) => download(res, "application/gpx+xml; charset=utf-8", fileName("nodes", "gpx"), nodesGpx(opts.state().nodes.values())));
  app.get("/api/export/messages.csv", (_req, res) => {
    const db = needDb(res); if (!db) return;
    download(res, "text/csv; charset=utf-8", fileName("messages", "csv"), messagesCsv(db.allMessages(), namesFrom(opts.state().nodes)));
  });
  app.get("/api/export/packets.csv", (_req, res) => {
    const db = needDb(res); if (!db) return;
    download(res, "text/csv; charset=utf-8", fileName("packets", "csv"), packetsCsv(db.allPackets(), namesFrom(opts.state().nodes)));
  });
  let backupCount = 0;
  app.get("/api/export/history.db", (_req, res) => {
    const db = needDb(res); if (!db) return;
    const tmp = join(tmpdir(), `meshtastic-watch-backup-${process.pid}-${++backupCount}-${Date.now()}.db`);
    try { db.backupTo(tmp); } catch (e) {
      void rm(tmp, { force: true });
      return res.status(500).json({ error: "Could not make the backup: " + (e as Error).message });
    }
    res.setHeader("Cache-Control", "no-store");
    res.download(tmp, fileName("history", "db"), () => void rm(tmp, { force: true }));
  });

  const server = createServer(app);
  const wss = new WebSocketServer({
    server,
    verifyClient: (info, done) => { const r = access.allowUpgrade(info.req); if (r.ok) done(true); else done(false, r.code, r.reason); },
  });

  const broadcast = (msg: unknown) => {
    const s = JSON.stringify(msg);
    wss.clients.forEach((c) => c.readyState === WebSocket.OPEN && c.send(s));
  };

  wss.on("connection", (ws, req) => {
    const reply = (msg: unknown) => ws.readyState === WebSocket.OPEN && ws.send(JSON.stringify(msg));
    // The radio's settings can only be changed from the PC running this (anyone signed in can see them)
    const canEditSettings = (opts.thisPc ?? (opts.thisPcOnly ? () => true : fromThisPc))(req.socket.remoteAddress);
    reply({ type: "snapshot", ...opts.state().snapshot(), link: opts.link(), radio: opts.radios?.info(), canEditSettings });
    ws.on("message", async (raw) => {
      let m: any;
      try { m = JSON.parse(raw.toString()); } catch { return; }
      const state = opts.state();
      try {
        if (m.type === "send" && typeof m.text === "string" && m.text) {
          await state.sendText(m.text, Number.isInteger(m.to) ? m.to >>> 0 : undefined, m.channel === undefined ? 0 : m.channel,
            { ...(Number.isInteger(m.replyTo) ? { replyTo: m.replyTo } : {}), reaction: m.reaction === true });
        } else if (m.type === "sendPicture" && typeof m.data === "string" && m.data.length <= 400) {
          await state.sendPicture(Uint8Array.from(Buffer.from(m.data, "base64")), m.channel === undefined ? 0 : m.channel);
        } else if (m.type === "fetchMedia" && typeof m.sid === "string") {
          await state.fetchMedia(m.sid);
        } else if (m.type === "sendPhoto" && typeof m.data === "string" && (Number.isInteger(m.channel) || Number.isInteger(m.to))) {
          // A photo takes its channel's air for a while: from the PC running Watch only
          if (!canEditSettings) throw new Error("Photos can only be sent from the PC running Meshtastic Watch");
          const bytes = m.data.length <= Math.ceil(MEDIA_PHOTO_MAX_BYTES / 3) * 4 + 4 ? Uint8Array.from(Buffer.from(m.data, "base64")) : null;
          if (!bytes || bytes.length > MEDIA_PHOTO_MAX_BYTES) throw new Error(`A photo is at most ${MEDIA_PHOTO_MAX_BYTES.toLocaleString("en-US")} bytes`);
          // on a channel, or in a direct message to one contact
          const sid = await state.sendPhoto(Number.isInteger(m.to) ? { to: m.to >>> 0 } : m.channel, bytes, Number(m.aspect) || 1,
            typeof m.caption === "string" ? m.caption.slice(0, 200) : "");
          reply({ type: "photoSent", id: Number.isInteger(m.id) ? m.id : 0, sid });
        } else if (m.type === "sendVoice" && typeof m.data === "string" && Number.isInteger(m.channel)) {
          // A voice clip takes its channel's air for a while too: from the PC running Watch only
          if (!canEditSettings) throw new Error("Voice clips can only be sent from the PC running Meshtastic Watch");
          const bytes = m.data.length <= Math.ceil(MEDIA_VOICE_MAX_BYTES / 3) * 4 + 4 ? Uint8Array.from(Buffer.from(m.data, "base64")) : null;
          if (!bytes || bytes.length > MEDIA_VOICE_MAX_BYTES) throw new Error(`A voice clip is at most ${MEDIA_VOICE_MAX_BYTES.toLocaleString("en-US")} bytes`);
          const sid = await state.sendVoice(m.channel, bytes, Number(m.seconds) || 0, typeof m.caption === "string" ? m.caption.slice(0, 200) : "");
          reply({ type: "voiceSent", id: Number.isInteger(m.id) ? m.id : 0, sid });
        } else if (m.type === "ping" && Number.isInteger(m.num)) {
          state.ping(m.num >>> 0);
        } else if (m.type === "favorite" && Number.isInteger(m.num)) {
          await state.setFavorite(m.num >>> 0, !!m.fav);
        } else if (m.type === "alertSettings" && Number.isInteger(m.num) && m.settings && typeof m.settings === "object") {
          if (!state.alerts) throw new Error("Alerts are not available");
          state.alerts.setSettings(m.num >>> 0, m.settings);
        } else if (m.type === "newNodeAlerts" && typeof m.on === "boolean") {
          if (!state.alerts) throw new Error("Alerts are not available");
          state.alerts.setNewNodes(m.on);
        } else if (m.type === "radioAlerts" && m.settings && typeof m.settings === "object") {
          if (!state.alerts) throw new Error("Alerts are not available");
          state.alerts.setRadioAlerts(m.settings);
        } else if (m.type === "alertsSeen" && Number.isInteger(m.upTo)) {
          state.alerts?.markSeen(m.upTo);
        } else if (m.type === "refreshNodes") {
          state.refreshNodes(m.clearStale === true);
        } else if (m.type === "staleCount") {
          reply({ type: "staleCount", count: state.staleNodes().length, days: state.staleDays });
        } else if (m.type === "staleDays") {
          state.setStaleDays(Number(m.days));
        } else if (m.type === "scanNodes") {
          state.scanNodes();
        } else if (m.type === "refreshNode" && Number.isInteger(m.num)) {
          state.refreshNode(m.num >>> 0);
        } else if ((m.type === "addContact" || m.type === "removeContact") && Number.isInteger(m.num)) {
          await state.setInRadio(m.num >>> 0, m.type === "addContact");
        } else if (m.type === "login" && Number.isInteger(m.num)) {
          await state.login(m.num >>> 0, typeof m.password === "string" ? m.password : "");
        } else if (m.type === "nodeStatus" && Number.isInteger(m.num)) {
          await state.nodeStatus(m.num >>> 0);
        } else if (m.type === "repeaterSettings" && Number.isInteger(m.num)) {
          await state.repeaterSettings(m.num >>> 0);
        } else if (m.type === "saveRepeater" && Number.isInteger(m.num) && m.settings && typeof m.settings === "object" && !Array.isArray(m.settings)) {
          if (!canEditSettings) throw new Error("A repeater can only be managed on the PC running Meshtastic Watch");
          await state.saveRepeaterSettings(m.num >>> 0, m.settings);
        } else if (m.type === "repeaterRoute" && Number.isInteger(m.num) && typeof m.mode === "string") {
          await state.setRepeaterRoute(m.num >>> 0, m.mode, typeof m.path === "string" ? m.path : undefined);
        } else if (m.type === "mediaRoute" && Number.isInteger(m.num) && (typeof m.path === "string" || m.path === null)) {
          if (!canEditSettings) throw new Error("The path for photos can only be set on the PC running Meshtastic Watch");
          state.setMediaRoute(m.num >>> 0, m.path);
        } else if (m.type === "repeaterCmd" && Number.isInteger(m.num) && typeof m.text === "string") {
          if (!canEditSettings) throw new Error("A repeater can only be managed on the PC running Meshtastic Watch");
          await state.repeaterCommand(m.num >>> 0, m.text, Number.isInteger(m.id) ? m.id : 0);
        } else if (m.type === "radioCmd" && typeof m.text === "string") {
          if (!canEditSettings) throw new Error("The radio's command line can only be used on the PC running Meshtastic Watch");
          // Its reply goes to this page only: it can hold a WiFi password or other secrets
          const id = Number.isInteger(m.id) ? m.id : 0;
          try { reply({ type: "radioCmd", id, state: "ok", reply: await state.radioCommand(m.text) }); }
          catch (e) { reply({ type: "radioCmd", id, state: "fail", error: (e as Error)?.message ?? String(e) }); }
        } else if (m.type === "radioAction" && typeof m.action === "string") {
          if (!canEditSettings) throw new Error("The radio's settings can only be changed on the PC running Meshtastic Watch");
          // Its progress and result go to the page that asked
          const action = m.action;
          try {
            const text = await state.radioAction(action, (done, total) => reply({ type: "radioAction", action, state: "running", done, total }));
            reply({ type: "radioAction", action, state: "ok", text });
          } catch (e) { reply({ type: "radioAction", action, state: "fail", error: (e as Error)?.message ?? String(e) }); }
        } else if (m.type === "connect") {
          if (!opts.radios) throw new Error("Switching radios is not available");
          await opts.radios.connect(validConnection(m));
        } else if (m.type === "forgetRadio") {
          if (!opts.radios?.forget) throw new Error("Removing radios is not available");
          // Deleting history is for the PC running this only, like changing settings
          if (m.deleteHistory === true && !canEditSettings) throw new Error("A radio's history can only be deleted on the PC running Meshtastic Watch");
          const { deleted } = await opts.radios.forget(validConnection(m), m.deleteHistory === true);
          reply({ type: "radios", recent: opts.radios.recent(), removed: connKey(validConnection(m)), deleted: !!deleted });
        } else if (m.type === "disconnect") {
          await opts.radios?.disconnect();
        } else if (m.type === "snapshot") {
          reply({ type: "snapshot", ...state.snapshot(), link: opts.link(), radio: opts.radios?.info(), canEditSettings }); // the page returning to Live
        } else if (m.type === "addChannel" || m.type === "renameChannel" || m.type === "removeChannel" || m.type === "shareChannel") {
          if (!canEditSettings) throw new Error("Channels can only be changed on the PC running Meshtastic Watch");
          if (m.type === "addChannel") {
            if (!m.channel || typeof m.channel !== "object") throw new Error("Choose what kind of channel to add");
            reply({ type: "channelAdded", ...(await state.addChannel(m.channel)) });
          } else if (!Number.isInteger(m.index)) throw new Error("Which channel?");
          else if (m.type === "renameChannel") { await state.renameChannel(m.index, String(m.name ?? "")); reply({ type: "channelSaved", index: m.index }); }
          else if (m.type === "removeChannel") { await state.removeChannel(m.index); reply({ type: "channelRemoved", index: m.index }); }
          else reply({ type: "channelShare", ...state.shareChannel(m.index) });
        } else if (m.type === "giphyKey" && (typeof m.key === "string" || m.key === null)) {
          if (!canEditSettings) throw new Error("The GIPHY key can only be set on the PC running Meshtastic Watch");
          if (!opts.setGifKey) throw new Error("This copy of Watch takes its GIPHY key from GIPHY_API_KEY");
          const key = (m.key ?? "").trim();
          if (key && !GIPHY_KEY.test(key)) throw new Error("That doesn't look like a GIPHY API key (letters and digits, from developers.giphy.com)");
          opts.setGifKey(key || undefined); opts.gifs?.keyChanged();
          broadcast({ type: "gifConfig", configured: !!opts.gifs?.configured });
        } else if (m.type === "saveSettings" && m.settings && typeof m.settings === "object" && !Array.isArray(m.settings)) {
          if (!canEditSettings) throw new Error("Settings can only be changed on the PC running Meshtastic Watch");
          await state.saveSettings(m.settings);
        }
      } catch (e) {
        const what = m.type === "favorite" ? "Could not update favorite" : m.type === "send" ? "Message not sent" : m.type === "sendPicture" ? "Picture not sent"
          : m.type === "fetchMedia" ? "Photo not asked for"
          : m.type === "sendPhoto" ? "Photo not sent" : m.type === "sendVoice" ? "Voice clip not sent" : m.type === "saveSettings" ? "Settings not saved" : m.type === "giphyKey" ? "GIPHY key not saved"
          : m.type === "alertSettings" || m.type === "radioAlerts" ? "Could not save alert settings" : m.type === "connect" ? "Could not switch radio" : m.type === "forgetRadio" ? "Could not remove the radio"
          : m.type === "refreshNodes" || m.type === "refreshNode" ? "Could not refresh" : m.type === "scanNodes" ? "Could not scan"
          : m.type === "staleDays" ? "Could not save the setting"
          : m.type === "addChannel" ? "Channel not added" : m.type === "renameChannel" ? "Channel not renamed"
          : m.type === "removeChannel" ? "Channel not removed" : m.type === "shareChannel" ? "Could not show the channel's key"
          : m.type === "addContact" || m.type === "removeContact" ? "Could not change the radio's contacts"
          : m.type === "repeaterSettings" ? "Could not read its settings" : m.type === "saveRepeater" ? "Repeater settings not saved"
          : m.type === "repeaterCmd" || m.type === "radioCmd" ? "Command not sent" : m.type === "radioAction" ? "Not done" : m.type === "repeaterRoute" || m.type === "mediaRoute" ? "Route not changed"
          : m.type === "login" ? "Could not log in" : m.type === "nodeStatus" ? "Could not ask for its status" : "Request failed";
        reply({ type: "error", text: `${what}: ${routingError(e)}` });
        if (m.type === "favorite") { const n = state.nodes.get(m.num >>> 0); if (n) reply({ type: "node", node: n }); } // undo optimistic star
      }
    });
  });

  return {
    port: () => { const a = server.address(); return typeof a === "object" && a ? a.port : opts.port; },
    broadcast,
    listen: () => new Promise((resolve, reject) => {
      server.once("error", (e: NodeJS.ErrnoException) => {
        if (e.code === "EADDRINUSE") {
          reject(new Error(
            `Port ${opts.port} is already in use, probably by another copy of this server.\n` +
            `  • If you paused it with Ctrl+Z, go to that terminal, type "fg", then press Ctrl+C.\n` +
            `  • Or run this copy on another port: PORT=${opts.port + 1} npm start -- ...`));
        } else reject(e);
      });
      server.listen(opts.port, bind, () => resolve());
    }),
    close: () => new Promise((resolve) => { wss.clients.forEach((c) => c.terminate()); server.close(() => resolve()); }),
  };
}
