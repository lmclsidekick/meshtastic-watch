// Mesh state that survives reconnects: nodes, this node's id, channels, history, alerts.
// It doesn't know the radio's protocol: a driver (src/drivers/) turns radio events into the record*/set* calls below,
// and app actions (send, ping, favorite, refresh) go to that driver. Changes go to the browser via `emit`.
import type { MeshDevice } from "@meshtastic/core";
import type { MeshDb, MessagePath, MessageRow } from "./db.js";
import type { ReactionHashes } from "./reactions.js";
import type { AlertMonitor } from "./alerts.js";
import type { TeamInfo } from "./team.js";
import { MeshtasticDriver } from "./drivers/meshtastic.js";
import { NotSupportedError, MAX_CHANNEL, isOneEmoji, type RadioDriver, type Reply, type SettingField } from "./drivers/types.js";
import { readRepeaterSettings, saveRepeaterSettings, settingCommands } from "./drivers/meshcore-admin.js";
import { resolveChannel, privateName, channelLink, type ChannelKind, type ChannelRequest } from "./channels.js";
import { MEDIA_VOICE_MAX_BYTES, MEDIA_VOICE_MAX_SECONDS, mediaAnnouncement, photoAnnouncement, textRequestOf, usableClip, voiceAnnouncement, type MediaAnnouncement, type MediaPiece, type MediaRequest } from "./media.js";
import { MediaFetcher } from "./media-fetch.js";
import { MediaSender, loraAirMs, pieceAirBytes, type MediaRequestVia, type MediaTarget } from "./media-send.js";
import "../public/mesh-paths.js"; // defines globalThis.MeshPaths (same path logic as the map)
const BROADCAST = 0xffffffff;

// Kept here so existing imports keep working
export * from "./drivers/meshtastic-proto.js";
export { PING_COOLDOWN_MS, PING_TIMEOUT_MS, REFRESH } from "./drivers/meshtastic.js";
export { NotConnectedError, NotSupportedError, MAX_CHANNEL } from "./drivers/types.js";
export type { Caps, NodeStatus, RadioDriver } from "./drivers/types.js";

export type NodeState = {
  num: number; name?: string; short?: string; lat?: number; lon?: number; snr?: number;
  lastHeard: number; battery?: number; voltage?: number; fav?: boolean; hopsAway?: number;
  /** "CLIENT", "ROUTER"...; hardware model as shown, e.g. "HELTEC V3"; channel use and air time (%) from device telemetry. */
  role?: string; hw?: string; channelUtil?: number; airUtilTx?: number;
  /** Altitude in metres, from the node's position. */
  alt?: number;
  /** The noise floor this radio hears (dBm; MeshCore radios report it). Not saved: it is read again on connect. */
  noise?: number;
  /**
   * MeshCore: whether the node is in the radio's own contact list (false: heard, or a contact once). Not saved: the
   * contacts are read again on connect. Missing for Meshtastic radios.
   */
  contact?: boolean;
  /** MeshCore: what its team beacons say (position beacons on one of the radio's channels). */
  team?: TeamInfo;
  /** MeshCore, MediaMesh firmware: when the radio's second radio last heard it directly (ms). */
  mm?: number;
};
export type Emit = (msg: unknown) => void;

const pct1 = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 100 ? Math.round(v * 10) / 10 : undefined);

export interface ChannelInfo { index: number; name: string; role: "primary" | "secondary"; named: boolean; kind?: ChannelKind }
/** Display name: the channel's own name, else the preset for the primary channel, else "Channel N". */
/** `text` cut, on a character, to at most `max` bytes of UTF-8. */
export function fitBytes(text: string, max: number): string {
  if (max <= 0) return "";
  if (Buffer.byteLength(text, "utf8") <= max) return text;
  let out = "", used = 0;
  for (const ch of text) { const n = Buffer.byteLength(ch, "utf8"); if (used + n > max) break; out += ch; used += n; }
  return out.trimEnd();
}
export function channelName(index: number, role: "primary" | "secondary", name: string | undefined, preset: string | undefined) {
  return name || (role === "primary" ? preset ?? "Primary" : `Channel ${index}`);
}

/** Nodes not heard for this many days are cleared when the node list is refreshed (favorites and this radio never). */
export const DEFAULT_STALE_DAYS = 7, MAX_STALE_DAYS = 365;
const DAY = 86_400_000;

/** How much history a newly opened page gets. */
/** `messages`: how many of each channel, and of direct messages; the page asks for older ones as they're scrolled to. */
export const HISTORY = { packets: 200, messages: 100, linkWindowMs: 30 * 60_000 };
const NODE_FLUSH_MS = 5_000;

/** Device telemetry as a driver reports it (raw: zeros and missing values are filtered here). */
export type TelemetryReading = { battery?: number; voltage?: number; channelUtil?: number; airUtilTx?: number; uptime?: number };
export type NeighborReport = { time: number; interval: number | null; neighbors: { num: number; snr: number | null }[] };

export class MeshState {
  nodes = new Map<number, NodeState>();
  myNode?: number;
  /** This radio's firmware version, from its metadata (kept in history so it shows while the radio is away). */
  firmware?: string;
  private dirty = new Set<number>();
  /** Channels configured on the radio (raw), and the preset name used for an unnamed primary channel. */
  private rawChannels = new Map<number, { role: "primary" | "secondary"; name?: string; kind?: ChannelKind }>();
  private preset?: string;
  /** Favorite alerts; set after construction (it reads this state's nodes). */
  alerts?: AlertMonitor;
  /** Latest neighbor report per reporting node: who it hears directly. */
  neighbors = new Map<number, NeighborReport>();
  private flushTimer?: NodeJS.Timeout;
  /** Days without being heard before a node counts as stale. */
  staleDays = DEFAULT_STALE_DAYS;
  /** The radio protocol in use. */
  driver: RadioDriver;

  /** Called when the radio reports its node number (used to pick that radio's history). */
  onMyNode?: (num: number) => void;
  /** The newest messages by mid, so a reply finds what it answers without reading history. */
  private recentMsgs = new Map<number, MessageRow>();
  /** Photos and videos announced in messages, by session id (null: none was), so pieces heard can be matched. */
  private clips = new Map<string, MediaAnnouncement | null>();
  /** Who announced each clip, by session id (null: no announcement known), so its pieces can be shown as theirs. */
  private clipSenders = new Map<string, { from: number; fromName?: string } | null>();
  /** Repeater settings last read, by node: what changes are checked against and saved over. */
  private repeaterFields = new Map<number, SettingField[]>();
  /** Message ids when there is no history file (negative, so they never match a saved row). */
  private memMid = 0;
  /** Asking for the missing pieces of announced photos and videos ("Get photo"). */
  readonly mediaFetcher: MediaFetcher;
  /** Sending photos, and answering requests for the pieces of those this radio sent. */
  readonly mediaSender: MediaSender;

