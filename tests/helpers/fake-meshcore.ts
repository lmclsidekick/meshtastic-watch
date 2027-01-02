// A fake MeshCore companion radio over TCP, speaking the companion protocol's frames:
// app -> radio "<" + u16 length + data, radio -> app ">" + u16 length + data.
import { createServer, type Server, type Socket } from "node:net";
import { createCipheriv, createHash, createHmac } from "node:crypto";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);

/** outPath: the route the radio knows to it (repeater key bytes); [] = in direct range; missing = none known */
/** lastMod: when the radio last changed it, by its clock (left out: now, so it always counts as changed). */
export interface FakeContact { key: Uint8Array; name: string; type?: number; lat?: number; lon?: number; lastAdvert?: number; outPath?: number[]; lastMod?: number;
  /** The route's length byte when its hops are longer than one byte (top 2 bits: hop size - 1) */
  outPathLen?: number; flags?: number }
export interface FakeChannel { name: string; secret?: Uint8Array }
/** author: a room server's post (the text is "signed": the author's key prefix comes first) */
// ts: the sender's timestamp (seconds; default 1)
type Queued = { kind: "dm"; from: Uint8Array; text: string; snr?: number; txtType?: number; author?: Uint8Array; ts?: number } | { kind: "channel"; channel: number; text: string; snr?: number; ts?: number }
  | { kind: "channelData"; channel: number; dataType: number; data: Uint8Array; snr?: number; pathLen?: number };

/** A 32-byte key whose first 4 bytes are `num` (so its node number is `num`). */
export function fakeKey(num: number, fill = 0x11) {
  const k = new Uint8Array(32).fill(fill);
  new DataView(k.buffer).setUint32(0, num >>> 0);
  return k;
}

/**
 * A MeshCore packet as it goes over the air: header (route + payload type), transport codes for routes 0 and 3, the
 * path (repeater key prefixes of `hashSize` bytes) and the payload.
 */
export function rawPacket(o: { type: number; route?: number; path?: number[][]; hashSize?: number; payload?: ArrayLike<number>; scope?: number }) {
  const route = o.route ?? (o.scope != null ? 0 : 1), path = o.path ?? [], size = o.hashSize ?? 1;
  const out = [(o.type << 2) | route];
  if (route === 0 || route === 3) out.push(...(o.scope != null ? [o.scope & 0xff, o.scope >> 8, 0, 0] : [0x12, 0x34, 0x56, 0x78]));
  out.push(((size - 1) << 6) | path.length);
  for (const h of path) out.push(...h.slice(0, size));
  out.push(...Array.from(o.payload ?? []));
  return Uint8Array.from(out);
}

/** A channel message's payload as a radio sends it on the channel with this 16-byte secret: "Name: text", encrypted. */
export function sealChannelText(secret: Uint8Array, nameAndText: string, ts = 0x40302010) {
  const head = Buffer.alloc(5); head.writeUInt32LE(ts >>> 0, 0);
  const plain = Buffer.concat([head, Buffer.from(nameAndText, "utf8")]);
  const padded = Buffer.alloc(Math.ceil(plain.length / 16) * 16); plain.copy(padded);
  const c = createCipheriv("aes-128-ecb", Buffer.from(secret), null); c.setAutoPadding(false);
  const ct = Buffer.concat([c.update(padded), c.final()]);
  const macKey = Buffer.alloc(32); Buffer.from(secret).copy(macKey);
  const mac = createHmac("sha256", macKey).update(ct).digest();
  return Uint8Array.from([createHash("sha256").update(Buffer.from(secret)).digest()[0], mac[0], mac[1], ...ct]);
}

/** Channel data (GRP_DATA) as a radio sends it on the channel with this secret: [type u16 LE][length][data], encrypted. */
export function sealChannelData(secret: Uint8Array, type: number, data: Uint8Array) {
  const plain = Buffer.from([type & 0xff, type >> 8, data.length, ...data]);
  const padded = Buffer.alloc(Math.ceil(plain.length / 16) * 16); plain.copy(padded);
  const c = createCipheriv("aes-128-ecb", Buffer.from(secret), null); c.setAutoPadding(false);
  const ct = Buffer.concat([c.update(padded), c.final()]);
  const macKey = Buffer.alloc(32); Buffer.from(secret).copy(macKey);
  const mac = createHmac("sha256", macKey).update(ct).digest();
  return Uint8Array.from([createHash("sha256").update(Buffer.from(secret)).digest()[0], mac[0], mac[1], ...ct]);
}

