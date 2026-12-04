// The MeshCore radio driver (companion radio firmware, via meshcore.js): contacts become nodes, channel and direct
// messages go to history, and sending uses the radio's own commands.
//
// MeshCore identifies nodes by a 32-byte public key. The app keys everything by a 32-bit number, so a node's number is
// the first 4 bytes of its key; the full key is kept (node_keys) because it is needed to send a direct message.
import { createDecipheriv, createHash, createHmac } from "node:crypto";
import { Constants } from "@liamcottle/meshcore.js";
import type { MeshState, NodeState } from "../state.js";
import type { Caps, RadioDriver } from "./types.js";

/** A meshcore.js connection (Connection subclass), already connected. */
export type MeshCoreConnection = any;

export const MESHCORE = {
  /** A command the radio doesn't answer within this fails (meshcore.js itself waits forever). */
  commandTimeoutMs: 15_000,
  /** How often to read this radio's battery; it also checks that the radio still answers. */
  pollMs: 5 * 60_000,
  /** Extra wait on top of the radio's own estimate before a direct message counts as unconfirmed. */
  ackGraceMs: 15_000,
  /** Adverts from nodes not in the list yet are collected for this long, then the contacts are read once. */
  contactsDebounceMs: 3_000,
  /** Channel slots read from the radio (the app shows up to 8 channels). */
  channels: 8,
  /** Copies of the same packet heard within this time (repeaters passing it on) count as one packet. */
  repeatWindowMs: 60_000,
};
const BROADCAST = 0xffffffff;

export const keyHex = (k: Uint8Array) => Buffer.from(k).toString("hex");
export const keyBytes = (hex: string) => new Uint8Array(Buffer.from(hex, "hex"));
/** A node's number: the first 4 bytes of its public key (or of a 6-byte key prefix). */
export const numOfKey = (k: ArrayLike<number>) => ((k[0] << 24) | (k[1] << 16) | (k[2] << 8) | k[3]) >>> 0;

const ROLES: Record<number, string> = { 1: "COMPANION", 2: "REPEATER", 3: "ROOM", 4: "SENSOR" };
/** MeshCore has no short names: the first 4 characters of the name (spaces removed), for the node's badge. */
export function shortName(name: string | undefined): string | undefined {
  const chars = Array.from((name ?? "").replace(/\s+/g, ""));
  return chars.length ? chars.slice(0, 4).join("") : undefined;
}
/** Channel messages carry the sender only as a "Name: " prefix on the text. */
export function splitSender(text: string): { name?: string; text: string } {
  const m = text.match(/^([^:\n]{1,40}): ([\s\S]*)$/);
  return m ? { name: m[1], text: m[2] } : { text };
}
/** MeshCore packet payload types (header bits 2-5), named as the firmware names them. */
const PAYLOAD_TYPES = ["REQ", "RESPONSE", "TXT_MSG", "ACK", "ADVERT", "GRP_TXT", "GRP_DATA", "ANON_REQ", "PATH", "TRACE", "MULTIPART", "CONTROL"];

/**
 * The header of a packet the radio heard over the air (as the radio logs it): its type, whether it was flooded (then
 * `path` lists the repeaters it passed, oldest first) or sent along a set route (then `path` is the rest of the route),
 * and the payload. Each path entry is the first 1-3 bytes of that repeater's public key. Null when it can't be read.
 */
export function parseRxPacket(raw: Uint8Array): { type: string; flood: boolean; path: Uint8Array[]; payload: Uint8Array } | null {
  if (raw.length < 2) return null;
  const header = raw[0], route = header & 3, t = (header >> 2) & 0x0f;
  let i = route === 0 || route === 3 ? 5 : 1; // routes 0 and 3 carry two 2-byte transport codes first
  if (i >= raw.length) return null;
  const pathLen = raw[i++], size = (pathLen >> 6) + 1, count = pathLen & 63;
  if (size > 3 || i + count * size > raw.length) return null;
  const path = Array.from({ length: count }, (_, k) => raw.subarray(i + k * size, i + (k + 1) * size));
  return { type: t === 15 ? "RAW_CUSTOM" : PAYLOAD_TYPES[t] ?? `TYPE_${t}`, flood: route <= 1, path, payload: raw.subarray(i + count * size) };
}