  constructor(readonly emit: Emit, private getDevice: () => MeshDevice | undefined, readonly now = () => Date.now(), private db?: MeshDb) {
    this.driver = new MeshtasticDriver(this, getDevice);
    this.mediaFetcher = new MediaFetcher({
      clip: (sid) => this.fetchableClip(sid),
      held: (sid) => new Set(this.db?.mediaPieces(sid).keys() ?? []),
      send: (channel, sid, missing, salt) => {
        if (!this.driver.sendMediaRequest) throw new NotSupportedError("Asking for photo pieces");
        return this.driver.sendMediaRequest(channel, sid, missing, salt);
      },
      emit: (status) => this.emit(status),
    });
    this.mediaSender = new MediaSender({
      route: () => this.mediaRoute(),
      channelName: (channel) => this.channels().find((c) => c.index === channel)?.name,
      contact: (to) => {
        if (to === this.myNode) return "That is this radio";
        if (!this.driver.contactKey?.(to)) return "This node's key isn't known yet: wait until it advertises, then try again";
        return { name: this.nodes.get(to)?.name ?? `!${to.toString(16).padStart(8, "0")}` };
      },
      announce: (target, text) => "to" in target ? this.sendText(text, target.to, 0) : this.sendText(text, undefined, target.channel),
      keep: (sid, pieces) => {
        this.save("photo", (db) => pieces.forEach((p, i) => db.addMediaPiece(sid, i, p, this.now())));
        this.clips.delete(sid);
        this.emit({ type: "media", sid, have: pieces.length, pieces: pieces.length });
      },
      own: (sid) => this.ownClip(sid),
      sendPiece: (channel, data, route) => {
        if (!this.driver.sendMediaPiece) throw new NotSupportedError("Sending photos");
        return this.driver.sendMediaPiece(channel, data, route);
      },
      pathFor: (target) => this.driver.mediaPath?.(target) ?? null,
      isContact: (to, key6) => this.driver.contactKey?.(to)?.startsWith(key6.toLowerCase()) ?? false,
      routeTo: async (to, waitMs) => (await this.driver.mediaRouteTo?.(to, waitMs)) ?? null,
      sendDirect: (route, data) => {
        if (!this.driver.sendMediaDirect) throw new NotSupportedError("Sending photos in direct messages");
        return this.driver.sendMediaDirect(route, data);
      },
      emit: (status) => this.emit(status),
    });
    if (db) this.loadFrom(db);
  }

  /** The database in use (if any). */
  get database() { return this.db; }

  /** Switch to another kind of radio's driver (the old one is detached). */
  useDriver(driver: RadioDriver) {
    if (driver === this.driver) return;
    this.driver.detach();
    this.mediaFetcher.stopAll("Radio disconnected");
    this.mediaSender.stopAll("Radio disconnected");
    this.driver = driver;
  }

  /**
   * Switch to (or start using) a database while running, e.g. once a new radio reports its node number.
   * Saved data fills in what is not known yet; what was already learned this session wins and is written to it.
   */
  useDb(db: MeshDb) {
    if (db === this.db) return;
    this.flush();
    this.db = db;
    const learned = new Map(this.nodes), learnedChannels = new Map(this.rawChannels), learnedPreset = this.preset, me = this.myNode;
    this.nodes.clear(); this.rawChannels.clear(); this.neighbors.clear(); // reload from this radio's history...
    this.loadFrom(db);
    for (const [num, n] of learned) this.nodes.set(num, { ...this.nodes.get(num), ...n }); // ...then overlay this session
    if (learnedChannels.size) { this.rawChannels = learnedChannels; this.preset = learnedPreset ?? this.preset; }
    if (me != null) { this.myNode = me; db.myNode = me; }
    for (const num of learned.keys()) this.changed(num);
    this.flush();
  }

  private loadFrom(db: MeshDb) {
    for (const n of db.loadNodes()) this.nodes.set(n.num, n);
    this.myNode = db.myNode;
    this.firmware = db.getMeta("firmware") ?? this.firmware;
    const days = Number(db.getMeta("staleDays"));
    if (Number.isInteger(days) && days >= 1 && days <= MAX_STALE_DAYS) this.staleDays = days;
    try {
      const saved = JSON.parse(db.getMeta("channels") ?? "null");
      if (saved) { this.preset = saved.preset; for (const c of saved.channels) this.rawChannels.set(c.index, { role: c.role, name: c.name, ...(c.kind ? { kind: c.kind } : {}) }); }
    } catch { /* ignore a damaged entry */ }
    for (const r of db.neighborReports(this.now() - globalThis.MeshPaths.NEIGHBOR_MAX_AGE_MS)) {
      this.neighbors.set(r.reporter, { time: r.time, interval: r.interval, neighbors: r.neighbors });
    }
  }

  /** Update a node (adding it if new). @param heard it was heard just now (false for data the radio had stored) */
  touch(num: number, patch: Partial<NodeState> = {}, heard = true) {
    const known = this.nodes.has(num);
    const n = this.nodes.get(num) ?? { num, lastHeard: 0 };
    Object.assign(n, heard ? { lastHeard: this.now() } : {}, patch);
    this.nodes.set(num, n);
    this.changed(num);
    if (!known) this.driver.nodeAdded?.();
    if (!known) this.alerts?.newNode(num); // after the patch, so the alert can use the node's name when it has one
    else if (patch.name || patch.short) this.alerts?.nodeNamed(num);
    return n;
  }

