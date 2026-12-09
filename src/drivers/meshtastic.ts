// The Meshtastic radio driver: turns MeshDevice events into MeshState updates, and app actions into Meshtastic packets.
import { MeshDevice, Protobuf, Types } from "@meshtastic/core";
import { create } from "@bufbuild/protobuf";
import type { MeshState, NodeState } from "../state.js";
import type { MessagePath } from "../db.js";
import { NotConnectedError, MAX_CHANNEL, checkPatch, tooLong, type Caps, type RadioDriver, type Reply, type RadioSettings, type SettingField } from "./types.js";
import {
  adminU32, FAVORITE_SET, FAVORITE_REMOVE, decodeSnr, routingError, packetMessage, environmentReading,
  roleName, hwName, altitude, presetName, encodeUser, deviceTelemetryRequest, fromRadioDb, packetHops,
} from "./meshtastic-proto.js";

export const PING_COOLDOWN_MS = 30_000, PING_TIMEOUT_MS = 60_000;
/** The longest message text, in bytes: what the Meshtastic apps allow (a packet carries up to 233 bytes of data). */
export const MESHTASTIC_TEXT_MAX = 200;
/** Refreshing: the radio's node list (no airtime), a scan of the mesh, and one node. */
export const REFRESH = {
  resyncTimeoutMs: 120_000,
  scanCooldownMs: 10 * 60_000, scanWindowMs: 2 * 60_000,
  nodeCooldownMs: 60_000, nodeTimeoutMs: 60_000,
};

export class MeshtasticDriver implements RadioDriver {
  readonly kind = "meshtastic" as const;
  readonly caps: Caps = { traffic: true, neighbors: true, ping: true, favorites: true, refresh: true, scan: true, settings: true,
    text: { maxBytes: MESHTASTIC_TEXT_MAX } };
  /** The radio's device and LoRa config as it sent them while connecting (raw protobuf), for the settings form. */
  private cfg: { device?: any; lora?: any; position?: any } = {};
  private pings = new Map<number, { t0: number; timer: NodeJS.Timeout }>();
  private lastPing = 0;
  /** This radio's own User (raw protobuf), needed to ask other nodes for theirs. */
  private myUser?: unknown;
  private resync?: { timer: NodeJS.Timeout; before: number; clearStale: boolean };
  private scan?: { timer: NodeJS.Timeout; added: number };
  /** When the next scan is allowed (ms epoch). */
  scanReadyAt = 0;
  private refreshing = new Map<number, { t0: number; timer: NodeJS.Timeout }>();
  private lastRefresh = new Map<number, number>();
  /**
   * Reply fields of text packets, by "from:id": the library's message event leaves them out, but the whole packet
   * comes just before it (replyId: the packet id of the message answered; emoji: it is a reaction).
   */
  /** What a text's packet said that the decoded message doesn't: what it answers, and how it got here. */
  private textMeta = new Map<string, { replyId?: number; emoji?: number; path?: MessagePath }>();
  /** The reply being sent: the library echoes our own message back while sendText runs. */
  private sending?: Reply;

  constructor(private state: MeshState, private getDevice: () => MeshDevice | undefined) {}

  snapshot() { return { scanReadyAt: this.scanReadyAt }; }

  /** A node the list didn't have yet arrived (counts toward a running scan). */
  nodeAdded() { if (this.scan) this.scan.added++; }

  private device() { const d = this.getDevice(); if (!d) throw new NotConnectedError(); return d; }