/** A channel key as packets use it: the 16-byte secret, and the 1-byte hash a packet names its channel by. */
export interface ChannelKey { index: number; secret: Buffer; hash: number }
export const channelKey = (index: number, secret: ArrayLike<number>): ChannelKey => {
  const s = Buffer.from(Uint8Array.from(secret));
  return { index, secret: s, hash: createHash("sha256").update(s).digest()[0] };
};

/**
 * The text of a channel packet (GRP_TXT payload), when it is on one of our channels: channel hash (1 byte), MAC (2),
 * then AES-128 (ECB) of timestamp (4), flags (1) and "Name: text". The MAC (HMAC-SHA256 over the ciphertext, keyed with
 * the secret padded to 32 bytes) shows which channel key fits. Null when none does.
 */
export function openChannelText(payload: Uint8Array, keys: ChannelKey[]): { channel: number; text: string } | null {
  const ct = payload.subarray(3);
  if (!ct.length || ct.length % 16) return null;
  for (const k of keys) {
    if (k.hash !== payload[0]) continue;
    const macKey = Buffer.alloc(32); k.secret.copy(macKey);
    const mac = createHmac("sha256", macKey).update(ct).digest();
    if (mac[0] !== payload[1] || mac[1] !== payload[2]) continue;
    const d = createDecipheriv("aes-128-ecb", k.secret, null);
    d.setAutoPadding(false);
    const plain = Buffer.concat([d.update(ct), d.final()]).subarray(5);
    const end = plain.indexOf(0);
    return { channel: k.index, text: plain.subarray(0, end < 0 ? plain.length : end).toString("utf8") };
  }
  return null;
}

/** The name in an advert's payload (key 32, timestamp 4, signature 64, then flags and the optional fields), if it has one. */
export function advertName(payload: Uint8Array): string | undefined {
  if (payload.length < 101) return undefined;
  const flags = payload[100];
  let i = 101 + (flags & 0x10 ? 8 : 0) + (flags & 0x20 ? 2 : 0) + (flags & 0x40 ? 2 : 0);
  if (!(flags & 0x80) || i >= payload.length) return undefined;
  const raw = payload.subarray(i), end = raw.indexOf(0);
  return Buffer.from(raw.subarray(0, end < 0 ? raw.length : end)).toString("utf8").trim() || undefined;
}

/** Rough charge of a single-cell lithium battery from its voltage (3.3 V empty, 4.2 V full), as Meshtastic estimates it. */
export const batteryPercent = (mv: number) => Math.max(0, Math.min(100, Math.round(((mv / 1000 - 3.3) / 0.9) * 100)));
/** MeshCore positions are degrees x 1e6; 0,0 means "not set". */
const position = (lat: number, lon: number) => (lat || lon ? { lat: lat / 1e6, lon: lon / 1e6 } : {});

function withTimeout<T>(p: Promise<T>, ms: number, what: string): Promise<T> {
  let t: NodeJS.Timeout;
  return Promise.race([p, new Promise<never>((_, rej) => { t = setTimeout(() => rej(new Error(`The radio didn't answer (${what})`)), ms); })])
    .finally(() => clearTimeout(t));
}