  /** A node changed: its row is written with the next batch (every few seconds), not on every packet. */
  changed(num: number) {
    if (!this.db) return;
    this.dirty.add(num);
    this.flushTimer ??= setTimeout(() => this.flush(), NODE_FLUSH_MS);
    this.flushTimer.unref?.();
  }
  /**
   * Stop using the history before it closes: pending node changes are written, and anything a stopped radio
   * still answers afterwards (e.g. the rest of a channel read cut short) is not saved, instead of failing.
   */
  releaseDb() { this.flush(); this.db = undefined; }
  /** Write pending node changes now (also called on shutdown). */
  flush() {
    clearTimeout(this.flushTimer); this.flushTimer = undefined;
    if (!this.db || !this.dirty.size) return;
    const list = [...this.dirty].map((n) => this.nodes.get(n)).filter((n): n is NodeState => !!n);
    this.dirty.clear();
    try { this.db.saveNodes(list); } catch (e) { console.error("[db] saving nodes failed", e); }
  }
  /** Write to history, if there is one; a failure is logged, not thrown. */
  save(what: string, fn: (db: MeshDb) => void) {
    if (!this.db) return;
    try { fn(this.db); } catch (e) { console.error(`[db] saving ${what} failed`, e); }
  }

  /** What a newly opened page needs: nodes plus recent history. */
  snapshot() {
    const base = { me: this.myNode, firmware: this.firmware, nodes: [...this.nodes.values()], channels: this.channels(),
      staleDays: this.staleDays, kind: this.driver.kind, caps: this.driver.caps, settings: this.settings(), ...this.driver.snapshot?.(),
      ...this.alerts?.snapshot(), mediaFetches: this.mediaFetcher.list(), mediaSends: this.mediaSender.list() };
    if (!this.db) return base;
    return {
      ...base,
      packets: this.db.recentPackets(HISTORY.packets).map((p) => ({ type: "packet", ...p })),
      messages: this.db.recentByConversation(HISTORY.messages).map((m) => ({ type: "text", ...m })),
      historyPer: HISTORY.messages,
      links: this.db.recentLinks(this.now() - HISTORY.linkWindowMs),
      pings: this.db.latestPings(),
      neighbors: this.neighborList(),
    };
  }

  /** Channels for the page's message tabs, by index. */
  channels(): ChannelInfo[] {
    return [...this.rawChannels].sort((a, b) => a[0] - b[0])
      .map(([index, c]) => ({ index, role: c.role, named: !!c.name, name: channelName(index, c.role, c.name, this.preset), ...(c.kind ? { kind: c.kind } : {}) }));
  }
  private channelsChanged() {
    this.save("channels", (db) => db.setMeta("channels", JSON.stringify({ preset: this.preset,
      channels: [...this.rawChannels].map(([index, c]) => ({ index, ...c })) })));
    this.emit({ type: "channels", channels: this.channels() });
  }

  /** Neighbor reports as a list for the page (also sent without a database). */
  neighborList() {
    return [...this.neighbors].map(([reporter, r]) => ({ reporter, ...r }));
  }

  /** Whether a recent neighbor report shows a and b hearing each other directly. */
  isNeighbor = (a: number, b: number) =>
    globalThis.MeshPaths.neighborCheck(this.neighbors, this.now())(a, b);

  /** The node that handed a packet to our radio (the sender itself when heard directly). */
  lastHop(p: { from: number; hops: number | null; relay: number | null }): number | null {
    if (p.hops === 0) return p.from;
    return globalThis.MeshPaths.relayNode(p, this.nodes, this.myNode, globalThis.MeshPaths.neighborCheck(this.neighbors, this.now()));
  }

  // ---- what drivers report ----

  /** Subscribe to a freshly created Meshtastic device (switching to the Meshtastic driver if another was in use). */
  attach(device: MeshDevice) {
    if (!(this.driver instanceof MeshtasticDriver)) this.useDriver(new MeshtasticDriver(this, this.getDevice));
    (this.driver as MeshtasticDriver).attach(device);
  }

  /** The radio went away: anything waiting on it fails now instead of timing out later. */
  detach() { this.driver.detach(); this.mediaFetcher.stopAll("Radio disconnected"); this.mediaSender.stopAll("Radio disconnected"); }

  /** The radio told us its own node number. */
  setMyNode(num: number) {
    this.myNode = num;
    this.save("this node", (db) => { db.myNode = num; });
    this.emit({ type: "me", num });
    this.onMyNode?.(num >>> 0);
  }

  setFirmware(firmware: string) {
    if (firmware === this.firmware) return;
    this.firmware = firmware;
    this.save("firmware", (db) => db.setMeta("firmware", firmware));
    this.emit({ type: "firmware", firmware });
  }

  /** The radio's own model and role, for its node entry (only once that entry exists). */
  updateOwn(patch: { hw?: string; role?: string }) {
    if (this.myNode == null) return;
    const n = this.nodes.get(this.myNode);
    if (!n || !((patch.hw && patch.hw !== n.hw) || (patch.role && patch.role !== n.role))) return;
    if (patch.hw) n.hw = patch.hw;
    if (patch.role) n.role = patch.role;
    this.changed(this.myNode);
    this.emit({ type: "node", node: n });
  }

  /** One channel slot: its role and own name, or null when it is disabled. */
  setChannel(index: number, c: { role: "primary" | "secondary"; name?: string; kind?: ChannelKind } | null) {
    if (c) this.rawChannels.set(index, c); else this.rawChannels.delete(index);
    this.channelsChanged();
  }
  // ---- adding, renaming and removing the radio's channels (MeshCore) ----
  private channelDriver() {
    const d = this.driver;
    if (!d.channelSlots || !d.writeChannel) throw new NotSupportedError("Changing channels");
    return d as RadioDriver & Required<Pick<RadioDriver, "channelSlots" | "writeChannel">>;
  }
  /**
   * Add a channel in a free slot: one whose old messages aren't in the history if there is one, so the new channel
   * doesn't show another's messages. Refuses a channel the radio already has (same key, or same name).
   */
  async addChannel(req: ChannelRequest): Promise<{ index: number; name: string }> {
    const d = this.channelDriver(), { name, key } = resolveChannel(req), { slots, used } = d.channelSlots();
    const hex = key.toString("hex"), label = (u: { index: number; name?: string }) => `“${u.name || `Channel ${u.index}`}”`;
    const sameKey = used.find((u) => u.key === hex);
    if (sameKey) throw new Error(`The radio already has this channel: ${label(sameKey)}`);
    const sameName = used.find((u) => u.name?.toLowerCase() === name.toLowerCase());
    if (sameName) throw new Error(`The radio already has a channel named ${label(sameName)} (with another key)`);
    const free = Array.from({ length: slots }, (_, i) => i).filter((i) => !used.some((u) => u.index === i));
    if (!free.length) throw new Error(slots ? `All ${slots} channel slots on the radio are in use: remove one first` : "The radio hasn't said which channel slots it has yet");
    const talked = this.db?.messageChannels() ?? new Set<number>();
    const index = free.find((i) => !talked.has(i)) ?? free[0];
    await d.writeChannel(index, name, key);
    return { index, name };
  }
  /** Give a channel another name; its key stays, so it stays the same channel. */
  async renameChannel(index: number, input: string) {
    const d = this.channelDriver(), slot = d.channelSlots().used.find((u) => u.index === index);
    if (!slot) throw new Error(`There is no channel in slot ${index}`);
    const name = privateName(input);
    if (d.channelSlots().used.some((u) => u.index !== index && u.name?.toLowerCase() === name.toLowerCase())) throw new Error(`The radio already has a channel named “${name}”`);
    await d.writeChannel(index, name, Buffer.from(slot.key, "hex"));
  }
  /** Take a channel off the radio (its saved messages stay in the history). */
  async removeChannel(index: number) {
    const d = this.channelDriver();
    if (!d.channelSlots().used.some((u) => u.index === index)) throw new Error(`There is no channel in slot ${index}`);
    await d.writeChannel(index, "", null);
    this.alerts?.channelRemoved(index);
  }
  /** A channel's key and the link that adds it, to pass on. */
  shareChannel(index: number) {
    const slot = this.channelDriver().channelSlots().used.find((u) => u.index === index);
    if (!slot) throw new Error(`There is no channel in slot ${index}`);
    const name = slot.name || `Channel ${index}`;
    return { index, name, key: slot.key, link: channelLink(name, Buffer.from(slot.key, "hex")) };
  }