/** An advert's payload: key, timestamp, signature (not checked), then flags with a position and a name. */
/** An advert's payload: key, timestamp, signature (zeros), flags (type 1 = companion by default), position, name. */
export function advertPayload(key: Uint8Array, name: string, o: { type?: number; lat?: number; lon?: number } = {}) {
  const pos = Buffer.alloc(8);
  pos.writeInt32LE(Math.round((o.lat ?? 0) * 1e6), 0); pos.writeInt32LE(Math.round((o.lon ?? 0) * 1e6), 4);
  return Uint8Array.from([...key, 1, 2, 3, 4, ...new Uint8Array(64), 0x80 | 0x10 | (o.type ?? 1), ...pos, ...Buffer.from(name, "utf8")]);
}

class W {
  private b: number[] = [];
  u8(v: number) { this.b.push(v & 0xff); return this; }
  i8(v: number) { return this.u8(v < 0 ? v + 256 : v); }
  u16(v: number) { return this.u8(v).u8(v >> 8); }
  u32(v: number) { return this.u16(v & 0xffff).u16((v >>> 16) & 0xffff); }
  i32(v: number) { return this.u32(v >>> 0); }
  bytes(a: ArrayLike<number>) { for (let i = 0; i < a.length; i++) this.u8(a[i]); return this; }
  cstr(s: string, n: number) { const e = new TextEncoder().encode(s); const out = new Uint8Array(n); out.set(e.slice(0, n)); return this.bytes(out); }
  str(s: string) { return this.bytes(new TextEncoder().encode(s)); }
  done() { return Uint8Array.from(this.b); }
}