export class MeshCoreDriver implements RadioDriver {
  readonly kind = "meshcore" as const;
  readonly caps: Caps = { traffic: true, neighbors: false, ping: false, favorites: false, refresh: false };
  /** Public keys by node number. */
  private keys = new Map<number, Uint8Array>();
  /** This radio's channel keys, to read who sent a channel packet. */
  private channelKeys: ChannelKey[] = [];
  /** Packets heard lately, by fingerprint: when first heard. */
  private heardPackets = new Map<string, number>();
  private pendingAcks = new Map<number, { id: number; timer: NodeJS.Timeout }>();
  /** Delivery confirmations that arrived before the radio said which one to expect. */
  private earlyAcks = new Set<number>();
  /** Ids for messages this app sends (the page matches delivery updates by id). */
  private nextId = Date.now() % 1_000_000_000;
  private queue: Promise<unknown> = Promise.resolve();
  private draining?: Promise<void>;
  private drainAgain = false;
  private contactsTimer?: NodeJS.Timeout;
  private pollTimer?: NodeJS.Timeout;
  private missedPolls = 0;
  private stopped = false;
  private contactsFullSaid = false;
  /** Called when the radio stops answering (the link then reconnects). */
  onDead?: (reason: string) => void;

  constructor(private state: MeshState, private conn: MeshCoreConnection, private opts = MESHCORE) {}

  /**
   * One command at a time: meshcore.js matches answers by type only, so two commands in flight could take each
   * other's answer. Each has a time limit, because the library waits forever for an answer that never comes.
   */
  private run<T = any>(what: string, fn: () => Promise<T>): Promise<T> {
    const run = this.queue.then(() => withTimeout(Promise.resolve().then(fn), this.opts.commandTimeoutMs, what));
    this.queue = run.catch(() => {});
    return run;
  }

  /** Read who this radio is, its channels, contacts and battery, and any messages waiting; then keep listening. */
  async start() {
    const c = this.conn, s = this.state;
    this.listen();
    const self = await this.run("its own details", () => c.getSelfInfo());
    const me = numOfKey(self.publicKey);
    s.setMyNode(me); // switches to this radio's history
    for (const [num, hex] of s.database?.nodeKeys() ?? []) this.keys.set(num, keyBytes(hex));
    this.rememberKey(me, self.publicKey);
    s.emit({ type: "node", node: s.touch(me, { name: self.name || undefined, short: shortName(self.name), role: "COMPANION",
      ...position(self.advLat, self.advLon) }) });
    try {
      const info = await this.run("device info", () => c.deviceQuery(Constants.SupportedCompanionProtocolVersion));
      if (info?.firmware_build_date) s.setFirmware(`v${info.firmwareVer} ${info.firmware_build_date}`.trim());
      if (info?.manufacturerModel) s.updateOwn({ hw: String(info.manufacturerModel).trim() });
    } catch { /* older firmware: no device info */ }
    await this.loadChannels();
    await this.loadContacts();
    await this.pollBattery();
    void this.drain();
    this.pollTimer = setInterval(() => void this.pollBattery(), this.opts.pollMs);
    this.pollTimer.unref?.();
  }

  private listen() {
    const c = this.conn, P = Constants.PushCodes;
    c.on(P.MsgWaiting, () => { if (!this.stopped) void this.drain(); });
    c.on(P.NewAdvert, (contact: any) => { if (!this.stopped) this.addContact(contact, true); });
    c.on(P.Advert, (a: any) => { if (!this.stopped) this.heard(a.publicKey); });
    c.on(P.PathUpdated, (a: any) => { if (!this.stopped) this.heard(a.publicKey); });
    c.on(P.LogRxData, (d: any) => { if (!this.stopped) this.rxPacket(d); });
    // Newer firmware (see NEWER_PUSHES in meshcore-link.ts). A contact the radio dropped to make room stays in the app.
    c.on(0x90, () => {
      if (this.contactsFullSaid || this.stopped) return;
      this.contactsFullSaid = true;
      console.log("[meshcore] The radio's contact list is full, so nodes it hears for the first time aren't added to it. " +
        "They still show in Traffic by name. To make room, remove contacts in the MeshCore app, or let it overwrite the oldest.");
    });
    c.on(P.SendConfirmed, (a: any) => {
      if (this.stopped) return;
      const p = this.pendingAcks.get(a.ackCode >>> 0);
      if (!p) { this.earlyAcks.add(a.ackCode >>> 0); return; }
      clearTimeout(p.timer); this.pendingAcks.delete(a.ackCode >>> 0);
      this.state.emit({ type: "textStatus", id: p.id, ok: true });
    });
  }