  /** The name an unnamed primary channel goes by (e.g. "LongFast"). */
  setPreset(preset: string | undefined) {
    if (preset === this.preset) return;
    this.preset = preset;
    this.channelsChanged();
  }

  setFav(num: number, fav: boolean) {
    const n = this.nodes.get(num) ?? { num, lastHeard: 0 };
    n.fav = fav; this.nodes.set(num, n);
    this.changed(num);
    this.emit({ type: "node", node: n });
  }

  /**
   * A text message, received or sent. @param id the id the page matches a later delivery status with.
   * `pktId`: the radio's packet id; `replyTo`: the mid of the message it answers; `reaction`: an emoji reacting to it.
   * `react`: the hashes a phone app's reaction would name it by (MeshCore).
   */
  recordMessage(msg: { from: number; to: number; channel: number; text: string; fromName?: string; pktId?: number; replyTo?: number; reaction?: boolean; path?: MessagePath; react?: ReactionHashes }, id?: number): MessageRow {
    const m: MessageRow = { time: this.now(), ...msg };
    const q = m.replyTo == null ? undefined : this.message(m.replyTo);
    if (q) m.quote = { from: q.from, ...(q.fromName != null ? { fromName: q.fromName } : {}), text: q.text };
    let mid: number | undefined;
    this.save("message", (db) => { mid = db.addMessage(m); });
    m.mid = mid ?? -++this.memMid;
    this.recentMsgs.set(m.mid, m);
    if (this.recentMsgs.size > 500) this.recentMsgs.delete(this.recentMsgs.keys().next().value!);
    this.emit({ type: "text", ...m, id });
    const clip = mediaAnnouncement(m.text);
    if (usableClip(clip)) this.noteClip(clip.sid, clip);
    if (clip) this.noteSender(clip.sid, m);
    // A reply or reaction to one of this radio's messages counts as a message to it
    this.alerts?.message(m, q != null && q.from === this.myNode && m.from !== this.myNode);
    return m;
  }

  /** Who announced the photo, video or voice clip with this session id: its pieces don't say who sends them. */
  clipSender(sid: string): { from: number; fromName?: string } | undefined {
    if (!this.clipSenders.has(sid)) this.noteSender(sid, this.db?.mediaAnnouncement(sid) ?? null);
    return this.clipSenders.get(sid) ?? undefined;
  }
  private noteSender(sid: string, m: MessageRow | null) {
    this.clipSenders.delete(sid);
    this.clipSenders.set(sid, m ? { from: m.from, ...(m.fromName != null ? { fromName: m.fromName } : {}) } : null);
    if (this.clipSenders.size > 500) this.clipSenders.delete(this.clipSenders.keys().next().value!);
  }

  private noteClip(sid: string, clip: MediaAnnouncement | null) {
    this.clips.delete(sid); this.clips.set(sid, clip);
    if (this.clips.size > 500) this.clips.delete(this.clips.keys().next().value!);
  }
  /** The photo or video a message announced with this session id. */
  announcedClip(sid: string): MediaAnnouncement | undefined {
    if (!this.clips.has(sid)) {
      const m = this.db?.mediaAnnouncement(sid), clip = m ? mediaAnnouncement(m.text) : null;
      this.noteClip(sid, usableClip(clip) ? clip : null);
    }
    return this.clips.get(sid) ?? undefined;
  }
  /**
   * A piece of a photo or video heard on one of the radio's channels (someone fetching it there): kept when a
   * message announced that clip, and the page told how much of it is here.
   */
  mediaPiece(p: MediaPiece) {
    const clip = this.db ? this.announcedClip(p.sid) : undefined;
    if (!clip || p.index >= clip.pieces) return;
    let added = false;
    this.save("media piece", (db) => { added = db.addMediaPiece(p.sid, p.index, p.data, this.now()); });
    if (added) this.emit({ type: "media", sid: p.sid, have: this.db!.mediaPieces(p.sid).size, pieces: clip.pieces });
    // a copy already kept can still be the last of an answer
    if (added || p.left === 0) this.mediaFetcher.piece(p.sid, p.left);
  }
  /** A clip that can be asked for: announced in a channel message, with its channel; why not otherwise. */
  private fetchableClip(sid: string): { pieces: number; channel: number } | string {
    if (!this.db) return "Photos and voice clips need the message history";
    const m = this.db.mediaAnnouncement(sid), clip = m ? mediaAnnouncement(m.text) : null;
    if (!m || !usableClip(clip)) return "No message announced that clip";
    if (m.to >>> 0 !== BROADCAST) return `Only ${clip.kind === "voice" ? "voice clips" : "photos"} announced on a channel can be asked for`;
    return { pieces: clip.pieces, channel: m.channel };
  }
  /** Ask, on its channel, for the pieces of an announced photo or video that aren't here yet. */
  async fetchMedia(sid: string) {
    if (!this.driver.sendMediaRequest) throw new NotSupportedError("Asking for photo pieces");
    if (!/^[0-9a-f]{8}$/.test(sid)) throw new Error("sid must be 8 hex digits");
    await this.mediaFetcher.fetch(sid);
  }

