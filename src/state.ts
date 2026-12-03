// Mesh state that survives reconnects: nodes, this node's id, pings, favorites.
// Device events are translated into small JSON messages for the browser via `emit`.
import { MeshDevice, Protobuf } from "@meshtastic/core";
import type { MeshDb } from "./db.js";
import type { AlertMonitor } from "./alerts.js";
import "../public/mesh-paths.js"; // defines globalThis.MeshPaths (same path logic as the map)

export type NodeState = {
  num: number; name?: string; short?: string; lat?: number; lon?: number; snr?: number;
  lastHeard: number; battery?: number; voltage?: number; fav?: boolean; hopsAway?: number;
  /** "CLIENT", "ROUTER"...; hardware model as shown, e.g. "HELTEC V3"; channel use and air time (%) from device telemetry. */
  role?: string; hw?: string; channelUtil?: number; airUtilTx?: number;
  /** Altitude in metres, from the node's position. */
  alt?: number;
};
export type Emit = (msg: unknown) => void;

// ---------- pure helpers (no device, no state) ----------

/** Protobuf base-128 varint. */
export const varint = (v: number) => { const b: number[] = []; v >>>= 0; while (v > 0x7f) { b.push((v & 0x7f) | 0x80); v >>>= 7; } b.push(v); return b; };
/** A one-field AdminMessage carrying a uint32 (e.g. set_favorite_node = 39, remove_favorite_node = 40). */
export const adminU32 = (field: number, v: number) => new Uint8Array([...varint(field << 3), ...varint(v)]);
export const FAVORITE_SET = 39, FAVORITE_REMOVE = 40;

/** Traceroute SNRs arrive as dB x4; -128 means unknown. */
export const decodeSnr = (a: number[] = []) => a.map((v) => (v === -128 ? null : v / 4));

/** Hops a packet travelled, or null when the sender's firmware doesn't report hop_start. */
export const packetHops = (p: { hopStart?: number; hopLimit?: number }) => (p.hopStart ? p.hopStart - (p.hopLimit ?? 0) : null);

export const portName = (portnum: number | undefined) =>
  portnum === undefined ? "ENCRYPTED" : (Protobuf.Portnums.PortNum[portnum] ?? String(portnum));

const ROUTING_TEXT: Record<string, string> = {
  TIMEOUT: "No response", MAX_RETRANSMIT: "No response after retries", NO_ROUTE: "No route to node",
  NO_RESPONSE: "Node did not answer", NO_CHANNEL: "Node is on a different channel", RATE_LIMIT_EXCEEDED: "Rate limited by the mesh",
};
/** Human text for a send failure: either { error: Routing_Error } from the packet queue, or an Error. */
export function routingError(e: any): string {
  const name = typeof e?.error === "number" ? Protobuf.Mesh.Routing_Error[e.error] : undefined;
  if (name) return ROUTING_TEXT[name] ?? name;
  return String(e?.message ?? e);
}

/** Browser message for one heard MeshPacket. relayNode = last byte of the node that handed it to us (firmware 2.5+). */
export function packetMessage(p: any, now = Date.now()) {
  const portnum = p.payloadVariant?.case === "decoded" ? p.payloadVariant.value.portnum : undefined;
  return {
    type: "packet", id: p.id, from: p.from, to: p.to, snr: p.rxSnr, rssi: p.rxRssi, hops: packetHops(p),
    relay: p.relayNode || null, mqtt: !!p.viaMqtt, port: portName(portnum), time: now,
  };
}

/**
 * The usable readings in an environment telemetry packet (°C, %, hPa, MΩ), or null when there are none.
 * Protobuf reports a field the sensor doesn't have as 0, so a humidity, pressure or gas value of 0 means "absent",
 * and a temperature of exactly 0 only counts when another sensor value came with it. Impossible values are dropped.
 */
export function environmentReading(m: any) {
  const pick = (v: unknown, lo: number, hi: number) =>
    (typeof v === "number" && Number.isFinite(v) && v >= lo && v <= hi ? Math.round(v * 100) / 100 : null);
  const humidity = pick(m.relativeHumidity, 0.01, 100), pressure = pick(m.barometricPressure, 300, 1100), gasResistance = pick(m.gasResistance, 0.0001, 100_000);
  const others = humidity != null || pressure != null || gasResistance != null;
  const t = pick(m.temperature, -60, 125);
  const temperature = t === 0 && !others ? null : t;
  return temperature == null && !others ? null : { temperature, humidity, pressure, gasResistance };
}