  // ---- nodes ----

  private rememberKey(num: number, key: Uint8Array) {
    const known = this.keys.get(num);
    if (known && keyHex(known) !== keyHex(key)) {
      console.warn(`[meshcore] two nodes share the id ${num.toString(16)}; keeping the first one`);
      return false;
    }
    if (!known) {
      this.keys.set(num, key);
      this.state.save("node key", (db) => db.setNodeKey(num, keyHex(key)));
    }
    return true;
  }

  /** A contact from the radio's list (or a new advert): name, type and position. @param heard it advertised just now */
  private addContact(ct: any, heard: boolean) {
    const s = this.state, num = numOfKey(ct.publicKey);
    if (num === s.myNode || !this.rememberKey(num, ct.publicKey)) return;
    const patch: Partial<NodeState> = { ...position(ct.advLat, ct.advLon) };
    if (ct.advName) { patch.name = ct.advName; patch.short = shortName(ct.advName); }
    if (ROLES[ct.type]) patch.role = ROLES[ct.type];
    if (!heard) {
      // When it last advertised, by its own clock (which may be wrong): never in the future, never older than what we know
      const advertised = Math.min((ct.lastAdvert >>> 0) * 1000, s.now());
      patch.lastHeard = Math.max(advertised, s.nodes.get(num)?.lastHeard ?? 0);
    }
    s.emit({ type: "node", node: s.touch(num, patch, heard) });
  }

  /** A node was heard (an advert or a new route to it). Unknown ones are read from the contacts shortly. */
  private heard(key: Uint8Array) {
    const num = numOfKey(key);
    if (this.keys.has(num) && this.state.nodes.has(num)) {
      this.state.emit({ type: "node", node: this.state.touch(num) });
      this.state.alerts?.heard(num);
      return;
    }
    this.contactsTimer ??= setTimeout(() => { this.contactsTimer = undefined; void this.loadContacts().catch(() => {}); }, this.opts.contactsDebounceMs);
  }

  private async loadContacts() {
    const list: any[] = await this.run("contacts", () => this.conn.getContacts());
    for (const ct of list) this.addContact(ct, false);
  }

  private async loadChannels() {
    for (let i = 0; i < this.opts.channels; i++) {
      let ch: any;
      try { ch = await this.run(`channel ${i}`, () => this.conn.getChannel(i)); }
      catch { for (let j = i; j < this.opts.channels; j++) this.state.setChannel(j, null); return; } // no more slots
      const unused = !ch.name && !(ch.secret as Uint8Array).some((b) => b !== 0);
      this.state.setChannel(i, unused ? null : { role: i === 0 ? "primary" : "secondary", name: ch.name || undefined });
      this.channelKeys = this.channelKeys.filter((k) => k.index !== i);
      if (!unused && ch.secret?.length) this.channelKeys.push(channelKey(i, ch.secret));
    }
  }

  /** This radio's battery, which also checks it still answers: two missed polls in a row end the connection. */
  private async pollBattery() {
    if (this.stopped) return;
    const me = this.state.myNode;
    try {
      const r = await this.run("battery", () => this.conn.getBatteryVoltage());
      this.missedPolls = 0;
      const mv = Number(r?.batteryMilliVolts);
      if (me != null && mv > 0) this.state.recordTelemetry(me, { voltage: mv / 1000, battery: batteryPercent(mv) });
    } catch (e) {
      if (++this.missedPolls >= 2 && !this.stopped) this.onDead?.("The radio stopped answering");
    }
  }

  // ---- traffic ----

  /**
   * The node whose number starts with these key bytes (a MeshCore packet names nodes by the first 1-3 bytes of their
   * key), or 0 when no known node or several match.
   */
  private byPrefix(prefix: ArrayLike<number>): number {
    const n = Math.min(prefix.length, 4);
    if (!n) return 0;
    const shift = 32 - 8 * n, want = numOfKey([...Array.from(prefix).slice(0, n), 0, 0, 0, 0]) >>> shift;
    let found = 0;
    for (const num of this.state.nodes.keys()) {
      if (num >>> shift !== want) continue;
      if (found) return 0; // ambiguous
      found = num;
    }
    return found;
  }

