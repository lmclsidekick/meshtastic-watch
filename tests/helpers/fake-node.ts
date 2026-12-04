// A fake Meshtastic node speaking the real TCP framing (0x94 0xC3 + 16-bit length + protobuf).
// It answers the app's wantConfigId with MyNodeInfo + config_complete_id, which is enough for
// MeshDevice to report DeviceConfigured. Used to test connect / drop / reconnect without a radio.
import net from "node:net";

const varint = (v: number) => { const b: number[] = []; v >>>= 0; while (v > 0x7f) { b.push((v & 0x7f) | 0x80); v >>>= 7; } b.push(v); return b; };
function readVarint(buf: Uint8Array, i: number): [number, number] {
  let v = 0, s = 0, b: number;
  do { b = buf[i++]; v += (b & 0x7f) * 2 ** s; s += 7; } while (b & 0x80);
  return [v, i];
}
const frame = (payload: number[]) => Buffer.from([0x94, 0xc3, payload.length >> 8, payload.length & 0xff, ...payload]);
// FromRadio: my_info = 3 (MyNodeInfo.my_node_num = 1), config_complete_id = 7. ToRadio: want_config_id = 3, heartbeat = 7.
const myInfoFrame = (nodeNum: number) => { const inner = [...varint(1 << 3), ...varint(nodeNum)]; return frame([...varint((3 << 3) | 2), ...varint(inner.length), ...inner]); };
const configDoneFrame = (id: number) => frame([...varint(7 << 3), ...varint(id)]);

// Protobuf building blocks for packets heard "over the air"
const tag = (field: number, wire: number) => varint((field << 3) | wire);
const lenField = (field: number, bytes: number[]) => [...tag(field, 2), ...varint(bytes.length), ...bytes];
const fixed32 = (field: number, v: number) => { const b = Buffer.alloc(4); b.writeUInt32LE(v >>> 0); return [...tag(field, 5), ...b]; };
const float32 = (field: number, v: number) => { const b = Buffer.alloc(4); b.writeFloatLE(v); return [...tag(field, 5), ...b]; };
const uint = (field: number, v: number) => [...tag(field, 0), ...varint(v)];
let nextPacketId = 1000;
/** FromRadio{ packet: MeshPacket{ from, to, id, hop_limit, hop_start, decoded: Data{ portnum, payload } } } */
function meshPacketFrame(from: number, to: number, portnum: number, payload: number[], hops = { start: 3, limit: 3 }) {
  const data = [...uint(1, portnum), ...lenField(2, payload)];
  const pkt = [...fixed32(1, from), ...fixed32(2, to), ...lenField(4, data), ...fixed32(6, nextPacketId++),
    ...uint(9, hops.limit), ...uint(15, hops.start)];
  return frame(lenField(2, pkt));
}

export interface FakeNodeOptions {
  nodeNum?: number;
  /** Don't answer wantConfigId (simulates a radio that never finishes setup). */
  neverConfigure?: boolean;
  /** Channels to report during setup (role 1 = primary, 2 = secondary, 0 = disabled). */
  channels?: { index: number; name?: string; role: number }[];
  /** LoRa modem preset to report during setup (0 = LONG_FAST, 4 = MEDIUM_FAST ...). */
  preset?: number;
  /** The radio's stored node list, sent during setup (lastHeard in seconds). Change it between setups to simulate the mesh moving on. */
  nodes?: { num: number; longName: string; shortName: string; lastHeard: number }[];
}

/** User{ id = 1, long_name = 2, short_name = 3 } */
const userBytes = (num: number, longName: string, shortName: string) => [
  ...lenField(1, [...Buffer.from("!" + (num >>> 0).toString(16).padStart(8, "0"))]),
  ...lenField(2, [...Buffer.from(longName, "utf8")]), ...lenField(3, [...Buffer.from(shortName, "utf8")])];

export class FakeNode {
  readonly nodeNum: number;
  sessions = 0;
  configRequests = 0;
  heartbeats = 0;
  private server = net.createServer((s) => this.onConnection(s));
  private sockets = new Set<net.Socket>();
  /** ToRadio packets the app sent: destination and port. */
  packets: { to: number; portnum: number }[] = [];
  constructor(readonly opts: FakeNodeOptions = {}) { this.nodeNum = opts.nodeNum ?? 0x1234abcd; }