/** A node's role as Meshtastic names it ("CLIENT", "ROUTER_LATE"...), or undefined. */
export function roleName(role: unknown): string | undefined {
  return typeof role === "number" ? Protobuf.Config.Config_DeviceConfig_Role[role] : undefined;
}
/** A hardware model for display ("HELTEC_V3" -> "HELTEC V3"); undefined when unknown or unset. */
export function hwName(model: unknown): string | undefined {
  const raw = typeof model === "number" && model > 0 ? Protobuf.Mesh.HardwareModel[model] : undefined;
  return raw ? raw.replace(/_/g, " ") : undefined;
}
/** Altitude in metres, or undefined when missing or impossible (protobuf sends 0 for "not set", so 0 is treated as unknown). */
export const altitude = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v !== 0 && v > -500 && v < 12_000 ? Math.round(v) : undefined);
const pct1 = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 100 ? Math.round(v * 10) / 10 : undefined);

/** "LONG_FAST" -> "LongFast", the way Meshtastic apps name the primary channel when it has no name. */
export function presetName(preset: number | undefined): string | undefined {
  const raw: string | undefined = preset == null ? undefined : Protobuf.Config.Config_LoRaConfig_ModemPreset[preset];
  return raw ? raw.toLowerCase().split("_").map((w: string) => w[0].toUpperCase() + w.slice(1)).join("") : undefined;
}
export interface ChannelInfo { index: number; name: string; role: "primary" | "secondary"; named: boolean }
/** Display name: the channel's own name, else the preset for the primary channel, else "Channel N". */
export function channelName(index: number, role: "primary" | "secondary", name: string | undefined, preset: string | undefined) {
  return name || (role === "primary" ? preset ?? "Primary" : `Channel ${index}`);
}
export const MAX_CHANNEL = 7;

// ---------- stateful ----------

export const PING_COOLDOWN_MS = 30_000, PING_TIMEOUT_MS = 60_000;
/** How much history a newly opened page gets. */
export const HISTORY = { packets: 200, messages: 100, linkWindowMs: 30 * 60_000 };
const NODE_FLUSH_MS = 5_000;
export class NotConnectedError extends Error { constructor() { super("Radio is not connected right now"); } }

export class MeshState {
  nodes = new Map<number, NodeState>();
  myNode?: number;
  /** This radio's firmware version, from its metadata (kept in history so it shows while the radio is away). */
  firmware?: string;
  private pings = new Map<number, { t0: number; timer: NodeJS.Timeout }>();
  private lastPing = 0;
  private dirty = new Set<number>();
  /** Channels configured on the radio (raw), and the LoRa preset name used for an unnamed primary channel. */
  private rawChannels = new Map<number, { role: "primary" | "secondary"; name?: string }>();
  private preset?: string;
  /** Favorite alerts; set after construction (it reads this state's nodes). */
  alerts?: AlertMonitor;
  /** Latest neighbor report per reporting node: who it hears directly. */
  neighbors = new Map<number, { time: number; interval: number | null; neighbors: { num: number; snr: number | null }[] }>();
  private flushTimer?: NodeJS.Timeout;

  /** Called when the radio reports its node number (used to pick that radio's history). */
  onMyNode?: (num: number) => void;

  constructor(private emit: Emit, private getDevice: () => MeshDevice | undefined, private now = () => Date.now(), private db?: MeshDb) {
    if (db) this.loadFrom(db);
  }