  /**
   * A packet the radio heard (it logs every one, repeats included). Who sent it is known for adverts (they carry the
   * whole key) and, by key prefix, for direct messages, requests, responses and paths; channel messages and acks don't
   * say. For a flooded packet the last repeater in its path is the node our radio heard it from.
   */
  private rxPacket(d: { lastSnr: number; lastRssi: number; raw: Uint8Array }) {
    const p = parseRxPacket(new Uint8Array(d.raw));
    if (!p) return;
    const s = this.state, pl = p.payload, known = (num: number) => (s.nodes.has(num) ? num : 0);
    // Repeaters pass each packet on unchanged apart from its path, so the type and payload identify it
    const pid = createHash("sha1").update(p.type).update(pl).digest("hex").slice(0, 16), now = s.now();
    const first = this.heardPackets.get(pid), repeat = first != null && now - first < this.opts.repeatWindowMs;
    if (!repeat) this.heardPackets.set(pid, now);
    if (this.heardPackets.size > 2000) for (const [k, t] of this.heardPackets) if (now - t >= this.opts.repeatWindowMs) this.heardPackets.delete(k);
    let from = 0, to = 0, fromName: string | undefined;
    switch (p.type) {
      case "ADVERT":
        to = BROADCAST;
        if (pl.length >= 32) from = known(numOfKey(pl));
        if (!from && !repeat) fromName = advertName(pl);
        break;
      case "GRP_TXT": {
        to = BROADCAST;
        const name = repeat ? undefined : splitSender(openChannelText(pl, this.channelKeys)?.text ?? "").name;
        if (name) { from = this.nodeNamed(name); if (!from) fromName = name; }
        break;
      }
      case "GRP_DATA": to = BROADCAST; break;
      case "ANON_REQ": to = this.byPrefix(pl.subarray(0, 1)); if (pl.length >= 33) from = known(numOfKey(pl.subarray(1))); break;
      case "REQ": case "RESPONSE": case "TXT_MSG": case "PATH":
        if (pl.length >= 2) { to = this.byPrefix(pl.subarray(0, 1)); from = this.byPrefix(pl.subarray(1, 2)); }
        break;
    }
    const last = p.flood ? p.path.at(-1) : undefined;
    const snr = Number.isFinite(d.lastSnr) ? d.lastSnr : undefined;
    s.recordPacket({ type: "packet", from, to, hops: p.flood ? p.path.length : null, relay: last ? this.byPrefix(last) || null : null,
      mqtt: false, port: p.type, snr, rssi: Number.isFinite(d.lastRssi) ? d.lastRssi : undefined, time: now, pid,
      ...(repeat ? { repeat: true } : {}), ...(fromName ? { fromName } : {}) }, snr);
  }

  /** The node with this name (this radio included), or 0 when none or several have it. */
  private nodeNamed(name: string): number {
    const matches = [...this.state.nodes.values()].filter((n) => n.name === name);
    return matches.length === 1 ? matches[0].num : 0;
  }

  // ---- messages ----

  /** Fetch every waiting message (the radio says "messages waiting"; the app asks for them one at a time). */
  private drain(): Promise<void> {
    if (this.draining) { this.drainAgain = true; return this.draining; }
    this.draining = (async () => {
      do {
        this.drainAgain = false;
        for (;;) {
          if (this.stopped) return;
          let m: any;
          try { m = await this.run("waiting messages", () => this.conn.syncNextMessage()); } catch { return; }
          if (!m) break;
          if (m.contactMessage) this.directMessage(m.contactMessage);
          else if (m.channelMessage) this.channelMessage(m.channelMessage);
        }
      } while (this.drainAgain);
    })().finally(() => { this.draining = undefined; });
    return this.draining;
  }