  /** Subscribe to a freshly created device. Events from a device that has since been replaced are ignored. */
  attach(device: MeshDevice) {
    const s = this.state;
    const live = () => this.getDevice() === device;
    const ev = device.events;

    // A second "configured" after a node-list refresh (the first one belongs to connecting)
    ev.onDeviceStatus.subscribe((st: Types.DeviceStatusEnum) => {
      if (live() && st === Types.DeviceStatusEnum.DeviceConfigured && this.resync) this.finishResync();
    });

    ev.onMyNodeInfo.subscribe((i: any) => { if (live()) s.setMyNode(i.myNodeNum); });

    ev.onChannelPacket.subscribe((c: any) => {
      if (!live()) return;
      const index = Number(c.index ?? 0);
      if (!Number.isInteger(index) || index < 0 || index > MAX_CHANNEL) return;
      const R = Protobuf.Channel.Channel_Role;
      if (c.role === R.PRIMARY || c.role === R.SECONDARY) {
        s.setChannel(index, { role: c.role === R.PRIMARY ? "primary" : "secondary", name: c.settings?.name || undefined });
      } else s.setChannel(index, null); // disabled
    });

    // The radio's own firmware (and model and role, for its node entry), sent once while it sets up
    ev.onDeviceMetadataPacket?.subscribe((p: any) => {
      if (!live()) return;
      const d = p?.data ?? {};
      if (typeof d.firmwareVersion === "string" && d.firmwareVersion) s.setFirmware(d.firmwareVersion);
      s.updateOwn({ hw: hwName(d.hwModel), role: roleName(d.role) });
    });

    ev.onConfigPacket.subscribe((cfg: any) => {
      if (!live()) return;
      const kind = cfg?.payloadVariant?.case;
      if (kind === "device") { this.cfg.device = cfg.payloadVariant.value ?? {}; this.settingsChanged(); }
      if (kind === "position") { this.cfg.position = cfg.payloadVariant.value ?? {}; this.settingsChanged(); }
      if (kind !== "lora") return;
      const lora = this.cfg.lora = cfg.payloadVariant.value ?? {};
      s.setPreset(lora.usePreset === false ? "Custom" : presetName(lora.modemPreset ?? 0));
      this.settingsChanged();
    });

    ev.onNodeInfoPacket.subscribe((p: any) => {
      if (!live()) return;
      if (p.num === s.myNode && p.user) { this.myUser = p.user; this.settingsChanged(); }
      const n = s.touch(p.num, {
        name: p.user?.longName, short: p.user?.shortName, snr: p.snr, fav: !!p.isFavorite, hopsAway: p.hopsAway,
        // the radio's own "last heard", not app start time (unless this app heard it more recently)
        ...(p.lastHeard ? { lastHeard: Math.max(p.lastHeard * 1000, s.nodes.get(p.num)?.lastHeard ?? 0) } : {}),
        ...(p.user ? { role: roleName(p.user.role), ...(hwName(p.user.hwModel) ? { hw: hwName(p.user.hwModel) } : {}) } : {}),
      });
      if (p.position?.latitudeI) { n.lat = p.position.latitudeI / 1e7; n.lon = p.position.longitudeI / 1e7; const a = altitude(p.position.altitude); if (a !== undefined) n.alt = a; }
      s.emit({ type: "node", node: n });
    });

    ev.onPositionPacket.subscribe((p: any) => {
      if (!live()) return;
      const stored = fromRadioDb(p);
      if (!stored) this.refreshAnswered(p.from);
      const d = p.data;
      if (!d?.latitudeI) return;
      const a = altitude(d.altitude);
      s.emit({ type: "node", node: s.touch(p.from, { lat: d.latitudeI / 1e7, lon: d.longitudeI / 1e7, ...(a !== undefined ? { alt: a } : {}) }, !stored) });
    });

    // A node's name and details heard over the mesh (NodeInfo packet), e.g. the answer to a refresh or scan
    ev.onUserPacket?.subscribe((p: any) => {
      if (!live() || fromRadioDb(p)) return; // stored users already came with onNodeInfoPacket
      const u = p.data ?? {};
      if (p.from === s.myNode) { this.myUser = u; this.settingsChanged(); }
      const patch: Partial<NodeState> = {};
      if (u.longName) patch.name = u.longName;
      if (u.shortName) patch.short = u.shortName;
      const role = roleName(u.role), hw = hwName(u.hwModel);
      if (role) patch.role = role;
      if (hw) patch.hw = hw;
      s.emit({ type: "node", node: s.touch(p.from, patch) });
      this.refreshAnswered(p.from);
    });

    ev.onTelemetryPacket.subscribe((p: any) => {
      if (!live()) return;
      this.refreshAnswered(p.from);
      if (p.data?.variant?.case === "environmentMetrics") {
        const reading = environmentReading(p.data.variant.value ?? {});
        if (reading) s.recordEnvironment(p.from, reading);
        return;
      }
      if (p.data?.variant?.case !== "deviceMetrics") return;
      const m = p.data.variant.value ?? {};
      s.recordTelemetry(p.from, { battery: m.batteryLevel, voltage: m.voltage, channelUtil: m.channelUtilization, airUtilTx: m.airUtilTx, uptime: m.uptimeSeconds });
    });

    ev.onMessagePacket.subscribe((p: any) => {
      if (!live()) return;
      const key = `${p.from >>> 0}:${p.id >>> 0}`, meta = this.textMeta.get(key);
      this.textMeta.delete(key);
      const own = p.from === s.myNode ? this.sending : undefined;
      const replyTo = own?.mid ?? (meta?.replyId ? s.messageByPktId(meta.replyId)?.mid : undefined);
      const reaction = replyTo != null && (own ? own.reaction : !!meta?.emoji);
      s.recordMessage({ from: p.from, to: p.to, channel: p.channel ?? 0, text: String(p.data), ...(p.id ? { pktId: p.id >>> 0 } : {}),
        ...(replyTo != null ? { replyTo } : {}), ...(reaction ? { reaction } : {}), ...(meta?.path ? { path: meta.path } : {}) }, p.id);
    });

    ev.onMeshPacket.subscribe((p: any) => {
      if (!live()) return;
      const d = p.payloadVariant?.case === "decoded" ? p.payloadVariant.value : undefined;
      if (d?.portnum === Protobuf.Portnums.PortNum.TEXT_MESSAGE_APP && (d.replyId || d.emoji || p.from !== s.myNode)) {
        this.textMeta.set(`${p.from >>> 0}:${p.id >>> 0}`, { replyId: d.replyId >>> 0, emoji: d.emoji,
          ...(p.from !== s.myNode ? { path: this.arrived(p) } : {}) });
        if (this.textMeta.size > 200) this.textMeta.delete(this.textMeta.keys().next().value!);
      }
      s.recordPacket(packetMessage(p, s.now()), p.rxSnr);
    });

    ev.onNeighborInfoPacket.subscribe((p: any) => {
      if (!live()) return;
      const d = p.data ?? {};
      const reporter = (d.nodeId || p.from) >>> 0;
      s.recordNeighborReport(reporter, {
        time: s.now(),
        interval: d.nodeBroadcastIntervalSecs || null,
        neighbors: (d.neighbors ?? [])
          .filter((n: any) => n.nodeId && n.nodeId >>> 0 !== reporter)
          .map((n: any) => ({ num: n.nodeId >>> 0, snr: typeof n.snr === "number" ? Math.round(n.snr * 100) / 100 : null })),
      });
    });

    ev.onTraceRoutePacket.subscribe((p: any) => {
      if (!live()) return;
      const pend = this.pings.get(p.from);
      if (!pend) return;
      clearTimeout(pend.timer); this.pings.delete(p.from);
      const d = p.data;
      const result = { num: p.from, rtt: s.now() - pend.t0, route: d.route ?? [], routeBack: d.routeBack ?? [],
        snrTowards: decodeSnr(d.snrTowards), snrBack: decodeSnr(d.snrBack) };
      s.save("ping", (db) => db.addPing({ time: s.now(), ok: true, ...result }));
      s.emit({ type: "ping", state: "ok", ...result });
    });
  }