  /** Listen on a random free port; resolves with it. */
  listen(): Promise<number> {
    return new Promise((resolve) => this.server.listen(0, "127.0.0.1", () => resolve((this.server.address() as net.AddressInfo).port)));
  }
  /** Broadcast a NEIGHBORINFO_APP packet (port 71) from `from` listing who it hears, as if heard over the air. */
  sendNeighborInfo(from: number, neighbors: { num: number; snr: number }[], intervalSecs = 10800) {
    const info = [...uint(1, from), ...uint(3, intervalSecs),
      ...neighbors.flatMap((n) => lenField(4, [...uint(1, n.num), ...float32(2, n.snr)]))];
    const f = meshPacketFrame(from, 0xffffffff, 71, info);
    for (const s of this.sockets) s.write(f);
  }

  /** Send a TEXT_MESSAGE_APP packet (port 1), as if heard over the air; `to` = this radio's number for a DM. */
  sendText(from: number, to: number, text: string) {
    const f = meshPacketFrame(from, to, 1, [...Buffer.from(text, "utf8")]);
    for (const s of this.sockets) s.write(f);
  }

  /** Send a NODEINFO_APP packet (port 4) carrying `from`'s User, as if heard over the air. */
  sendUser(from: number, to: number, longName: string, shortName: string) {
    const f = meshPacketFrame(from, to, 4, userBytes(from, longName, shortName));
    for (const s of this.sockets) s.write(f);
  }

  /** Cut every open connection, like a radio rebooting or going out of range. */
  dropAll() { for (const s of this.sockets) s.destroy(); this.sockets.clear(); }
  close(): Promise<void> { this.dropAll(); return new Promise((r) => this.server.close(() => r())); }

  private onConnection(sock: net.Socket) {
    this.sessions++;
    this.sockets.add(sock);
    sock.on("close", () => this.sockets.delete(sock));
    sock.on("error", () => {});
    let buf = Buffer.alloc(0);
    sock.on("data", (d) => {
      buf = Buffer.concat([buf, d]);
      while (buf.length >= 4) {
        if (buf[0] !== 0x94 || buf[1] !== 0xc3) { buf = buf.subarray(1); continue; }
        const len = (buf[2] << 8) | buf[3];
        if (buf.length < 4 + len) break;
        const p = buf.subarray(4, 4 + len);
        buf = buf.subarray(4 + len);
        if (p[0] === 3 << 3) {
          this.configRequests++;
          if (this.opts.neverConfigure) continue;
          const [id] = readVarint(p, 1);
          sock.write(myInfoFrame(this.nodeNum));
          // FromRadio.channel = 10: Channel{ index = 1, settings = 2 { name = 3 }, role = 3 }
          for (const c of this.opts.channels ?? []) {
            const settings = c.name ? lenField(3, [...Buffer.from(c.name, "utf8")]) : [];
            sock.write(frame(lenField(10, [...uint(1, c.index), ...lenField(2, settings), ...uint(3, c.role)])));
          }
          // FromRadio.config = 5: Config{ lora = 6 { use_preset = 1, modem_preset = 2 } }
          if (this.opts.preset !== undefined) sock.write(frame(lenField(5, lenField(6, [...uint(1, 1), ...uint(2, this.opts.preset)]))));
          // FromRadio.node_info = 4: NodeInfo{ num = 1, user = 2, last_heard = 5 (fixed32) }
          for (const n of this.opts.nodes ?? []) {
            sock.write(frame(lenField(4, [...uint(1, n.num), ...lenField(2, userBytes(n.num, n.longName, n.shortName)), ...fixed32(5, n.lastHeard)])));
          }
          sock.write(configDoneFrame(id));
        } else if (p[0] === 7 << 3) this.heartbeats++;
        else if (p[0] === ((1 << 3) | 2)) { // ToRadio.packet = 1: MeshPacket{ to = 2 (fixed32), decoded = 4: Data{ portnum = 1 } }
          const [, start] = readVarint(p, 1);
          let i = start, to = 0, portnum = 0;
          while (i < p.length) {
            const [key, j] = readVarint(p, i); i = j;
            const field = Math.floor(key / 8), wire = key & 7;
            if (wire === 5) { if (field === 2) to = Buffer.from(p.subarray(i, i + 4)).readUInt32LE(); i += 4; }
            else if (wire === 0) { [, i] = readVarint(p, i); }
            else if (wire === 2) {
              const [len, k] = readVarint(p, i);
              if (field === 4 && p[k] === 1 << 3) [portnum] = readVarint(p, k + 1);
              i = k + len;
            } else if (wire === 1) i += 8;
            else break;
          }
          this.packets.push({ to, portnum });
        }
      }
    });
  }
}
