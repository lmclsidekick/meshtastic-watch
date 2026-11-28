// Bridge: Meshtastic node (TCP or serial) -> WebSocket -> browser UI.
// Usage: npm start -- tcp 192.168.1.50  |  npm start -- serial /dev/ttyACM0  |  npm start -- ble [name]
import express from "express";
import { createServer } from "http";
import { WebSocketServer, WebSocket } from "ws";
import { MeshDevice, Protobuf } from "@meshtastic/core";
import { TransportNode } from "@meshtastic/transport-node";
import { TransportNodeSerial } from "@meshtastic/transport-node-serial";
import { TransportNodeBle } from "./transport-ble.js";

const [mode = "tcp", targetArg] = process.argv.slice(2);
const target = targetArg ?? (mode === "ble" ? "" : "meshtastic.local");
const PORT = Number(process.env.PORT ?? 3000);

type NodeState = { num: number; name?: string; short?: string; lat?: number; lon?: number; snr?: number; lastHeard: number; battery?: number; fav?: boolean; hopsAway?: number };
const nodes = new Map<number, NodeState>();
let myNode: number | undefined;
const touch = (num: number, patch: Partial<NodeState> = {}) => {
  const n = nodes.get(num) ?? { num, lastHeard: 0 };
  Object.assign(n, { lastHeard: Date.now() }, patch);
  nodes.set(num, n);
  return n;
};

const app = express();
app.use(express.static("public"));
const server = createServer(app);
const wss = new WebSocketServer({ server });
const broadcast = (msg: unknown) => {
  const s = JSON.stringify(msg);
  wss.clients.forEach((c) => c.readyState === WebSocket.OPEN && c.send(s));
};

const transport =
  mode === "serial" ? await TransportNodeSerial.create(target)
  : mode === "ble" ? await TransportNodeBle.create(target)
  : await TransportNode.create(target);
const device = new MeshDevice(transport);

device.events.onMyNodeInfo.subscribe((i: any) => {
  myNode = i.myNodeNum;
  broadcast({ type: "me", num: myNode });
});

device.events.onNodeInfoPacket.subscribe((p: any) => {
  const n = touch(p.num, {
    name: p.user?.longName, short: p.user?.shortName, snr: p.snr, fav: !!p.isFavorite, hopsAway: p.hopsAway,
    ...(p.lastHeard ? { lastHeard: p.lastHeard * 1000 } : {}), // radio's own "last heard", not app start time
  });
  if (p.position?.latitudeI) { n.lat = p.position.latitudeI / 1e7; n.lon = p.position.longitudeI / 1e7; }
  broadcast({ type: "node", node: n });
});

device.events.onPositionPacket.subscribe((p: any) => {
  const d = p.data;
  if (!d?.latitudeI) return;
  broadcast({ type: "node", node: touch(p.from, { lat: d.latitudeI / 1e7, lon: d.longitudeI / 1e7 }) });
});

device.events.onTelemetryPacket?.subscribe((p: any) => {
  const lvl = p.data?.variant?.value?.batteryLevel;
  if (lvl) broadcast({ type: "node", node: touch(p.from, { battery: lvl }) });
});

device.events.onMessagePacket.subscribe((p: any) =>
  broadcast({ type: "text", from: p.from, to: p.to, channel: p.channel, text: p.data, time: Date.now() }));

// Every packet heard -> traffic line on the map
// relayNode = last byte of the node that handed this packet to us (firmware 2.5+); hops null = old firmware.
device.events.onMeshPacket.subscribe((p: any) => {
  const hops = p.hopStart ? p.hopStart - p.hopLimit : null;
  touch(p.from, hops === 0 ? { snr: p.rxSnr } : {});
  const portnum = p.payloadVariant?.case === "decoded" ? p.payloadVariant.value.portnum : undefined;
  broadcast({
    type: "packet", id: p.id, from: p.from, to: p.to, snr: p.rxSnr, rssi: p.rxRssi, hops,
    relay: p.relayNode || null, mqtt: !!p.viaMqtt,
    port: portnum === undefined ? "ENCRYPTED" : (Protobuf.Portnums.PortNum[portnum] ?? String(portnum)),
    time: Date.now(),
  });
});