  detach() {
    const s = this.state;
    this.cfg = {};
    for (const [num, p] of this.pings) { clearTimeout(p.timer); this.failPing(num, "Radio disconnected before the reply arrived", true); }
    this.pings.clear();
    for (const [num, r] of this.refreshing) { clearTimeout(r.timer); s.emit({ type: "nodeRefresh", num, state: "fail", error: "Radio disconnected before the reply arrived" }); }
    this.refreshing.clear();
    if (this.resync) { clearTimeout(this.resync.timer); this.resync = undefined; s.emit({ type: "nodesRefresh", state: "fail", error: "Radio disconnected during the refresh" }); }
    if (this.scan) { clearTimeout(this.scan.timer); this.scan = undefined; s.emit({ type: "scan", state: "fail", error: "Radio disconnected during the scan", readyAt: this.scanReadyAt }); }
  }

  forget(nums: number[]) {
    for (const num of nums) {
      this.lastRefresh.delete(num);
      const p = this.pings.get(num); if (p) { clearTimeout(p.timer); this.pings.delete(num); }
      const r = this.refreshing.get(num); if (r) { clearTimeout(r.timer); this.refreshing.delete(num); }
    }
  }

  // ---- actions ----

  /** @param record store it in history (only for pings that were actually sent) */
  /**
   * How a text got here: hops (hop start minus hops left), the node our radio heard it from (firmware 2.6+ names only the
   * last byte of its number: the node when exactly one known node ends with it), the signal, and whether it came over MQTT.
   */
  private arrived(p: any): MessagePath {
    const hops = packetHops(p), relay = Number(p.relayNode) & 0xff, path: MessagePath = { hops };
    if (relay) {
      const match = [...this.state.nodes.keys()].filter((n) => (n & 0xff) === relay && n !== this.state.myNode);
      path.relay = { id: relay.toString(16).padStart(2, "0"), ...(match.length === 1 ? { num: match[0] } : {}) };
    }
    if (typeof p.rxSnr === "number" && p.rxSnr !== 0) path.snr = p.rxSnr;
    if (typeof p.rxRssi === "number" && p.rxRssi !== 0) path.rssi = p.rxRssi;
    if (p.viaMqtt) path.mqtt = true;
    return path;
  }