export class FakeMeshCore {
  server: Server;
  sockets = new Set<Socket>();
  /** Commands received (first byte = command code), in order. */
  received: Uint8Array[] = [];
  /** Answer SetChannel with an error. */
  refuseSetChannel = false;
  /** Never answer GetChannel (a radio that stops replying partway through setup). */
  silentChannels = false;
  /** Texts the app asked to send: { to (6-byte key prefix hex) | channel, text }. */
  sent: { to?: string; channel?: number; text: string }[] = [];
  /** The timestamp each text in `sent` went with. */
  sentTs: number[] = [];
  queue: Queued[] = [];
  /** When false, direct messages are never confirmed. */
  confirm = true;
  /** When false, the radio stops answering commands (but stays connected). */
  answering = true;
  /** Answer each command this much later, like a radio busy elsewhere. */
  answerDelayMs = 0;
  /** Send each contact this long after the one before (a long list over Bluetooth), and stop after this many (a radio gone quiet). */
  contactGapMs = 0;
  contactsStopAfter = Infinity;
  millivolts = 3950;
  /** When false, pings (traces and path discoveries) go out but nothing answers. */
  pingAnswers = true;
  /** How long the radio says an answer may take (ms). */
  pingEstimate = 50;
  /** A trace's answer: the signal each hop heard it with (by default 5, 4, 3... dB), and ours for the last hop. */
  traceReply = (path: number[]) => ({ snrs: path.map((_, i) => 5 - i), last: 6.5 });
  /** A path discovery's answer: the route there and the route back (repeater key bytes). */
  discoveryReply: { out: number[]; back: number[] } = { out: [], back: [] };
  /** How far the radio's clock is off from the real time (s); null: its firmware can't tell the time. */
  clockOffsetSecs: number | null = 0;
  /** Its noise floor and airtime counters (s); null: firmware too old to report them. */
  radioStats: { noise: number; tx: number; rx: number } | null = { noise: -112, tx: 0, rx: 0 };
  /** Adverts the app asked it to send. */
  adverts = 0;
  /** How many contacts it can keep. */
  maxContacts = 100;
  /** How a repeater or room server answers a login (null: no answer). */
  loginReply = (password: string): "admin" | "guest" | "fail" | null => (password === "secret" ? "admin" : password === "" ? "guest" : "fail");
  /** How late it says "sent" for a login or status request (the node's answer comes 20 ms after that). */
  loginSentDelayMs = 0;
  /** When false, status requests get no answer. */
  statusAnswers = true;
  /** A repeater's settings, as its text commands read and change them ("get tx" → "> 22"). */
  repeaterConfig: Record<string, string> = { name: "Ridge Relay", "owner.info": "", lat: "40.1", lon: "-105.2", radio: "910.525,62.5,7,5", tx: "22",
    repeat: "on", "flood.max": "64", "advert.interval": "120", "flood.advert.interval": "12", "guest.password": "", "allow.read.only": "off" };
  /** Commands sent to repeaters (without their reply tag), in order. */
  cliCommands: string[] = [];
  /** A repeater's reply to a command; null: it doesn't answer. */
  cliAnswer = (cmd: string): string | null => {
    const [verb, key, ...rest] = cmd.split(" ");
    if (verb === "get") return key in this.repeaterConfig ? `> ${this.repeaterConfig[key]}` : "??: unknown config";
    if (verb === "set" && key in this.repeaterConfig) { this.repeaterConfig[key] = rest.join(" "); return key === "radio" ? "OK - reboot to apply" : "OK"; }
    if (verb === "ver") return "v1.11.0-fake (Build: 1 Jan 2026)";
    if (verb === "reboot") return null;
    if (verb === "time") return "OK - clock set";
    return "Unknown command";
  };
  /**
   * The radio's own command line (command 0x42, reply 29): its reply to a command, null for none. Unset: firmware
   * without one (it refuses the command). Commands it was sent, with their tag, are in radioCommands.
   */
  radioCli?: (cmd: string) => string | null;
  radioCommands: string[] = [];
  /** When false, the radio's command line copies no reply tag. */
  radioCliTags = true;
  /** When false, repeaters copy no reply tag (older firmware). */
  cliTags = true;
  /** The route each login, status request and repeater command went by when sent (null: flooded) */
  sentRoutes: (number[] | null)[] = [];
  pathResets = 0;
  contactWrites: FakeContact[] = [];
  /** The saved path each direct message went along; null: flooded. */
  dmRoutes: (number[] | null)[] = [];
  private ack = 0x1000;
  /** The radio's own settings (as in its SelfInfo), changed by the app's set commands. */
  radio = { txPower: 22, maxTxPower: 22, freq: 869525, bw: 250000, sf: 11, cr: 5, manualAdd: 0, multiAcks: 0, advertLoc: 0, telemetry: 0 };
  /**
   * Newer firmware: client repeat and the path hash mode (device-info bytes 80 and 81), the frequencies it allows
   * client repeat on (kHz), and its custom settings (gps...). Unset: older firmware without them.
   */
  extras?: { clientRepeat: number; pathHashMode: number; repeatFreqs?: [number, number][] };
  customVars?: Record<string, string>;
  /** Restarts asked for (command 19). */
  reboots = 0;
  /** Set commands (by code) the radio answers with an error. */
  refuse = new Set<number>();
  /**
   * Regions (flood scope): saved, the one kept on the radio (newer firmware); session, the key set for this
   * connection (undefined: never set, null: cleared). Older firmware: no 63/64 (savesRegion false), or none at all.
   */
  scope: { saved?: { name: string; key: Uint8Array }; session?: Uint8Array | null } = {};
  savesRegion = true;
  regions = true;
  /**
   * Region changes and channel sends, in order: "scope sea" (a key set: its name when known by `scopeNames`),
   * "scope clear", "scope none" (firmware 12's untagged), "send 1" (a text or data on channel 1).
   */
  scopeLog: string[] = [];
  scopeNames = new Map<string, string>();

  constructor(public opts: { key: Uint8Array; name: string; lat?: number; lon?: number; contacts?: FakeContact[]; channels?: FakeChannel[]; channelSlots?: number; firmwareVer?: number;
    model?: string } ) {
    this.server = createServer((s) => {
      this.sockets.add(s);
      s.on("close", () => this.sockets.delete(s));
      s.on("error", () => {}); // the app closing mid-answer (e.g. a reset): followed by "close"
      let buf = Buffer.alloc(0);
      s.on("data", (d) => {
        buf = Buffer.concat([buf, d]);
        while (buf.length >= 3) {
          const len = buf.readUInt16LE(1);
          if (buf.length < 3 + len) break;
          const frame = new Uint8Array(buf.subarray(3, 3 + len));
          buf = buf.subarray(3 + len);
          this.received.push(frame);
          if (this.answering) this.handle((d) => this.send(s, d), frame);
        }
      });
    });
  }

  listen(): Promise<number> {
    return new Promise((r) => this.server.listen(0, "127.0.0.1", () => r((this.server.address() as any).port)));
  }
  close() {
    for (const s of this.sockets) s.destroy();
    return new Promise<void>((r) => this.server.close(() => r()));
  }
  /** Drop the connection (like the radio resetting). */
  drop() { for (const s of this.sockets) s.destroy(); }