// ---- Ping (traceroute): round-trip time plus the actual route there and back ----
const PING_COOLDOWN = 30_000, PING_TIMEOUT = 60_000;
const pings = new Map<number, { t0: number; timer: NodeJS.Timeout }>();
let lastPing = 0;
const failPing = (num: number, error: string) => broadcast({ type: "ping", num, state: "fail", error });
const routingError = (e: any) => {
  const name = Protobuf.Mesh.Routing_Error[e?.error] ?? String(e?.message ?? e);
  return ({ TIMEOUT: "No response", MAX_RETRANSMIT: "No response after retries", NO_ROUTE: "No route to node",
    NO_RESPONSE: "Node did not answer", NO_CHANNEL: "Node is on a different channel", RATE_LIMIT_EXCEEDED: "Rate limited by the mesh" } as Record<string, string>)[name] ?? name;
};
function ping(num: number) {
  if (num === myNode) return failPing(num, "That is this node");
  if (pings.has(num)) return;
  const wait = PING_COOLDOWN - (Date.now() - lastPing);
  if (wait > 0) return failPing(num, `Wait ${Math.ceil(wait / 1000)}s: Meshtastic allows one ping every 30s`);
  const t0 = lastPing = Date.now();
  const timer = setTimeout(() => { if (pings.get(num)?.t0 === t0) { pings.delete(num); failPing(num, "No response within 60s"); } }, PING_TIMEOUT);
  pings.set(num, { t0, timer });
  broadcast({ type: "ping", num, state: "sending", t0 });
  device.traceRoute(num).catch((e) => {
    const p = pings.get(num);
    if (p?.t0 !== t0) return; // already answered
    clearTimeout(p.timer); pings.delete(num); failPing(num, routingError(e));
  });
}
device.events.onTraceRoutePacket.subscribe((p: any) => {
  const pend = pings.get(p.from);
  if (!pend) return;
  clearTimeout(pend.timer); pings.delete(p.from);
  const snr = (a: number[] = []) => a.map((v) => (v === -128 ? null : v / 4)); // radio sends dB x4, -128 = unknown
  const d = p.data;
  broadcast({ type: "ping", num: p.from, state: "ok", rtt: Date.now() - pend.t0,
    route: d.route ?? [], routeBack: d.routeBack ?? [], snrTowards: snr(d.snrTowards), snrBack: snr(d.snrBack) });
});

// ---- Favorites: stored on the radio (AdminMessage set_favorite_node=39 / remove_favorite_node=40) ----
const varint = (v: number) => { const b: number[] = []; v >>>= 0; while (v > 0x7f) { b.push((v & 0x7f) | 0x80); v >>>= 7; } b.push(v); return b; };
const adminU32 = (field: number, v: number) => new Uint8Array([...varint(field << 3), ...varint(v)]);
async function setFavorite(num: number, fav: boolean) {
  await device.sendPacket(adminU32(fav ? 39 : 40, num), Protobuf.Portnums.PortNum.ADMIN_APP, "self");
  const n = nodes.get(num) ?? { num, lastHeard: 0 };
  n.fav = fav; nodes.set(num, n);
  broadcast({ type: "node", node: n });
}

wss.on("connection", (ws) => {
  ws.send(JSON.stringify({ type: "snapshot", me: myNode, nodes: [...nodes.values()] }));
  ws.on("message", async (raw) => {
    try {
      const m = JSON.parse(raw.toString());
      if (m.type === "send" && m.text) await device.sendText(m.text, m.to || "broadcast", true, m.channel ?? 0);
      else if (m.type === "ping" && Number.isInteger(m.num)) ping(m.num >>> 0);
      else if (m.type === "favorite" && Number.isInteger(m.num)) {
        try { await setFavorite(m.num >>> 0, !!m.fav); }
        catch (e) { ws.send(JSON.stringify({ type: "error", text: "Could not update favorite on the radio: " + routingError(e) })); }
      }
    } catch (e) { console.error("request failed", e); }
  });
});

await device.configure();
server.listen(PORT, () => console.log(`Open http://localhost:${PORT}`));