  private failPing(num: number, error: string, record = false) {
    if (record) this.state.save("ping", (db) => db.addPing({ time: this.state.now(), num, ok: false, error }));
    this.state.emit({ type: "ping", num, state: "fail", error });
  }

  /** Ping = traceroute: round-trip time plus the actual route there and back. */
  ping(num: number) {
    const s = this.state;
    if (num === s.myNode) return this.failPing(num, "That is this node");
    if (this.pings.has(num)) return;
    const device = this.getDevice();
    if (!device) return this.failPing(num, "Radio is not connected right now");
    const wait = PING_COOLDOWN_MS - (s.now() - this.lastPing);
    if (wait > 0) return this.failPing(num, `Wait ${Math.ceil(wait / 1000)}s: Meshtastic allows one ping every 30s`);
    const t0 = this.lastPing = s.now();
    const timer = setTimeout(() => {
      if (this.pings.get(num)?.t0 === t0) { this.pings.delete(num); this.failPing(num, "No response within 60s", true); }
    }, PING_TIMEOUT_MS);
    this.pings.set(num, { t0, timer });
    s.emit({ type: "ping", num, state: "sending", t0 });
    device.traceRoute(num).catch((e) => {
      const p = this.pings.get(num);
      if (p?.t0 !== t0) return; // already answered or cleared
      clearTimeout(p.timer); this.pings.delete(num); this.failPing(num, routingError(e), true);
    });
  }

  /** Favorites live on the radio, so they sync with the phone app. */
  async setFavorite(num: number, fav: boolean) {
    await this.device().sendPacket(adminU32(fav ? FAVORITE_SET : FAVORITE_REMOVE, num), Protobuf.Portnums.PortNum.ADMIN_APP, "self");
    this.state.setFav(num, fav);
  }

  /**
   * Send a text. Returns once it is queued; the library echoes it back as a message event (with its packet id),
   * and the delivery result follows as {type:"textStatus", id, ok, error?}.
   */
  async sendText(text: string, to: number | undefined, channel: number, reply?: Reply) {
    const long = tooLong("Meshtastic", Buffer.byteLength(text, "utf8"), MESHTASTIC_TEXT_MAX);
    if (long) throw new Error(long);
    const device = this.device();
    // A reply names the packet it answers (a message saved before replies were kept has no packet id: sent plain,
    // linked only here). The library echoes the message back before sendText's first await, so `sending` is seen there.
    this.sending = reply;
    let sent: Promise<number>;
    try { sent = device.sendText(text, to ?? "broadcast", true, channel as any, reply?.pktId, reply?.pktId != null && reply.reaction ? 1 : undefined); }
    finally { this.sending = undefined; }
    sent.then(
      (id) => this.state.emit({ type: "textStatus", id, ok: true }),
      (e) => this.state.emit({ type: "textStatus", id: e?.id, ok: false, error: routingError(e) }));
  }

  /**
   * Ask the radio to send its whole node list again (no airtime: this stays between the app and the radio).
   * Progress goes out as {type:"nodesRefresh", state:"running" | "done" | "fail"}.
   * @param clearStale afterwards, clear nodes not heard for `staleDays` (and their saved history)
   */
  refreshNodes(clearStale: boolean) {
    if (this.resync) return;
    const s = this.state, device = this.device();
    const timer = setTimeout(() => {
      if (this.resync?.timer !== timer) return;
      this.resync = undefined;
      s.emit({ type: "nodesRefresh", state: "fail", error: `The radio did not send its node list within ${REFRESH.resyncTimeoutMs / 1000}s` });
    }, REFRESH.resyncTimeoutMs);
    this.resync = { timer, before: s.nodes.size, clearStale };
    s.emit({ type: "nodesRefresh", state: "running" });
    // Like connecting: configure() settles late (or never), so "configured" is what says it is done
    device.configure().catch((e) => {
      if (this.resync?.timer !== timer) return;
      clearTimeout(timer); this.resync = undefined;
      s.emit({ type: "nodesRefresh", state: "fail", error: routingError(e) });
    });
  }

