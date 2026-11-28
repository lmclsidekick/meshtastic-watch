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

export interface FakeNodeOptions {
  nodeNum?: number;
  /** Don't answer wantConfigId (simulates a radio that never finishes setup). */
  neverConfigure?: boolean;
}

export class FakeNode {
  readonly nodeNum: number;
  sessions = 0;
  configRequests = 0;
  heartbeats = 0;
  private server = net.createServer((s) => this.onConnection(s));
  private sockets = new Set<net.Socket>();
  constructor(private opts: FakeNodeOptions = {}) { this.nodeNum = opts.nodeNum ?? 0x1234abcd; }

  /** Listen on a random free port; resolves with it. */
  listen(): Promise<number> {
    return new Promise((resolve) => this.server.listen(0, "127.0.0.1", () => resolve((this.server.address() as net.AddressInfo).port)));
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
          sock.write(configDoneFrame(id));
        } else if (p[0] === 7 << 3) this.heartbeats++;
      }
    });
  }
}
