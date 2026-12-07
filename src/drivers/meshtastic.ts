// The Meshtastic radio driver: turns MeshDevice events into MeshState updates, and app actions into Meshtastic packets.
import { MeshDevice, Protobuf, Types } from "@meshtastic/core";
import type { MeshState, NodeState } from "../state.js";
import type { MessagePath } from "../db.js";
import { NotConnectedError, MAX_CHANNEL, type Caps, type RadioDriver, type Reply } from "./types.js";
import {
  adminU32, FAVORITE_SET, FAVORITE_REMOVE, decodeSnr, routingError, packetMessage, environmentReading,
  roleName, hwName, altitude, presetName, encodeUser, deviceTelemetryRequest, fromRadioDb, packetHops,
} from "./meshtastic-proto.js";

export const PING_COOLDOWN_MS = 30_000, PING_TIMEOUT_MS = 60_000;
/** Refreshing: the radio's node list (no airtime), a scan of the mesh, and one node. */
export const REFRESH = {
  resyncTimeoutMs: 120_000,
  scanCooldownMs: 10 * 60_000, scanWindowMs: 2 * 60_000,
  nodeCooldownMs: 60_000, nodeTimeoutMs: 60_000,
};

export class MeshtasticDriver implements RadioDriver {
  readonly kind = "meshtastic" as const;
  readonly caps: Caps = { traffic: true, neighbors: true, ping: true, favorites: true, refresh: true, scan: true };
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
      if (!live() || cfg?.payloadVariant?.case !== "lora") return;
      const lora = cfg.payloadVariant.value ?? {};
      s.setPreset(lora.usePreset === false ? "Custom" : presetName(lora.modemPreset ?? 0));
    });

    ev.onNodeInfoPacket.subscribe((p: any) => {
      if (!live()) return;
      if (p.num === s.myNode && p.user) this.myUser = p.user;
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
      if (p.from === s.myNode) this.myUser = u;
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