  private finishResync() {
    const s = this.state, r = this.resync!;
    clearTimeout(r.timer); this.resync = undefined;
    const added = Math.max(0, s.nodes.size - r.before);
    const removed = r.clearStale ? s.clearStale() : [];
    s.flush();
    s.emit({ type: "nodesRefresh", state: "done", nodes: s.nodes.size, added, removed: removed.length });
  }

  // ---- settings ----

  private settingsChanged() { const st = this.settings(); if (st) this.state.emit({ type: "settings", settings: st }); }

  /** Owner, device and LoRa settings as form fields; null until the radio has sent its LoRa config. */
  settings(): RadioSettings | null {
    const d = this.cfg.device, l = this.cfg.lora, u = this.myUser as any;
    if (!l) return null;
    const C = Protobuf.Config, fields: SettingField[] = [];
    if (u) fields.push(
      { key: "owner.longName", section: "Owner", label: "Long name", type: "text", value: u.longName ?? "", maxBytes: 39 },
      { key: "owner.shortName", section: "Owner", label: "Short name", type: "text", value: u.shortName ?? "", maxBytes: 4, help: "Shown on the map and in other nodes' lists" });
    if (d) fields.push(
      { key: "device.role", section: "Device", label: "Role", type: "select", value: d.role ?? 0, restart: true,
        options: enumOptions(C.Config_DeviceConfig_Role, d.role ?? 0, ["ROUTER_CLIENT"], words),
        help: "Client suits most radios. Router and repeater roles are for well-placed nodes that relay for others" },
      { key: "device.rebroadcastMode", section: "Device", label: "Rebroadcast", type: "select", value: d.rebroadcastMode ?? 0, restart: true,
        options: enumOptions(C.Config_DeviceConfig_RebroadcastMode, d.rebroadcastMode ?? 0, [], words) },
      { key: "device.nodeInfoBroadcastSecs", section: "Device", label: "Node info every", type: "number", value: d.nodeInfoBroadcastSecs ?? 0,
        min: 0, max: 7 * 86400, unit: "s", help: "How often it announces its name. 0: the default (3 hours); at least 3600" });
    fields.push(
      { key: "lora.region", section: "LoRa", label: "Region", type: "select", value: l.region ?? 0, restart: true,
        options: enumOptions(C.Config_LoRaConfig_RegionCode, l.region ?? 0, ["UNSET"], (k) => k.replace(/_/g, " ")),
        help: "Must match your country's rules" },
      { key: "lora.modemPreset", section: "LoRa", label: "Preset", type: "select", value: l.modemPreset ?? 0, restart: true,
        options: enumOptions(C.Config_LoRaConfig_ModemPreset, l.modemPreset ?? 0, [], (k) => presetName(C.Config_LoRaConfig_ModemPreset[k as any] as any) ?? k),
        help: l.usePreset === false ? "This radio uses custom radio settings: picking a preset switches it back to presets" : "Every node in a mesh must use the same preset" },
      { key: "lora.hopLimit", section: "LoRa", label: "Hop limit", type: "number", value: l.hopLimit ?? 3, min: 1, max: 7, restart: true,
        help: "How many times other nodes pass your messages on" },
      { key: "lora.txPower", section: "LoRa", label: "TX power", type: "number", value: l.txPower ?? 0, min: 0, max: 30, unit: "dBm", restart: true,
        help: "0: the most the radio's region allows" },
      { key: "lora.txEnabled", section: "LoRa", label: "Transmit", type: "bool", value: l.txEnabled !== false, restart: true,
        help: "Off: the radio only listens" });
    const pos = this.cfg.position, me = this.state.myNode == null ? undefined : this.state.nodes.get(this.state.myNode);
    if (pos) fields.push(
      { key: "position.fixed", section: "Fixed position", label: "Use a fixed position", type: "bool", value: !!pos.fixedPosition,
        help: "On: the radio sends the position below instead of its GPS's (for a radio without GPS, or one that stays put)" },
      { key: "position.lat", section: "Fixed position", label: "Latitude", type: "number", value: me?.lat ?? 0, min: -90, max: 90, step: 0.000001 },
      { key: "position.lon", section: "Fixed position", label: "Longitude", type: "number", value: me?.lon ?? 0, min: -180, max: 180, step: 0.000001 });
    return { fields };
  }