  private send(s: Socket, data: Uint8Array) {
    const h = Buffer.alloc(3); h[0] = 0x3e; h.writeUInt16LE(data.length, 1);
    s.write(Buffer.concat([h, Buffer.from(data)]));
  }
  /** Apps connected over (fake) Bluetooth: each gets whole frames, without the length header. */
  bleClients = new Set<(frame: Uint8Array) => void>();
  /** Send a frame to every connected app. */
  push(data: Uint8Array) { for (const s of this.sockets) this.send(s, data); for (const c of this.bleClients) c(data); }

  /**
   * A stand-in for a Bluetooth radio found by scanning: a noble-like peripheral with MeshCore's RX (write) and
   * TX (notify) characteristics, wired to this fake radio.
   */
  blePeripheral() {
    const { EventEmitter } = require("node:events") as typeof import("node:events");
    const p: any = new EventEmitter(), tx: any = new EventEmitter();
    const RX = "6e400002b5a3f393e0a9e50e24dcca9e", TX = "6e400003b5a3f393e0a9e50e24dcca9e";
    const deliver = (d: Uint8Array) => setTimeout(() => tx.emit("data", Buffer.from(d)), 1);
    const writes: Buffer[] = [];
    let busy = false;
    const rx = {
      uuid: RX, properties: ["write"], writes,
      /** Swallow this many writes without ever answering, like Windows does with "device not connected" */
      dropWrites: 0,
      writeAsync: async (buf: Buffer) => {
        if (rx.dropWrites > 0) { rx.dropWrites--; return new Promise(() => {}); }
        if (busy) throw new Error("GATT operation already in progress");
        busy = true; await new Promise((r) => setTimeout(r, 2)); busy = false;
        writes.push(buf);
        this.received.push(new Uint8Array(buf));
        if (this.answering) this.handle(deliver, new Uint8Array(buf));
      },
    };
    Object.assign(tx, { uuid: TX, subscribeAsync: async () => {} });
    Object.assign(p, {
      id: "fakeble", advertisement: { localName: "MeshCore-Fake" }, rx,
      connectAsync: async () => { this.bleClients.add(deliver); },
      discoverSomeServicesAndCharacteristicsAsync: async () => ({ characteristics: [rx, tx] }),
      disconnectAsync: async () => { this.bleClients.delete(deliver); p.emit("disconnect"); },
    });
    return p;
  }

  /** Queue a message and tell the app there are messages waiting. */
  deliver(m: Queued) { this.queue.push(m); this.push(Uint8Array.of(0x83)); }
  /** A node advertised and the radio didn't add it (it adds contacts by hand): the app learns its details. */
  advertNew(c: FakeContact) { this.push(this.contact(0x8a, c)); }
  /** The radio heard a packet over the air (it logs each one to the app with its signal). */
  hear(raw: Uint8Array, snr = 0, rssi = -80) { this.push(new W().u8(0x88).i8(Math.round(snr * 4)).i8(rssi).bytes(raw).done()); }
  /** MediaMesh firmware: a packet heard on the radio's second radio, sent as a marker (0x92, profile 0xA1) then the usual log. */
  hearOnRadio2(raw: Uint8Array, snr = 0, rssi = -80) { this.push(Uint8Array.of(0x92, 0xa1)); this.hear(raw, snr, rssi); }
  /** A known node advertised again (auto-add mode: only its key). */
  advert(key: Uint8Array) { this.push(new W().u8(0x80).bytes(key).done()); }

  private contact(code: number, c: FakeContact) {
    const path = new Uint8Array(64); path.set(c.outPath ?? []);
    return new W().u8(code).bytes(c.key).u8(c.type ?? 1).u8(c.flags ?? 0).u8(c.outPath ? c.outPathLen ?? c.outPath.length : 0xff).bytes(path).cstr(c.name, 32)
      .u32(c.lastAdvert ?? 0).i32(Math.round((c.lat ?? 0) * 1e6)).i32(Math.round((c.lon ?? 0) * 1e6)).u32(this.lastModOf(c)).done();
  }

  private lastModOf(c: FakeContact) { return c.lastMod ?? Math.floor(Date.now() / 1000); }
  /** The hops of each trace sent (out, the target, and back). */
  tracePaths: number[][] = [];
  /** The "since" each contact list was asked with (undefined: all of them). */
  contactRequests: (number | undefined)[] = [];