  /**
   * Send a photo (`payload` as the page encodes it: [2][preview length][preview][photo]) on a channel, the way the
   * phone apps do: announced in a chat message with `caption` (cut to what fits), then its pieces pushed. Only on
   * MediaMesh (the radio's radio2). Resolves with its session id once announced; progress follows as mediaSend.
   */
  async sendPhoto(channel: number | MediaTarget, payload: Uint8Array, aspect: number, caption = "") {
    const target: MediaTarget = typeof channel === "number" ? { channel } : channel;
    if ("to" in target) {
      if (!this.driver.sendMediaDirect) throw new NotSupportedError("Sending photos in direct messages");
      if (!Number.isInteger(target.to) || target.to < 0 || target.to > 0xffffffff || target.to === BROADCAST) throw new Error("Not a node to send a photo to");
    } else {
      if (!this.driver.sendMediaPiece) throw new NotSupportedError("Sending photos");
      if (!Number.isInteger(target.channel) || target.channel < 0 || target.channel > MAX_CHANNEL) throw new Error(`Channel must be 0 to ${MAX_CHANNEL}`);
    }
    // A channel message carries "Name: " in front; a direct message doesn't
    const text = this.driver.caps.text, name = this.myNode != null ? this.nodes.get(this.myNode)?.name ?? "" : "";
    const room = (text?.maxBytes ?? 133) - (text?.prefix && !("to" in target) ? Buffer.byteLength(name, "utf8") + 2 : 0);
    return this.mediaSender.send(target, payload, (sid, pieces) => {
      const env = photoAnnouncement(sid, pieces, aspect);
      return photoAnnouncement(sid, pieces, aspect, fitBytes(caption.trim().replace(/\s+/g, " "), room - Buffer.byteLength(env, "utf8") - 1));
    });
  }
  /**
   * Send a voice clip (`data`: Codec2 1200 frames, as the page encodes them, `seconds` long) on a channel, the way the
   * phone apps do: announced in a chat message ("VE3:…" and `caption`, cut to what fits), then its pieces pushed.
   * Only on MediaMesh, like photos. Resolves with its session id once announced; progress follows as mediaSend.
   */
  async sendVoice(channel: number, data: Uint8Array, seconds: number, caption = "") {
    if (!this.driver.sendMediaPiece) throw new NotSupportedError("Sending voice clips");
    if (!Number.isInteger(channel) || channel < 0 || channel > MAX_CHANNEL) throw new Error(`Channel must be 0 to ${MAX_CHANNEL}`);
    if (data.length % 6) throw new Error("A voice clip is whole Codec2 1200 frames (6 bytes each)");
    if (!(seconds >= 1 && seconds <= MEDIA_VOICE_MAX_SECONDS)) throw new Error(`A voice clip is 1 to ${MEDIA_VOICE_MAX_SECONDS} seconds`);
    const text = this.driver.caps.text, name = this.myNode != null ? this.nodes.get(this.myNode)?.name ?? "" : "";
    const room = (text?.maxBytes ?? 133) - (text?.prefix ? Buffer.byteLength(name, "utf8") + 2 : 0);
    return this.mediaSender.send(channel, data, (sid, pieces) => {
      const env = voiceAnnouncement(sid, pieces, seconds);
      return voiceAnnouncement(sid, pieces, seconds, fitBytes(caption.trim().replace(/\s+/g, " "), room - Buffer.byteLength(env, "utf8") - 1));
    }, { what: "voice clip", maxBytes: MEDIA_VOICE_MAX_BYTES });
  }
  /**
   * Someone asked for a photo's pieces (`hops`: through how many repeaters; `via`: on a channel, as raw data straight
   * to this radio, or as a VR3 text): answered for a photo this radio sent.
   */
  mediaRequest(req: MediaRequest, hops: number, via: MediaRequestVia = "channel") { this.mediaSender.request(req, hops, via); }
  /**
   * A direct message that asks for a photo's pieces (VR3, as the phone apps ask when they have no route to the sender):
   * answered when it's ours and theirs. True when the text is one (never shown in the chat, as in the phone apps).
   */
  mediaTextRequest(from: number, text: string): boolean {
    if (!text.startsWith("VR3:")) return false;
    const req = textRequestOf(text);
    if (req && this.driver.contactKey?.(from)?.startsWith(req.key6)) this.mediaSender.request(req, 0, "text");
    else console.log(`[media] ignored a VR3 request from !${from.toString(16).padStart(8, "0")}: ${req ? "not its own key" : "not one Watch reads"}`);
    return true;
  }
  /**
   * A photo this radio announced, on a channel or in a direct message, with every piece kept: what answers for it are
   * made from.
   */
  private ownClip(sid: string): (MediaTarget & { pieces: Uint8Array[] }) | null {
    const m = this.db?.mediaAnnouncement(sid), clip = m ? mediaAnnouncement(m.text) : null;
    if (!m || !usableClip(clip) || clip.kind === "video" || m.from !== this.myNode) return null;
    const dm = m.to >>> 0 !== BROADCAST;
    if (dm && clip.kind !== "photo") return null; // only photos go in direct messages so far
    const held = this.db!.mediaPieces(sid), pieces: Uint8Array[] = [];
    for (let i = 0; i < clip.pieces; i++) { const p = held.get(i); if (!p) return null; pieces.push(p); }
    return dm ? { to: m.to >>> 0, pieces } : { channel: m.channel, pieces };
  }
  /**
   * Whether photos and voice clips would go out on MediaMesh: the radio's command line says where (tx.media), and
   * only radio2 is used, so they never take over the main mesh. Then a piece's airtime there (radio2's settings), for the gap.
   */
  private async mediaRoute(): Promise<{ airMs: number } | string> {
    const d = this.driver;
    if (!d.radioCommand) return "This radio's firmware can't send photos or voice clips on MediaMesh";
    let tx: string;
    try { tx = await d.radioCommand("get tx.media"); } catch {
      return "This radio's firmware can't say whether photos and voice clips go out on MediaMesh (radio2), so Watch doesn't send them: they'd take over the main mesh";
    }
    if (/\bactive=radio2\b/.test(tx) === false) {
      return `Photos and voice clips would go out on the main mesh, not MediaMesh (the radio says “${tx.replace(/^>\s*/, "").trim()}”). ` +
        "Turn on its radio2 and set tx.media to auto or radio2 (Settings, Command line), then send again";
    }
    let airMs = loraAirMs(pieceAirBytes(163), 7, 250, 5, 16);
    try {
      const r = /(\d+(?:\.\d+)?),(\d+(?:\.\d+)?),(\d+),(\d+)(?:,[a-z]+)?(?:,(\d+))?/.exec(await d.radioCommand("get radio2"));
      if (r) airMs = loraAirMs(pieceAirBytes(163), Number(r[3]), Number(r[2]), Number(r[4]), r[5] ? Number(r[5]) : 16);
    } catch { /* radio2's settings unknown: MediaMesh's usual SF7 at 250 kHz */ }
    return { airMs };
  }