  /**
   * Change owner, device and LoRa settings: only the parts that changed go to the radio, in one edit (it applies them
   * together, and restarts for device and LoRa changes; the link reconnects on its own).
   */
  async saveSettings(patch: Record<string, unknown>) {
    const device = this.device(), s = this.state, now = this.settings();
    if (!now) throw new Error("The radio hasn't sent its settings yet; try again in a moment");
    const p = checkPatch(now.fields, patch);
    const part = (prefix: string) => Object.fromEntries(Object.entries(p).filter(([k]) => k.startsWith(prefix + ".")).map(([k, v]) => [k.slice(prefix.length + 1), v]));
    const owner = part("owner"), dev = part("device"), lora = part("lora"), pos = part("position");
    if (dev.nodeInfoBroadcastSecs != null && dev.nodeInfoBroadcastSecs !== 0 && (dev.nodeInfoBroadcastSecs as number) < 3600)
      throw new Error("Node info every: 0 (the default) or at least 3600 s");
    if (lora.modemPreset != null) lora.usePreset = true;
    const user = Object.keys(owner).length ? create(Protobuf.Mesh.UserSchema, { ...(this.myUser as any), ...owner }) : undefined;
    const config = (kind: "device" | "lora", change: Record<string, unknown>) =>
      Object.keys(change).length ? create(Protobuf.Config.ConfigSchema, { payloadVariant: { case: kind, value: { ...this.cfg[kind], ...change } } } as any) : undefined;
    const devCfg = config("device", dev), loraCfg = config("lora", lora);
    // A fixed position: set (it also turns the radio's fixed position on), or taken away (back to its GPS)
    const field = (k: string) => now.fields.find((f) => f.key === k)?.value as any;
    const fixed = Object.keys(pos).length ? (pos.fixed as boolean | undefined) ?? (("lat" in pos || "lon" in pos) ? true : field("position.fixed")) : undefined;
    const lat = (pos.lat as number | undefined) ?? field("position.lat"), lon = (pos.lon as number | undefined) ?? field("position.lon");
    if (fixed && !lat && !lon) throw new Error("Fixed position: enter a latitude and longitude (or use this browser's location)");
    const d = device as any;
    if (user || devCfg || loraCfg) {
      try {
        await d.beginEditSettings();
        if (user) await device.setOwner(user);
        if (devCfg) await device.setConfig(devCfg);
        if (loraCfg) await device.setConfig(loraCfg);
      } catch (e) {
        throw new Error(routingError(e));
      }
      try { await device.commitEditSettings(); } catch (e) {
        // It may have applied them and restarted before saying so
        throw new Error(`${routingError(e)}. The radio may have restarted with the new settings: check them once it reconnects`);
      }
    }
    if (fixed !== undefined) {
      try {
        if (fixed) await d.setFixedPosition(lat, lon);
        else if (field("position.fixed")) await d.removeFixedPosition();
      } catch (e) {
        throw new Error(`Fixed position: ${routingError(e)}`);
      }
      this.cfg.position = { ...this.cfg.position, fixedPosition: fixed };
      if (fixed && s.myNode != null) s.emit({ type: "node", node: s.touch(s.myNode, { lat, lon }, false) });
    }
    if (user) {
      this.myUser = user;
      if (s.myNode != null) s.emit({ type: "node", node: s.touch(s.myNode, { name: user.longName, short: user.shortName }) });
    }
    if (devCfg) this.cfg.device = devCfg.payloadVariant.value;
    if (loraCfg) {
      const l = this.cfg.lora = loraCfg.payloadVariant.value as any;
      s.setPreset(l.usePreset === false ? "Custom" : presetName(l.modemPreset ?? 0));
    }
    this.settingsChanged();
  }

  /** This radio's own User, needed for NodeInfo requests (an empty one would wipe our name and key on other nodes). */
  private ownUser() {
    if (!this.myUser) throw new Error("This radio hasn't sent its own details yet; try again in a moment");
    return this.myUser;
  }