  private handle(reply: (d: Uint8Array) => void, f: Uint8Array) {
    if (this.answerDelayMs > 0) { const ms = this.answerDelayMs, now = reply; reply = (d) => void setTimeout(() => now(d), ms); }
    const o = this.opts;
    switch (f[0]) {
      case 22: // DeviceQuery -> DeviceInfo
        if (this.extras) return reply(new W().u8(13).i8(o.firmwareVer ?? 12).u8(this.maxContacts / 2).u8(o.channelSlots ?? 8).bytes(new Uint8Array(4)).cstr("1 Dec 2026", 12)
          .cstr(o.model ?? "Heltec V3", 40).cstr("v1.19.0", 20).u8(this.extras.clientRepeat).u8(this.extras.pathHashMode).done());
        return reply(new W().u8(13).i8(o.firmwareVer ?? 8).u8(this.maxContacts / 2).u8(o.channelSlots ?? 8).bytes(new Uint8Array(4)).cstr("1 Dec 2026", 12).str(o.model ?? "Heltec V3").done());
      case 1: // AppStart -> SelfInfo
      {
        const r = this.radio;
        return reply(new W().u8(5).u8(1).u8(r.txPower).u8(r.maxTxPower).bytes(o.key).i32(Math.round((o.lat ?? 0) * 1e6)).i32(Math.round((o.lon ?? 0) * 1e6))
          .bytes([r.multiAcks, r.advertLoc, r.telemetry]).u8(r.manualAdd).u32(r.freq).u32(r.bw).u8(r.sf).u8(r.cr).str(o.name).done());
      }
      case 8: case 11: case 12: case 14: case 38: { // SetAdvertName, SetRadioParams, SetTxPower, SetAdvertLatLon, SetOtherParams
        if (this.refuse.has(f[0])) return reply(Uint8Array.of(1));
        const b = Buffer.from(f), r = this.radio;
        if (f[0] === 8) o.name = b.subarray(1).toString("utf8");
        if (f[0] === 11) Object.assign(r, { freq: b.readUInt32LE(1), bw: b.readUInt32LE(5), sf: b[9], cr: b[10] });
        if (f[0] === 11 && f.length >= 12 && this.extras) this.extras.clientRepeat = b[11];
        if (f[0] === 12) r.txPower = b[1];
        if (f[0] === 14) { o.lat = b.readInt32LE(1) / 1e6; o.lon = b.readInt32LE(5) / 1e6; }
        if (f[0] === 38) { r.manualAdd = b[1]; if (f.length >= 5) Object.assign(r, { telemetry: b[2], advertLoc: b[3], multiAcks: b[4] }); }
        return reply(Uint8Array.of(0));
      }
      case 54: // SetFloodScopeKey: 0, key(16) or nothing to clear; 1: send untagged (firmware 12 on)
        if (this.regions && f[1] === 1 && (o.firmwareVer ?? (this.extras ? 12 : 8)) >= 12) {
          this.scope.session = null; this.scopeLog.push("scope none"); return reply(Uint8Array.of(0));
        }
        if (!this.regions || f[1] !== 0) return reply(Uint8Array.of(1, 1));
        this.scope.session = f.length >= 18 ? f.slice(2, 18) : null;
        this.scopeLog.push(f.length >= 18 ? `scope ${this.scopeNames.get(Buffer.from(f.slice(2, 18)).toString("hex")) ?? "?"}` : "scope clear");
        return reply(Uint8Array.of(0));
      case 63: { // SetDefaultFloodScope: name(31, NUL-padded), key(16); shorter: clear
        if (!this.regions || !this.savesRegion) return reply(Uint8Array.of(1, 1));
        if (f.length < 48) { this.scope.saved = undefined; return reply(Uint8Array.of(0)); }
        const name = Buffer.from(f.subarray(1, 32)).toString("utf8").replace(/\0.*$/s, "");
        if (!name || name.length >= 31) return reply(Uint8Array.of(1, 6));
        this.scope.saved = { name, key: f.slice(32, 48) };
        return reply(Uint8Array.of(0));
      }
      case 64: { // GetDefaultFloodScope -> 28, name(31), key(16) or just 28
        if (!this.regions || !this.savesRegion) return reply(Uint8Array.of(1, 1));
        const s = this.scope.saved;
        return reply(s ? new W().u8(28).cstr(s.name, 31).bytes(s.key).done() : Uint8Array.of(28));
      }
      case 4: { // GetContacts [since(4)]: the count is of all of them; only those changed after `since` are sent
        const all = o.contacts ?? [], since = f.length >= 5 ? Buffer.from(f).readUInt32LE(1) : undefined;
        this.contactRequests.push(since);
        const list = since === undefined ? all : all.filter((c) => this.lastModOf(c) > since);
        const latest = list.reduce((m, c) => Math.max(m, this.lastModOf(c)), 0);
        reply(new W().u8(2).u32(all.length).done());
        const frames = [...list.slice(0, this.contactsStopAfter).map((c) => this.contact(3, c)),
          ...(list.length > this.contactsStopAfter ? [] : [new W().u8(4).u32(latest).done()])];
        if (!this.contactGapMs) { for (const fr of frames) reply(fr); return; }
        frames.forEach((fr, i) => setTimeout(() => reply(fr), (i + 1) * this.contactGapMs));
        return;
      }
      case 32: { // SetChannel: index, name (32 bytes, zero-padded), secret (16)
        if (this.refuseSetChannel) return reply(Uint8Array.of(1, 1));
        const chans = (o.channels ??= []);
        if (f[1] >= chans.length) return reply(Uint8Array.of(1, 2));
        const raw = f.slice(2, 34), end = raw.indexOf(0);
        chans[f[1]] = { name: new TextDecoder().decode(end < 0 ? raw : raw.slice(0, end)), secret: Uint8Array.from(f.slice(34, 50)) };
        return reply(Uint8Array.of(0));
      }
      case 31: { // GetChannel
        if (this.silentChannels) return;
        const ch = (o.channels ?? [])[f[1]];
        if (!ch) return reply(Uint8Array.of(1, 2)); // Err NotFound
        return reply(new W().u8(18).u8(f[1]).cstr(ch.name, 32).bytes(ch.secret ?? new Uint8Array(16).fill(7)).done());
      }
      case 20: return reply(new W().u8(12).u16(this.millivolts).done());
      case 10: { // SyncNextMessage
        const m = this.queue.shift();
        if (!m) return reply(Uint8Array.of(10));
        const snr = Math.round((m.snr ?? 0) * 4);
        if (m.kind === "dm") return reply(new W().u8(16).i8(snr).u8(0).u8(0).bytes(m.from.slice(0, 6)).u8(0).u8(m.txtType ?? (m.author ? 2 : 0)).u32(m.ts ?? 1)
          .bytes(m.author ? m.author.slice(0, 4) : []).str(m.text).done());
        if (m.kind === "channelData") // ChannelDataRecv: snr, 2 reserved, channel, path length, type, length, data
          return reply(new W().u8(27).i8(snr).u8(0).u8(0).i8(m.channel).u8(m.pathLen ?? 2).u16(m.dataType).u8(m.data.length).bytes(m.data).done());
        return reply(new W().u8(17).i8(snr).u8(0).u8(0).i8(m.channel).u8(0).u8(0).u32(m.ts ?? 1).str(m.text).done());
      }
      case 2: { // SendTxtMsg: type, attempt, ts(4), prefix(6), text
        const to = Buffer.from(f.slice(7, 13)).toString("hex"), text = new TextDecoder().decode(f.slice(13));
        if (f[1] === 1) { // a command to a repeater: answered later, as a direct message of the same type
          const c = (o.contacts ?? []).find((x) => Buffer.from(x.key.slice(0, 6)).toString("hex") === to);
          if (!c) return reply(Uint8Array.of(1, 2)); // NotFound
          const [, tag = "", cmd] = /^([0-9A-Fa-f]{2}\|)?([\s\S]*)$/.exec(text)!;
          this.cliCommands.push(cmd); this.sentRoutes.push(c.outPath ? [...c.outPath] : null);
          reply(new W().u8(6).i8(0).u32(0).u32(this.pingEstimate).done());
          const answer = this.cliAnswer(cmd);
          if (answer != null) setTimeout(() => this.deliver({ kind: "dm", from: c.key, text: (this.cliTags ? tag : "") + answer, txtType: 1 }), 20);
          return;
        }
        const dest = (this.opts.contacts ?? []).find((x) => Buffer.from(x.key).subarray(0, 6).toString("hex") === to);
        this.dmRoutes.push(dest?.outPath ? [...dest.outPath] : null);
        this.sent.push({ to, text }); this.sentTs.push(Buffer.from(f.slice(3, 7)).readUInt32LE(0));
        const ack = this.ack++;
        reply(new W().u8(6).i8(0).u32(ack).u32(1000).done());
        if (this.confirm) setTimeout(() => this.push(new W().u8(0x82).u32(ack).u32(800).done()), 20);
        return;
      }
      case 25: // SendRawData: path length, path, data (kept in received)
        return reply(Uint8Array.of(this.refuse.has(25) ? 1 : 0));
      case 62: // SendChannelData: channel, path length, path, data type (2), data
        this.scopeLog.push(`send ${f[1]}`);
        return reply(Uint8Array.of(this.refuse.has(62) ? 1 : 0));
      case 3: { // SendChannelTxtMsg: type, channel, ts(4), text
        this.scopeLog.push(`send ${f[2]}`);
        this.sent.push({ channel: f[2], text: new TextDecoder().decode(f.slice(7)) }); this.sentTs.push(Buffer.from(f.slice(3, 7)).readUInt32LE(0));
        return reply(Uint8Array.of(0));
      }
      case 36: { // SendTracePath: tag(4), auth(4), flags, path
        const tag = Buffer.from(f.slice(1, 5)).readUInt32LE(0), path = Array.from(f.slice(10));
        this.tracePaths.push(path);
        reply(new W().u8(6).i8(0).u32(tag).u32(this.pingEstimate).done());
        if (!this.pingAnswers) return;
        const { snrs, last } = this.traceReply(path);
        setTimeout(() => this.push(new W().u8(0x89).u8(0).u8(path.length).u8(0).u32(tag).u32(0).bytes(path)
          .bytes(snrs.map((v) => (Math.round(v * 4) + 256) & 0xff)).i8(Math.round(last * 4)).done()), 20);
        return;
      }
      case 52: { // SendPathDiscoveryReq: 0, key(32)
        const key = f.slice(2, 34);
        if (!(this.opts.contacts ?? []).some((c) => Buffer.from(c.key).equals(Buffer.from(key)))) return reply(Uint8Array.of(1, 2)); // NotFound
        reply(new W().u8(6).i8(1).u32(0x5151).u32(this.pingEstimate).done());
        if (!this.pingAnswers) return;
        const { out, back } = this.discoveryReply;
        setTimeout(() => this.push(new W().u8(0x8d).u8(0).bytes(key.slice(0, 6)).u8(out.length).bytes(out).u8(back.length).bytes(back).done()), 20);
        return;
      }
      case 5: // GetDeviceTime -> CurrTime
        if (this.clockOffsetSecs == null) return reply(Uint8Array.of(1, 1));
        return reply(new W().u8(9).u32(Math.floor(Date.now() / 1000) + this.clockOffsetSecs).done());
      case 6: // SetDeviceTime: epoch secs
        this.clockOffsetSecs = Buffer.from(f.slice(1, 5)).readUInt32LE(0) - Math.floor(Date.now() / 1000);
        return reply(Uint8Array.of(0));
      case 7: this.adverts++; return reply(Uint8Array.of(0)); // SendSelfAdvert
      case 9: { // AddUpdateContact: key(32), type, flags, path len, path(64), name(32), last advert(4), lat(4), lon(4)
        const b = Buffer.from(f), key = Uint8Array.from(b.subarray(1, 33)), list = (o.contacts ??= []);
        const raw = b.subarray(100, 132), end = raw.indexOf(0);
        const len = b[35], hops = len === 0xff ? undefined : (len & 63) * ((len >> 6) + 1);
        const c: FakeContact = { key, type: b[33], flags: b[34], name: raw.subarray(0, end < 0 ? 32 : end).toString("utf8"),
          lastAdvert: b.readUInt32LE(132), lat: b.readInt32LE(136) / 1e6, lon: b.readInt32LE(140) / 1e6, lastMod: Math.floor(Date.now() / 1000),
          ...(hops != null ? { outPath: [...b.subarray(36, 36 + hops)], outPathLen: len } : {}) };
        this.contactWrites.push(c);
        const i = list.findIndex((x) => Buffer.from(x.key).equals(Buffer.from(key)));
        if (i >= 0) list[i] = c;
        else if (list.length >= this.maxContacts) return reply(Uint8Array.of(1, 3)); // Err TableFull
        else list.push(c);
        return reply(Uint8Array.of(0));
      }
      case 26: case 27: { // SendLogin: key(32), password / SendStatusReq: key(32)
        const key = f.slice(1, 33), prefix = key.slice(0, 6);
        const ct = (o.contacts ?? []).find((c) => Buffer.from(c.key).equals(Buffer.from(key)));
        if (!ct) return reply(Uint8Array.of(1, 2)); // NotFound
        this.sentRoutes.push(ct.outPath ? [...ct.outPath] : null);
        const sent = new W().u8(6).i8(ct.outPath ? 0 : 1).u32(0x7777).u32(this.pingEstimate).done(); // 1: flooded
        if (this.loginSentDelayMs) setTimeout(() => reply(sent), this.loginSentDelayMs); // a busy radio: "sent" comes late
        else reply(sent);
        if (f[0] === 27) {
          if (this.statusAnswers) setTimeout(() => this.push(new W().u8(0x87).u8(0).bytes(prefix)
            .u16(4012).u16(2).u16(-109 & 0xffff).u16(-84 & 0xffff).u32(1200).u32(800).u32(3720).u32(90061)
            .u32(500).u32(300).u32(900).u32(300).u16(0).u16(26).u16(0).u16(0).u32(5000).done()), this.loginSentDelayMs + 20);
          return;
        }
        const r = this.loginReply(new TextDecoder().decode(f.slice(33)));
        if (r) setTimeout(() => this.push(r === "fail" ? new W().u8(0x86).u8(0).bytes(prefix).done()
          : new W().u8(0x85).u8(r === "admin" ? 1 : 0).bytes(prefix).u32(0x7777).u8(r === "admin" ? 3 : 1).done()), this.loginSentDelayMs + 20);
        return;
      }
      case 13: { // ResetPath: key(32)
        const c = (o.contacts ?? []).find((x) => Buffer.from(x.key).equals(Buffer.from(f.slice(1, 33))));
        if (!c) return reply(Uint8Array.of(1, 2)); // Err NotFound
        delete c.outPath; delete c.outPathLen; c.lastMod = Math.floor(Date.now() / 1000);
        this.pathResets++;
        return reply(Uint8Array.of(0));
      }
      case 15: { // RemoveContact: key(32)
        const key = Buffer.from(f.slice(1, 33)), list = o.contacts ?? [];
        const i = list.findIndex((x) => Buffer.from(x.key).equals(key));
        if (i < 0) return reply(Uint8Array.of(1, 2)); // Err NotFound
        list.splice(i, 1);
        return reply(Uint8Array.of(0));
      }
      case 0x42: { // RunCliCommand: text (tag "XX|" first) -> 29, the reply (with the tag)
        if (!this.radioCli || f.length < 2) return reply(Uint8Array.of(1, 1));
        const text = Buffer.from(f.subarray(1)).toString("utf8").replace(/\0$/, "");
        this.radioCommands.push(text);
        const m = /^([0-9A-F]{2}\|)(.*)$/s.exec(text), answer = this.radioCli(m ? m[2] : text);
        if (answer === null) return;
        return reply(new W().u8(29).str((m && this.radioCliTags ? m[1] : "") + answer).done());
      }
      case 19: this.reboots++; return; // Reboot "reboot": restarts without answering
      case 40: // GetCustomVars -> 21, "name:value,..." NUL-ended
        if (!this.customVars) return reply(Uint8Array.of(1, 1));
        return reply(new W().u8(21).str(Object.entries(this.customVars).map(([k, v]) => `${k}:${v}`).join(",")).u8(0).done());
      case 41: { // SetCustomVar "name:value" NUL-ended
        const t = Buffer.from(f.subarray(1)).toString("utf8").replace(/\0.*$/s, ""), i = t.indexOf(":");
        if (!this.customVars || i < 1 || !(t.slice(0, i) in this.customVars)) return reply(Uint8Array.of(1, 6));
        this.customVars[t.slice(0, i)] = t.slice(i + 1);
        return reply(Uint8Array.of(0));
      }
      case 60: { // GetAllowedRepeatFreq -> 26, (low kHz, high kHz) pairs
        if (!this.extras?.repeatFreqs) return reply(Uint8Array.of(1, 1));
        const w = new W().u8(26); for (const [lo, hi] of this.extras.repeatFreqs) w.u32(lo).u32(hi);
        return reply(w.done());
      }
      case 61: // SetPathHashMode: 0, mode (0-2)
        if (!this.extras || f[2] > 2) return reply(Uint8Array.of(1, 6));
        this.extras.pathHashMode = f[2];
        return reply(Uint8Array.of(0));
      case 56: { // GetStats: type (1 = radio)
        const st = this.radioStats;
        if (f[1] !== 1 || !st) return reply(Uint8Array.of(1, 1));
        return reply(new W().u8(24).u8(1).u16(st.noise & 0xffff).i8(-90).i8(20).u32(st.tx).u32(st.rx).done());
      }
      default: return reply(Uint8Array.of(1, 1)); // Err UnsupportedCmd
    }
  }
}