  /** A message's route changed (copies of our own channel message heard): saved, and sent to the page. */
  setMessagePath(mid: number, path: MessagePath) {
    const m = this.recentMsgs.get(mid);
    if (m) m.path = path;
    if (mid > 0) this.save("message route", (db) => db.setMessagePath(mid, path));
    this.emit({ type: "messagePath", mid, path });
  }

  /** A saved message by its mid. */
  message(mid: number): MessageRow | undefined {
    return this.recentMsgs.get(mid) ?? (mid > 0 ? this.db?.message(mid) : undefined);
  }
  /** The newest message with this radio packet id (what a Meshtastic reply refers to). */
  messageByPktId(pktId: number): MessageRow | undefined {
    for (const m of [...this.recentMsgs.values()].reverse()) if (m.pktId === pktId >>> 0) return m;
    return this.db?.messageByPktId(pktId);
  }
  /** The newest message (not a reaction) in a conversation from a node or a name-only sender, since `since`. */
  lastMessageBy(who: { from?: number; fromName?: string }, where: { channel: number } | { peer: number }, since: number): MessageRow | undefined {
    const me = this.myNode ?? 0;
    const isBy = (m: MessageRow) => (who.from != null ? m.from === who.from : m.fromName === who.fromName);
    const isIn = (m: MessageRow) => ("peer" in where
      ? (m.from === where.peer && m.to === me) || (m.from === me && m.to === where.peer)
      : m.to === BROADCAST && m.channel === where.channel);
    for (const m of [...this.recentMsgs.values()].reverse()) {
      if (m.time < since) break;
      if (!m.reaction && isBy(m) && isIn(m)) return m;
    }
    return this.db?.lastMessageBy(who, "peer" in where ? { peer: where.peer, me } : where, since);
  }
  /** Sets a message's reaction hashes: our own, once the radio has taken it (they cover the time it went). */
  setMessageReact(mid: number, react: ReactionHashes) {
    const m = this.recentMsgs.get(mid);
    if (m) m.react = react;
    if (mid > 0) this.save("message reaction hashes", (db) => db.setMessageReact(mid, react));
  }
  /** The newest message (not a reaction) in a conversation since `since` that a phone app's reaction hash names. */
  messageByReact(kind: keyof ReactionHashes, hash: string, where: { channel: number } | { peer: number }, since: number): MessageRow | undefined {
    const me = this.myNode ?? 0;
    const isIn = (m: MessageRow) => ("peer" in where
      ? (m.from === where.peer && m.to === me) || (m.from === me && m.to === where.peer)
      : m.to === BROADCAST && m.channel === where.channel);
    for (const m of [...this.recentMsgs.values()].reverse()) {
      if (m.time < since) break;
      if (!m.reaction && m.react?.[kind] === hash && isIn(m)) return m;
    }
    return this.db?.messageByReact(kind, hash, "peer" in where ? { peer: where.peer, me } : where, since);
  }

  /** Device telemetry from a node: history, its node entry, and battery and channel-use alerts. */
  recordTelemetry(num: number, m: TelemetryReading) {
    this.save("telemetry", (db) => db.addTelemetry({ time: this.now(), num, ...m }));
    const patch: Partial<NodeState> = {};
    if (m.battery) patch.battery = m.battery;
    if (m.voltage) patch.voltage = Math.round(m.voltage * 100) / 100;
    const cu = pct1(m.channelUtil), at = pct1(m.airUtilTx);
    if (cu !== undefined) patch.channelUtil = cu;
    if (at !== undefined) patch.airUtilTx = at;
    if (Object.keys(patch).length) this.emit({ type: "node", node: this.touch(num, patch) });
    if (typeof m.battery === "number" && m.battery > 0) this.alerts?.battery(num, m.battery);
    if (typeof m.channelUtil === "number") this.alerts?.channelUse(num, m.channelUtil);
  }

  /** Sensor readings (°C, %, hPa, MΩ) from a node. */
  recordEnvironment(num: number, reading: { temperature: number | null; humidity: number | null; pressure: number | null; gasResistance: number | null }) {
    this.save("environment telemetry", (db) => db.addEnvironment({ time: this.now(), num, ...reading }));
  }

  /** One packet the radio heard (the Traffic feed), and the radio link it shows. @param rxSnr the raw SNR, 0 when unknown */
  /**
   * A packet the radio heard. `repeat`: another copy of a packet already recorded (same `pid`; MeshCore radios hear each
   * repeater pass it on): it counts as a copy of that one, and its hop still shows as a heard link.
   */
  recordPacket(msg: { type: "packet"; from: number; hops: number | null; relay: number | null; mqtt: boolean; time: number; pid?: string; repeat?: boolean }
    & Record<string, unknown>, rxSnr?: number) {
    if (msg.from) { // 0: the sender isn't known (some MeshCore packets don't say who sent them)
      this.touch(msg.from, msg.hops === 0 ? { snr: rxSnr } : {});
      this.alerts?.heard(msg.from);
    }
    // A relay named exactly (MeshCore: the whole node number) handed the packet to our radio: heard directly
    if (msg.relay != null && msg.relay > 0xff && msg.relay !== msg.from && msg.relay !== this.myNode && this.nodes.has(msg.relay)) {
      this.touch(msg.relay, typeof rxSnr === "number" ? { snr: rxSnr } : {});
      this.alerts?.heard(msg.relay);
    }
    this.save("packet", (db) => {
      if (msg.repeat && msg.pid) db.countCopy(msg.pid, msg.time - 10 * 60_000, msg.hops);
      else db.addPacket(msg as any);
      // A hop our radio actually heard: last hop -> us (RF only, not our own packets)
      const hop = msg.mqtt || this.myNode == null || msg.from === this.myNode ? null : this.lastHop(msg);
      if (hop) db.noteLink(hop, this.myNode!, msg.time, typeof rxSnr === "number" && rxSnr !== 0 ? rxSnr : null, !!msg.radio2);
    });
    // Heard on a MediaMesh radio's second radio: the node that handed it over is on that band (shown at most once a minute)
    const hop = msg.radio2 && !msg.mqtt ? this.lastHop(msg) : null;
    const n = hop != null && hop !== this.myNode ? this.nodes.get(hop) : undefined;
    if (n) {
      const was = n.mm;
      this.touch(n.num, { mm: msg.time }, false);
      if (was == null || msg.time - was > 60_000) this.emit({ type: "node", node: n });
    }
    this.emit(msg);
  }