  /** The database in use (if any). */
  get database() { return this.db; }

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
    for (const num of learned.keys()) this.markDirty(num);
    this.flush();
  }

  private loadFrom(db: MeshDb) {
    for (const n of db.loadNodes()) this.nodes.set(n.num, n);
    this.myNode = db.myNode;
    this.firmware = db.getMeta("firmware") ?? this.firmware;
    try {
      const saved = JSON.parse(db.getMeta("channels") ?? "null");
      if (saved) { this.preset = saved.preset; for (const c of saved.channels) this.rawChannels.set(c.index, { role: c.role, name: c.name }); }
    } catch { /* ignore a damaged entry */ }
    for (const r of db.neighborReports(this.now() - globalThis.MeshPaths.NEIGHBOR_MAX_AGE_MS)) {
      this.neighbors.set(r.reporter, { time: r.time, interval: r.interval, neighbors: r.neighbors });
    }
  }

  touch(num: number, patch: Partial<NodeState> = {}) {
    const known = this.nodes.has(num);
    const n = this.nodes.get(num) ?? { num, lastHeard: 0 };
    Object.assign(n, { lastHeard: this.now() }, patch);
    this.nodes.set(num, n);
    this.markDirty(num);
    if (!known) this.alerts?.newNode(num); // after the patch, so the alert can use the node's name when it has one
    else if (patch.name || patch.short) this.alerts?.nodeNamed(num);
    return n;
  }

  /** Node rows are written in batches (every few seconds), not on every packet. */
  private markDirty(num: number) {
    if (!this.db) return;
    this.dirty.add(num);
    this.flushTimer ??= setTimeout(() => this.flush(), NODE_FLUSH_MS);
    this.flushTimer.unref?.();
  }
  /** Write pending node changes now (also called on shutdown). */
  flush() {
    clearTimeout(this.flushTimer); this.flushTimer = undefined;
    if (!this.db || !this.dirty.size) return;
    const list = [...this.dirty].map((n) => this.nodes.get(n)).filter((n): n is NodeState => !!n);
    this.dirty.clear();
    try { this.db.saveNodes(list); } catch (e) { console.error("[db] saving nodes failed", e); }
  }
  private save(what: string, fn: (db: MeshDb) => void) {
    if (!this.db) return;
    try { fn(this.db); } catch (e) { console.error(`[db] saving ${what} failed`, e); }
  }

  /** What a newly opened page needs: nodes plus recent history. */
  snapshot() {
    const base = { me: this.myNode, firmware: this.firmware, nodes: [...this.nodes.values()], channels: this.channels(), ...this.alerts?.snapshot() };
    if (!this.db) return base;
    return {
      ...base,
      packets: this.db.recentPackets(HISTORY.packets).map((p) => ({ type: "packet", ...p })),
      messages: this.db.recentMessages(HISTORY.messages).map((m) => ({ type: "text", ...m })),
      links: this.db.recentLinks(this.now() - HISTORY.linkWindowMs),
      pings: this.db.latestPings(),
      neighbors: this.neighborList(),
    };
  }

  /** Channels for the page's message tabs, by index. */
  channels(): ChannelInfo[] {
    return [...this.rawChannels].sort((a, b) => a[0] - b[0])
      .map(([index, c]) => ({ index, role: c.role, named: !!c.name, name: channelName(index, c.role, c.name, this.preset) }));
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

  private device() { const d = this.getDevice(); if (!d) throw new NotConnectedError(); return d; }

  /** Subscribe to a freshly created device. Events from a device that has since been replaced are ignored. */
  attach(device: MeshDevice) {
    const live = () => this.getDevice() === device;
    const ev = device.events;

    ev.onMyNodeInfo.subscribe((i: any) => {
      if (!live()) return;
      this.myNode = i.myNodeNum;
      this.save("this node", (db) => { db.myNode = i.myNodeNum; });
      this.emit({ type: "me", num: this.myNode });
      this.onMyNode?.(i.myNodeNum >>> 0);
    });

    ev.onChannelPacket.subscribe((c: any) => {
      if (!live()) return;
      const index = Number(c.index ?? 0);
      if (!Number.isInteger(index) || index < 0 || index > MAX_CHANNEL) return;
      if (c.role === Protobuf.Channel.Channel_Role.PRIMARY || c.role === Protobuf.Channel.Channel_Role.SECONDARY) {
        this.rawChannels.set(index, { role: c.role === Protobuf.Channel.Channel_Role.PRIMARY ? "primary" : "secondary", name: c.settings?.name || undefined });
      } else this.rawChannels.delete(index); // disabled
      this.channelsChanged();
    });

    // The radio's own firmware (and model and role, for its node entry), sent once while it sets up
    ev.onDeviceMetadataPacket?.subscribe((p: any) => {
      if (!live()) return;
      const d = p?.data ?? {};
      if (typeof d.firmwareVersion === "string" && d.firmwareVersion && d.firmwareVersion !== this.firmware) {
        this.firmware = d.firmwareVersion;
        this.save("firmware", (db) => db.setMeta("firmware", d.firmwareVersion));
        this.emit({ type: "firmware", firmware: this.firmware });
      }
      if (this.myNode != null) {
        const hw = hwName(d.hwModel), role = roleName(d.role);
        const n = this.nodes.get(this.myNode);
        if (n && ((hw && hw !== n.hw) || (role && role !== n.role))) {
          if (hw) n.hw = hw;
          if (role) n.role = role;
          this.markDirty(this.myNode);
          this.emit({ type: "node", node: n });
        }
      }
    });

    ev.onConfigPacket.subscribe((cfg: any) => {
      if (!live() || cfg?.payloadVariant?.case !== "lora") return;
      const lora = cfg.payloadVariant.value ?? {};
      const preset = lora.usePreset === false ? "Custom" : presetName(lora.modemPreset ?? 0);
      if (preset !== this.preset) { this.preset = preset; this.channelsChanged(); }
    });

    ev.onNodeInfoPacket.subscribe((p: any) => {
      if (!live()) return;
      const n = this.touch(p.num, {
        name: p.user?.longName, short: p.user?.shortName, snr: p.snr, fav: !!p.isFavorite, hopsAway: p.hopsAway,
        ...(p.lastHeard ? { lastHeard: p.lastHeard * 1000 } : {}), // radio's own "last heard", not app start time
        ...(p.user ? { role: roleName(p.user.role), ...(hwName(p.user.hwModel) ? { hw: hwName(p.user.hwModel) } : {}) } : {}),
      });
      if (p.position?.latitudeI) { n.lat = p.position.latitudeI / 1e7; n.lon = p.position.longitudeI / 1e7; const a = altitude(p.position.altitude); if (a !== undefined) n.alt = a; }
      this.emit({ type: "node", node: n });
    });

    ev.onPositionPacket.subscribe((p: any) => {
      if (!live()) return;
      const d = p.data;
      if (!d?.latitudeI) return;
      const a = altitude(d.altitude);
      this.emit({ type: "node", node: this.touch(p.from, { lat: d.latitudeI / 1e7, lon: d.longitudeI / 1e7, ...(a !== undefined ? { alt: a } : {}) }) });
    });

    ev.onTelemetryPacket.subscribe((p: any) => {
      if (!live()) return;
      if (p.data?.variant?.case === "environmentMetrics") {
        const reading = environmentReading(p.data.variant.value ?? {});
        if (reading) this.save("environment telemetry", (db) => db.addEnvironment({ time: this.now(), num: p.from, ...reading }));
        return;
      }
      if (p.data?.variant?.case !== "deviceMetrics") return;
      const m = p.data.variant.value ?? {};
      const time = this.now();
      this.save("telemetry", (db) => db.addTelemetry({ time, num: p.from, battery: m.batteryLevel, voltage: m.voltage,
        channelUtil: m.channelUtilization, airUtilTx: m.airUtilTx, uptime: m.uptimeSeconds }));
      const patch: Partial<NodeState> = {};
      if (m.batteryLevel) patch.battery = m.batteryLevel;
      if (m.voltage) patch.voltage = Math.round(m.voltage * 100) / 100;
      const cu = pct1(m.channelUtilization), at = pct1(m.airUtilTx);
      if (cu !== undefined) patch.channelUtil = cu;
      if (at !== undefined) patch.airUtilTx = at;
      if (Object.keys(patch).length) this.emit({ type: "node", node: this.touch(p.from, patch) });
      if (typeof m.batteryLevel === "number" && m.batteryLevel > 0) this.alerts?.battery(p.from, m.batteryLevel);
      if (typeof m.channelUtilization === "number") this.alerts?.channelUse(p.from, m.channelUtilization);
    });

    ev.onMessagePacket.subscribe((p: any) => {
      if (!live()) return;
      const m = { time: this.now(), from: p.from, to: p.to, channel: p.channel ?? 0, text: String(p.data) };
      this.save("message", (db) => db.addMessage(m));
      this.emit({ type: "text", ...m, id: p.id }); // id lets the page match a later delivery status
      this.alerts?.message(m);
    });

    ev.onMeshPacket.subscribe((p: any) => {
      if (!live()) return;
      const msg = packetMessage(p, this.now());
      this.touch(p.from, msg.hops === 0 ? { snr: p.rxSnr } : {});
      this.alerts?.heard(p.from);
      this.save("packet", (db) => {
        db.addPacket(msg);
        // A hop our radio actually heard: last hop -> us (RF only, not our own packets)
        const hop = msg.mqtt || this.myNode == null || p.from === this.myNode ? null : this.lastHop(msg);
        if (hop != null) db.noteLink(hop, this.myNode!, msg.time, typeof p.rxSnr === "number" && p.rxSnr !== 0 ? p.rxSnr : null);
      });
      this.emit(msg);
    });

    ev.onNeighborInfoPacket.subscribe((p: any) => {
      if (!live()) return;
      const d = p.data ?? {};
      const reporter = (d.nodeId || p.from) >>> 0;
      const report = {
        time: this.now(),
        interval: d.nodeBroadcastIntervalSecs || null,
        neighbors: (d.neighbors ?? [])
          .filter((n: any) => n.nodeId && n.nodeId >>> 0 !== reporter)
          .map((n: any) => ({ num: n.nodeId >>> 0, snr: typeof n.snr === "number" ? Math.round(n.snr * 100) / 100 : null })),
      };
      this.neighbors.set(reporter, report);
      this.save("neighbor report", (db) => db.saveNeighborReport({ reporter, ...report }));
      this.emit({ type: "neighbors", reporter, ...report });
    });

    ev.onTraceRoutePacket.subscribe((p: any) => {
      if (!live()) return;
      const pend = this.pings.get(p.from);
      if (!pend) return;
      clearTimeout(pend.timer); this.pings.delete(p.from);
      const d = p.data;
      const result = { num: p.from, rtt: this.now() - pend.t0, route: d.route ?? [], routeBack: d.routeBack ?? [],
        snrTowards: decodeSnr(d.snrTowards), snrBack: decodeSnr(d.snrBack) };
      this.save("ping", (db) => db.addPing({ time: this.now(), ok: true, ...result }));
      this.emit({ type: "ping", state: "ok", ...result });
    });
  }

  /** The device went away: anything waiting on it fails now instead of timing out later. */
  detach() {
    for (const [num, p] of this.pings) { clearTimeout(p.timer); this.failPing(num, "Radio disconnected before the reply arrived", true); }
    this.pings.clear();
  }

  // ---- actions from the browser ----

  /** @param record store it in history (only for pings that were actually sent) */
  private failPing(num: number, error: string, record = false) {
    if (record) this.save("ping", (db) => db.addPing({ time: this.now(), num, ok: false, error }));
    this.emit({ type: "ping", num, state: "fail", error });
  }

  /** Ping = traceroute: round-trip time plus the actual route there and back. */
  ping(num: number) {
    if (num === this.myNode) return this.failPing(num, "That is this node");
    if (this.pings.has(num)) return;
    const device = this.getDevice();
    if (!device) return this.failPing(num, "Radio is not connected right now");
    const wait = PING_COOLDOWN_MS - (this.now() - this.lastPing);
    if (wait > 0) return this.failPing(num, `Wait ${Math.ceil(wait / 1000)}s: Meshtastic allows one ping every 30s`);
    const t0 = this.lastPing = this.now();
    const timer = setTimeout(() => {
      if (this.pings.get(num)?.t0 === t0) { this.pings.delete(num); this.failPing(num, "No response within 60s", true); }
    }, PING_TIMEOUT_MS);
    this.pings.set(num, { t0, timer });
    this.emit({ type: "ping", num, state: "sending", t0 });
    device.traceRoute(num).catch((e) => {
      const p = this.pings.get(num);
      if (p?.t0 !== t0) return; // already answered or cleared
      clearTimeout(p.timer); this.pings.delete(num); this.failPing(num, routingError(e), true);
    });
  }

  /** Favorites live on the radio, so they sync with the phone app. */
  async setFavorite(num: number, fav: boolean) {
    await this.device().sendPacket(adminU32(fav ? FAVORITE_SET : FAVORITE_REMOVE, num), Protobuf.Portnums.PortNum.ADMIN_APP, "self");
    const n = this.nodes.get(num) ?? { num, lastHeard: 0 };
    n.fav = fav; this.nodes.set(num, n);
    this.markDirty(num);
    this.emit({ type: "node", node: n });
  }

  /**
   * Send a text. Returns once it is queued; the library echoes it back as a message event (with its packet id),
   * and the delivery result follows as {type:"textStatus", id, ok, error?}.
   */
  async sendText(text: string, to?: number, channel = 0) {
    if (!Number.isInteger(channel) || channel < 0 || channel > MAX_CHANNEL) throw new Error(`Channel must be 0 to ${MAX_CHANNEL}`);
    const device = this.device();
    device.sendText(text, to ?? "broadcast", true, channel as any).then(
      (id) => this.emit({ type: "textStatus", id, ok: true }),
      (e) => this.emit({ type: "textStatus", id: e?.id, ok: false, error: routingError(e) }));
  }
}