  /**
   * Ask nodes on the mesh to announce themselves: broadcast our NodeInfo asking for replies. Mostly nodes that hear
   * this radio directly answer (the firmware limits replies). Costs airtime, so once every 10 minutes.
   * New nodes appear as they answer; after a short wait {type:"scan", state:"done", added} says how many were new.
   */
  scanNodes() {
    const s = this.state, device = this.device();
    const wait = this.scanReadyAt - s.now();
    if (wait > 0) throw new Error(`Wait ${Math.ceil(wait / 60_000)} min: one scan every ${REFRESH.scanCooldownMs / 60_000} minutes`);
    const payload = encodeUser(this.ownUser());
    this.scanReadyAt = s.now() + REFRESH.scanCooldownMs;
    if (this.scan) clearTimeout(this.scan.timer);
    const scan: { timer: NodeJS.Timeout; added: number } = {
      added: 0,
      timer: setTimeout(() => {
        if (this.scan !== scan) return;
        this.scan = undefined;
        s.emit({ type: "scan", state: "done", added: scan.added, readyAt: this.scanReadyAt });
      }, REFRESH.scanWindowMs),
    };
    this.scan = scan;
    s.emit({ type: "scan", state: "sent", readyAt: this.scanReadyAt });
    device.sendPacket(payload, Protobuf.Portnums.PortNum.NODEINFO_APP, "broadcast", 0, false, true).catch((e) => {
      // No acknowledgement for a broadcast is normal; only a failure to send at all ends the scan
      if (this.scan !== scan || !(e instanceof Error)) return;
      clearTimeout(scan.timer); this.scan = undefined;
      s.emit({ type: "scan", state: "fail", error: routingError(e), readyAt: this.scanReadyAt });
    });
  }

  /**
   * Ask one node for its details, position and device telemetry. Any answer from it counts:
   * {type:"nodeRefresh", num, state:"sending" | "ok" | "fail"}.
   */
  refreshNode(num: number) {
    const s = this.state;
    if (num === s.myNode) throw new Error("That is this node");
    if (this.refreshing.has(num)) return;
    const device = this.device();
    const wait = (this.lastRefresh.get(num) ?? -Infinity) + REFRESH.nodeCooldownMs - s.now();
    if (wait > 0) throw new Error(`Wait ${Math.ceil(wait / 1000)}s before refreshing this node again`);
    const user = encodeUser(this.ownUser());
    const t0 = s.now();
    this.lastRefresh.set(num, t0);
    const timer = setTimeout(() => {
      if (this.refreshing.get(num)?.t0 !== t0) return;
      this.refreshing.delete(num);
      s.emit({ type: "nodeRefresh", num, state: "fail", error: `No response within ${REFRESH.nodeTimeoutMs / 1000}s` });
    }, REFRESH.nodeTimeoutMs);
    this.refreshing.set(num, { t0, timer });
    s.emit({ type: "nodeRefresh", num, state: "sending", readyAt: t0 + REFRESH.nodeCooldownMs });
    const failed = (e: unknown) => {
      if (this.refreshing.get(num)?.t0 !== t0) return; // already answered, or another failure came first
      clearTimeout(timer); this.refreshing.delete(num);
      s.emit({ type: "nodeRefresh", num, state: "fail", error: routingError(e) });
    };
    const P = Protobuf.Portnums.PortNum;
    device.sendPacket(user, P.NODEINFO_APP, num).catch(failed);
    device.requestPosition(num).catch(failed);
    device.sendPacket(deviceTelemetryRequest(), P.TELEMETRY_APP, num).catch(failed);
  }

  /** A packet from `num` arrived: a refresh waiting on it is answered. */
  private refreshAnswered(num: number) {
    const r = this.refreshing.get(num);
    if (!r) return;
    clearTimeout(r.timer); this.refreshing.delete(num);
    this.state.emit({ type: "nodeRefresh", num, state: "ok", time: this.state.now() });
  }
}

/** "CLIENT_MUTE" -> "Client mute". */
const words = (k: string) => k.charAt(0) + k.slice(1).toLowerCase().replace(/_/g, " ");
/**
 * A protobuf enum's values as choices, without the ones listed as hidden (deprecated or unset) unless the radio has
 * one of them now.
 */
function enumOptions(e: Record<string, string | number>, current: number, hidden: string[], label: (key: string) => string) {
  return Object.entries(e).filter(([k, v]) => typeof v === "number" && (!hidden.includes(k) || v === current))
    .map(([k, v]) => ({ value: v as number, label: label(k) }));
}