  /** Who a node hears directly. */
  recordNeighborReport(reporter: number, report: NeighborReport) {
    this.neighbors.set(reporter, report);
    this.save("neighbor report", (db) => db.saveNeighborReport({ reporter, ...report }));
    this.emit({ type: "neighbors", reporter, ...report });
  }

  // ---- actions from the browser (handed to the driver) ----

  ping(num: number) {
    if (!this.driver.ping) return this.emit({ type: "ping", num, state: "fail", error: new NotSupportedError("Ping").message });
    this.driver.ping(num);
  }

  async setFavorite(num: number, fav: boolean) {
    if (!this.driver.setFavorite) throw new NotSupportedError("Favorites on the radio");
    await this.driver.setFavorite(num, fav);
  }

  /**
   * Send a text. Returns once it is queued; the delivery result follows as {type:"textStatus", id, ok, error?}.
   * @param opts.replyTo answer this saved message (by mid): the text goes where it was, to the same channel or person
   * @param opts.reaction the text is one emoji reacting to that message
   */
  async sendText(text: string, to?: number, channel = 0, opts: { replyTo?: number; reaction?: boolean } = {}) {
    let reply: Reply | undefined;
    if (opts.replyTo != null) {
      const o = this.message(opts.replyTo);
      if (!o) throw new Error("That message is no longer in history");
      if (opts.reaction && !isOneEmoji(text)) throw new Error("A reaction is one emoji");
      const me = this.myNode;
      if (o.to >>> 0 === BROADCAST) { to = undefined; channel = o.channel; }
      else { to = o.from === me ? o.to : o.from; channel = 0; }
      const name = o.fromName ?? this.nodes.get(o.from)?.name ?? `!${(o.from >>> 0).toString(16).padStart(8, "0")}`;
      reply = { mid: o.mid!, ...(o.pktId != null ? { pktId: o.pktId } : {}), name, reaction: !!opts.reaction, ...(o.react ? { react: o.react } : {}) };
    } else if (opts.reaction) throw new Error("A reaction needs the message it reacts to");
    if (!Number.isInteger(channel) || channel < 0 || channel > MAX_CHANNEL) throw new Error(`Channel must be 0 to ${MAX_CHANNEL}`);
    await this.driver.sendText(text, to, channel, reply);
  }

  /** A small picture sent as channel data, the way MeshCore Open sends them (only radios whose firmware can). */
  async sendPicture(app: Uint8Array, channel = 0) {
    if (!this.driver.sendPicture) throw new NotSupportedError("Sending pictures as channel data");
    if (!Number.isInteger(channel) || channel < 0 || channel > MAX_CHANNEL) throw new Error(`Channel must be 0 to ${MAX_CHANNEL}`);
    await this.driver.sendPicture(app, channel);
  }

  /** Ask the radio to send its node list again; optionally clear stale nodes afterwards. */
  refreshNodes(clearStale = false) {
    if (!this.driver.refreshNodes) throw new NotSupportedError("Refreshing the node list");
    this.driver.refreshNodes(clearStale);
  }
  /** Ask nodes on the mesh to announce themselves. */
  scanNodes() {
    if (!this.driver.scanNodes) throw new NotSupportedError("Scanning the mesh");
    this.driver.scanNodes();
  }
  /** Ask one node for its details. */
  refreshNode(num: number) {
    if (!this.driver.refreshNode) throw new NotSupportedError("Refreshing a node");
    this.driver.refreshNode(num);
  }
  /**
   * Add a node to the radio's own contacts, or remove it from there. Progress and the result go to every page:
   * {type:"contact", num, action:"add"|"remove", state:"sending"|"ok"|"fail", error?}.
   */
  /**
   * Log in to a repeater or room server (MeshCore). The password is only sent to it, never stored. Progress and the
   * result go to every page: {type:"login", num, state:"sending"|"ok"|"fail", admin?, error?}.
   */
  async login(num: number, password: string) {
    const d = this.driver;
    if (!d.login) throw new NotSupportedError("Logging in to a node");
    this.emit({ type: "login", num, state: "sending" });
    try {
      const { admin, via } = await d.login(num, password);
      this.emit({ type: "login", num, state: "ok", admin, ...(via ? { via } : {}) });
    } catch (e) {
      this.emit({ type: "login", num, state: "fail", error: (e as Error)?.message ?? String(e) });
    }
  }
  /** Ask a repeater or room server for its status: {type:"status", num, state:"sending"|"ok"|"fail", status?, error?}. */
  async nodeStatus(num: number) {
    const d = this.driver;
    if (!d.status) throw new NotSupportedError("Asking a node for its status");
    this.emit({ type: "status", num, state: "sending" });
    try {
      this.emit({ type: "status", num, state: "ok", status: await d.status(num) });
    } catch (e) {
      this.emit({ type: "status", num, state: "fail", error: (e as Error)?.message ?? String(e) });
    }
  }