  private directMessage(m: any) {
    const s = this.state;
    if (m.txtType === Constants.TxtTypes.CliData) return; // command replies, not chat
    const from = numOfKey(m.pubKeyPrefix);
    s.emit({ type: "node", node: s.touch(from, typeof m.snr === "number" ? { snr: m.snr } : {}) });
    s.alerts?.heard(from);
    s.recordMessage({ from, to: s.myNode ?? 0, channel: 0, text: String(m.text) });
  }

  private channelMessage(m: any) {
    const s = this.state;
    const { name, text } = splitSender(String(m.text));
    // The sender is known by name only: use the node when exactly one has that name
    const matches = name ? [...s.nodes.values()].filter((n) => n.name === name && n.num !== s.myNode) : [];
    const from = matches.length === 1 ? matches[0].num : 0;
    if (from) { s.emit({ type: "node", node: s.touch(from) }); s.alerts?.heard(from); }
    s.recordMessage({ from, to: BROADCAST, channel: Number(m.channelIdx) || 0, text, ...(from ? {} : name ? { fromName: name } : {}) });
  }

  /**
   * Send a text. The message shows right away; {type:"textStatus", id, ok} follows: for a channel once the radio has
   * sent it, for a direct message once the other node confirms it (or no confirmation came in time).
   */
  async sendText(text: string, to: number | undefined, channel: number) {
    const s = this.state, me = s.myNode ?? 0, id = this.nextId++;
    const fail = (error: string) => s.emit({ type: "textStatus", id, ok: false, error });
    if (to === undefined || to === BROADCAST) {
      s.recordMessage({ from: me, to: BROADCAST, channel, text }, id);
      this.run("send", () => this.conn.sendChannelTextMessage(channel, text)).then(
        () => s.emit({ type: "textStatus", id, ok: true }),
        (e) => fail(e?.message ?? "The radio refused the message"));
      return;
    }
    const key = this.keys.get(to);
    if (!key) throw new Error("This node's key isn't known yet: wait until it advertises, then try again");
    s.recordMessage({ from: me, to, channel: 0, text }, id);
    this.run("send", () => this.conn.sendTextMessage(key, text)).then((sent: any) => {
      if (this.stopped) return fail("Radio disconnected before delivery was confirmed");
      const ack = Number(sent?.expectedAckCrc) >>> 0;
      if (this.earlyAcks.delete(ack)) return void s.emit({ type: "textStatus", id, ok: true });
      const wait = Number(sent?.estTimeout) || 0;
      const timer = setTimeout(() => { this.pendingAcks.delete(ack); fail("No delivery confirmation"); }, wait + this.opts.ackGraceMs);
      timer.unref?.();
      this.pendingAcks.set(ack, { id, timer });
    }, (e) => fail(e?.message ?? "The radio refused the message"));
  }

  /** MeshCore radios don't keep favorites: they are kept in this app only (for the star and favorite alerts). */
  async setFavorite(num: number, fav: boolean) { this.state.setFav(num, fav); }

  /** Read the radio's contacts again; optionally clear stale nodes afterwards. */
  refreshNodes(clearStale: boolean) {
    const s = this.state, before = s.nodes.size;
    if (this.stopped) throw new Error("Radio is not connected right now");
    s.emit({ type: "nodesRefresh", state: "running" });
    this.loadContacts().then(() => {
      const added = Math.max(0, s.nodes.size - before);
      const removed = clearStale ? s.clearStale() : [];
      s.flush();
      s.emit({ type: "nodesRefresh", state: "done", nodes: s.nodes.size, added, removed: removed.length });
    }, (e) => s.emit({ type: "nodesRefresh", state: "fail", error: e?.message ?? String(e) }));
  }

  detach() {
    this.stopped = true;
    clearInterval(this.pollTimer); clearTimeout(this.contactsTimer);
    for (const p of this.pendingAcks.values()) {
      clearTimeout(p.timer);
      this.state.emit({ type: "textStatus", id: p.id, ok: false, error: "Radio disconnected before delivery was confirmed" });
    }
    this.pendingAcks.clear();
  }
}