  /**
   * Managing a repeater or room server logged in to as admin (MeshCore). Its settings as form fields, read one command
   * at a time: {type:"repeaterSettings", num, state:"loading"|"ok"|"fail", fields?, failed?, read?, of?, error?}.
   */
  async repeaterSettings(num: number) {
    const d = this.driver;
    if (!d.repeaterCommand) throw new NotSupportedError("Managing a repeater");
    const cmd = (t: string) => d.repeaterCommand!(num, t);
    this.emit({ type: "repeaterSettings", num, state: "loading", read: 0 });
    try {
      const r = await readRepeaterSettings(cmd, (p, read, of) => this.emit({ type: "repeaterSettings", num, state: "loading", ...p, read, of }));
      this.repeaterFields.set(num, r.fields);
      this.emit({ type: "repeaterSettings", num, state: "ok", ...r });
    } catch (e) {
      const partial = (e as any)?.partial;
      if (partial) this.repeaterFields.set(num, partial.fields);
      this.emit({ type: "repeaterSettings", num, state: "fail", ...partial, error: (e as Error)?.message ?? String(e) });
    }
  }
  /** Save changed repeater settings (read first): {type:"repeaterSaved", num, state:"saving"|"ok"|"fail", results?, error?}. */
  async saveRepeaterSettings(num: number, changes: Record<string, unknown>) {
    const d = this.driver;
    if (!d.repeaterCommand) throw new NotSupportedError("Managing a repeater");
    const fields = this.repeaterFields.get(num);
    if (!fields) throw new Error("Read its settings first");
    settingCommands(fields, changes); // a wrong value: refused before anything is sent
    this.emit({ type: "repeaterSaved", num, state: "saving" });
    const results = await saveRepeaterSettings((t) => d.repeaterCommand!(num, t), fields, changes);
    // What was saved becomes the value shown
    const saved = new Set(results.filter((r) => r.ok).map((r) => r.key));
    this.repeaterFields.set(num, fields.map((f) => f.key in changes && (saved.has(f.key) || (saved.has("radio") && f.key.startsWith("radio.")))
      ? { ...f, value: changes[f.key] as SettingField["value"] } : f));
    this.emit({ type: "repeaterSaved", num, state: results.every((r) => r.ok) ? "ok" : "fail", results, fields: this.repeaterFields.get(num) });
  }
  /**
   * How messages go to a node, and logins, status requests and commands to a repeater or room server (MeshCore): "direct" along the radio's
   * saved path, always "flood", or a "path" of repeater key prefixes. Sent to every page as {type:"repeaterRoute"}.
   */
  setRepeaterRoute(num: number, mode: string, path?: string) {
    const d = this.driver;
    if (!d.setRepeaterRoute) throw new NotSupportedError("Choosing a repeater's route");
    d.setRepeaterRoute(num, mode, path);
  }
  /** The path photo pieces take to a contact ("a1,b2" or "direct"; null: the way each request came): {type:"mediaRoute", num, path}. */
  setMediaRoute(num: number, path: string | null) {
    const d = this.driver;
    if (!d.setMediaRoute) throw new NotSupportedError("Choosing a path for photos");
    d.setMediaRoute(num, path);
  }
  /** A command typed or a button pressed: {type:"repeaterCmd", num, id, text, state:"sending"|"ok"|"fail", reply?, error?}. */
  async repeaterCommand(num: number, text: string, id: number) {
    const d = this.driver;
    if (!d.repeaterCommand) throw new NotSupportedError("Managing a repeater");
    this.emit({ type: "repeaterCmd", num, id, text, state: "sending" });
    try {
      this.emit({ type: "repeaterCmd", num, id, text, state: "ok", reply: await d.repeaterCommand(num, text) });
    } catch (e) {
      this.emit({ type: "repeaterCmd", num, id, text, state: "fail", error: (e as Error)?.message ?? String(e) });
    }
  }

  /** Run a command on the radio's own command line ("get tx.media"): its reply. */
  radioCommand(text: string): Promise<string> {
    const d = this.driver;
    if (!d.radioCommand) throw new NotSupportedError("A command line on the radio");
    return d.radioCommand(text);
  }

  /** Do one of the radio settings' actions (sync its clock, reboot...): what happened, in words. */
  radioAction(action: string, progress: (done: number, total: number) => void): Promise<string> {
    const d = this.driver;
    if (!d.radioAction) throw new NotSupportedError("Radio actions");
    return d.radioAction(action, progress);
  }

  /** The radio's own settings as form fields (null: not sent yet, or this kind of radio has none here). */
  settings() { return this.driver.settings?.() ?? null; }
  /**
   * Change the radio's settings (keys from settings()). Fails with a readable reason; on success every page gets the
   * new {type:"settings"} from the driver, and {type:"settingsSaved"}.
   */
  async saveSettings(patch: Record<string, unknown>) {
    const d = this.driver;
    if (!d.saveSettings) throw new NotSupportedError("Changing the radio's settings");
    await d.saveSettings(patch);
    this.emit({ type: "settingsSaved" });
  }

  async setInRadio(num: number, on: boolean) {
    const d = this.driver;
    if (!d.setInRadio) throw new NotSupportedError("Changing the radio's contacts");
    const action = on ? "add" : "remove";
    this.emit({ type: "contact", num, action, state: "sending" });
    try {
      await d.setInRadio(num, on);
      this.emit({ type: "contact", num, action, state: "ok" });
    } catch (e) {
      this.emit({ type: "contact", num, action, state: "fail", error: (e as Error)?.message ?? String(e) });
    }
  }

  // ---- stale nodes ----

  /** Nodes not heard for `staleDays`; this radio and favorites never count. */
  staleNodes(): number[] {
    const cutoff = this.now() - this.staleDays * DAY;
    return [...this.nodes.values()].filter((n) => n.num !== this.myNode && !n.fav && (n.lastHeard || 0) < cutoff).map((n) => n.num);
  }

  setStaleDays(days: number) {
    if (!Number.isInteger(days) || days < 1 || days > MAX_STALE_DAYS) throw new Error(`Days must be 1 to ${MAX_STALE_DAYS}`);
    this.staleDays = days;
    this.save("stale days", (db) => db.setMeta("staleDays", String(days)));
    this.emit({ type: "staleDays", days });
  }

  /** Remove stale nodes from the list and delete their saved history. Returns the nodes removed. */
  clearStale(): number[] {
    const nums = this.staleNodes();
    if (!nums.length) return nums;
    const gone = new Set(nums);
    for (const num of nums) { this.nodes.delete(num); this.dirty.delete(num); this.neighbors.delete(num); }
    this.driver.forget?.(nums);
    for (const rep of this.neighbors.values()) rep.neighbors = rep.neighbors.filter((n) => !gone.has(n.num));
    this.alerts?.forget(nums);
    this.save("node removal", (db) => db.deleteNodes(nums));
    console.log(`[nodes] cleared ${nums.length} node(s) not heard in ${this.staleDays} days`);
    this.emit({ type: "nodesRemoved", nums });
    return nums;
  }
}

