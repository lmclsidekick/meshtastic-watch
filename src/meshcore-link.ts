// A MeshCore companion radio over USB, WiFi or Bluetooth, with automatic reconnect (the same loop as Meshtastic radios).
import { Connection as McConnection, SerialConnection, TCPConnection } from "@liamcottle/meshcore.js";
import { MESHCORE_BLE } from "./ble-uuids.js";
import { FatalLinkError, ReconnectingLink, errText, withTimeout, type LinkOptions } from "./device.js";
import { DEFAULT_MESHCORE_TCP_PORT, parseTcpTarget, serialErrorText, type Connection } from "./connections.js";
import type { MeshCoreConnection, MeshCoreDriver } from "./drivers/meshcore.js";
import { Stages, secs } from "./stages.js";
import { makeSerialPort } from "./win-serial.js";

/**
 * Pushes that meshcore.js (1.15) doesn't know, so it would log "unhandled frame" for each: 0x86 a login was refused,
 * 0x8D the answer to a path discovery, 0x8F a contact was deleted to make room (its 32-byte key follows), 0x90 the
 * contact list is full, 0x92 (MediaMesh firmware) the next packet log (0x88) was heard on the radio's second radio
 * (0xA1 follows). And answers it doesn't know: 21 the radio's custom settings ("gps:1,gps_interval:900"), 26 the
 * frequencies it allows client repeat on, 28 the radio's saved region (flood scope), 29 the radio's reply to a command
 * for its own command line (the reply's text follows; logged as unknown, its bytes would show in the console).
 */
export const NEWER_PUSHES = { LoginFail: 0x86, PathDiscovery: 0x8d, ContactDeleted: 0x8f, ContactsFull: 0x90, Radio2Log: 0x92 };
export const NEWER_ANSWERS = { CustomVars: 21, RepeatFreqs: 26, DefaultFloodScope: 28, CliReply: 29 };
const newer = new Set([...Object.values(NEWER_PUSHES), ...Object.values(NEWER_ANSWERS)]);
/** Emit one of these as an event named by its code (like meshcore.js does), with the bytes after the code; false if the frame is something else. */
function newerPush(c: any, frame: ArrayLike<number>) {
  if (!newer.has(frame[0])) return false;
  c.emit("rx", frame);
  c.emit(frame[0], { data: Uint8Array.from(frame).subarray(1) }); // USB and WiFi frames come as plain arrays
  return true;
}

/**
 * Handle one frame from the radio without letting an error escape. meshcore.js reads a frame shorter than it expects
 * past its end (a RangeError), and this app's own handlers run inside that too. Over Bluetooth the frame comes
 * straight from noble's native code, where any error stops the whole server ("FATAL ERROR: Offset is outside the
 * bounds of the DataView"); over USB and WiFi it would be an uncaught exception. Skip the frame and say so instead.
 */
export function safely(frame: ArrayLike<number>, handle: () => void) {
  try { handle(); } catch (e) {
    const code = frame.length ? `0x${frame[0].toString(16).padStart(2, "0")}` : "empty";
    console.warn(`[meshcore] skipped a frame from the radio it couldn't read (code ${code}, ${frame.length} bytes): ${(e as Error)?.message ?? e}`);
  }
}

/**
 * A device that sends our own command straight back is a MeshCore repeater's or room server's text console (it echoes
 * what is typed), not a companion radio. meshcore.js would read the echo as an unknown reply and wait forever.
 */
export const ECHO_ERROR = "This device sends back what it is sent, like a MeshCore repeater or room server (its USB port is a " +
  "text console), not a companion radio. Connect your companion radio instead, then log in to the repeater from its node card";
/** A meshcore.js connection (untyped) that remembers the last frame it sent. */
type Echoing = any;
/**
 * While connecting, whether this frame is the one we just sent, coming back (then "echo" is emitted). Only then: later,
 * some real answers look like their command (e.g. "no more messages" answers "next message" with the same byte).
 */
function echoed(c: Echoing, frame: ArrayLike<number>) {
  const s = c.lastSent;
  if (!c.connecting || !s || s.length !== frame.length || !s.every((b: number, i: number) => b === frame[i])) return false;
  c.emit("echo");
  return true;
}
/** Finish connecting (meshcore.js asks the device what it is), failing at once if the device just echoes. */
function connected(c: Echoing) {
  let off = () => {};
  const echo = new Promise<never>((_, reject) => { const f = () => reject(new FatalLinkError(ECHO_ERROR)); c.once("echo", f); off = () => c.off("echo", f); });
  c.connecting = true;
  return Promise.race([c.onConnected(), echo]).finally(() => { c.connecting = false; off(); });
}

/**
 * meshcore.js's own USB connection only logs a port that fails to open (so connecting would just time out),
 * and logs every port error. This one reports a failed open as a readable error.
 */
class UsbConnection extends SerialConnection {
  private port: any;
  lastSent?: Uint8Array;
  readonly stages = new Stages();
  constructor(private path: string) { super(); }
  async connect() {
    const port = await makeSerialPort({ path: this.path, baudRate: 115200, autoOpen: false });
    this.port = port;
    port.on("error", () => {}); // a port error is followed by "close", which ends the session
    await this.stages.run("open the port", () =>
      new Promise<void>((resolve, reject) => port.open((err: Error | null) => (err ? reject(new Error(serialErrorText(err.message))) : resolve()))));
    port.on("close", () => this.onDisconnected());
    port.on("data", (data: Buffer) => this.onDataReceived(data));
    await this.stages.run("handshake", () => connected(this));
  }
  async sendToRadioFrame(frame: Uint8Array) { this.lastSent = Uint8Array.from(frame); return super.sendToRadioFrame(frame); }
  onFrameReceived(frame: Uint8Array) { safely(frame, () => { if (!echoed(this, frame) && !newerPush(this, frame)) super.onFrameReceived(frame); }); }
  async write(bytes: Uint8Array) { this.port.write(bytes); }
  async close() { await new Promise<void>((r) => { try { this.port?.close(() => r()); } catch { r(); } }); }
}

/** meshcore.js's WiFi connection, but a failed connect is an error (not a log line and a hang). */
class WifiConnection extends TCPConnection {
  lastSent?: Uint8Array;
  readonly stages = new Stages();
  constructor(host: string, port: number) { super(host, port); }
  async sendToRadioFrame(frame: Uint8Array) { this.lastSent = Uint8Array.from(frame); return super.sendToRadioFrame(frame); }
  onFrameReceived(frame: Uint8Array) { safely(frame, () => { if (!echoed(this, frame) && !newerPush(this, frame)) super.onFrameReceived(frame); }); }
  async connect() {
    const { Socket } = await import("node:net");
    const socket = new Socket();
    this.socket = socket;
    await this.stages.run("open the network connection", () => new Promise<void>((resolve, reject) => {
      socket.once("error", reject);
      socket.connect(this.port, this.host, () => { socket.off("error", reject); resolve(); });
    }));
    socket.on("error", () => {}); // followed by "close"
    socket.on("close", () => this.onDisconnected());
    socket.on("data", (data: Buffer) => this.onSocketDataReceived(data));
    await this.stages.run("handshake", () => connected(this));
  }
}

/**
 * A MeshCore radio over Bluetooth LE (noble), like meshcore.js's browser connection: each frame is one write to the
 * RX characteristic, and each notification from TX is one frame. No length header, unlike USB and WiFi.
 */
export class BleConnection extends McConnection {
  private peripheral: any;
  private rx: any;
  private writing: Promise<unknown> = Promise.resolve();
  private closing = false;
  private lost = false;
  readonly stages = new Stages();
  /**
   * @param find for tests: a stand-in for scanning (by default noble finds the radio advertising MeshCore's service)
   * @param writeTimeoutMs a write that takes longer than this means the link is gone
   */
  constructor(private target: string, private find?: (target: string) => Promise<any>, private writeTimeoutMs = 10_000) { super(); }
  /** Report the link as lost, once (the session then ends and the link reconnects). */
  private linkLost() {
    if (this.lost) return;
    this.lost = true;
    this.onDisconnected();
  }
  onFrameReceived(frame: Uint8Array) { safely(frame, () => { if (!newerPush(this, frame)) super.onFrameReceived(frame); }); }
  async connect() {
    // noble is loaded only to scan for real, so the tests (which pass `find`) don't need a Bluetooth adapter
    const find = this.find ?? (async (t: string) => (await import("./transport-ble.js")).findPeripheral(MESHCORE_BLE.service, t, 20_000, "MeshCore"));
    const st = this.stages;
    const p = await st.run("search", () => find(this.target));
    this.peripheral = p;
    console.log(`Connecting to ${p.advertisement?.localName ?? p.id}...`);
    await st.run("connect", () => p.connectAsync());
    const { characteristics } = await st.run("find its services", () =>
      p.discoverSomeServicesAndCharacteristicsAsync([MESHCORE_BLE.service], [MESHCORE_BLE.rx, MESHCORE_BLE.tx]));
    const rx = characteristics.find((c: any) => c.uuid === MESHCORE_BLE.rx), tx = characteristics.find((c: any) => c.uuid === MESHCORE_BLE.tx);
    if (!rx || !tx) {
      await p.disconnectAsync().catch(() => {});
      throw new Error("This device is missing the MeshCore Bluetooth characteristics (is it running companion radio firmware for Bluetooth?)");
    }
    this.rx = rx;
    p.once("disconnect", () => this.linkLost());
    tx.on("data", (data: Buffer) => this.onFrameReceived(new Uint8Array(data)));
    await st.run("subscribe", () => tx.subscribeAsync());
    await st.run("handshake", () => this.onConnected());
  }
  /**
   * One write at a time (a second write while one is in progress fails on Bluetooth). On Windows, a write to a radio
   * that Windows thinks has gone ("BLEManager::Write: device not connected") is dropped without an answer, so it
   * would wait forever, and every later write behind it, while the radio's own data still arrived: nothing sent, no
   * messages fetched, and no reconnect. So a write has a time limit, and missing it means the link is lost.
   */
  async sendToRadioFrame(frame: Uint8Array) {
    this.emit("tx", frame);
    const write = this.writing.then(() => new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => {
        console.warn(`[meshcore] a Bluetooth write to the radio didn't finish within ${this.writeTimeoutMs / 1000}s: reconnecting`);
        reject(new Error("The radio didn't take the command (Bluetooth write timed out)"));
        this.linkLost();
      }, this.writeTimeoutMs);
      Promise.resolve(this.rx.writeAsync(Buffer.from(frame), !(this.rx.properties ?? []).includes("write")))
        .then(() => resolve(), reject).finally(() => clearTimeout(timer));
    }));
    this.writing = write.catch(() => {});
    await write;
  }
  async close() {
    if (this.closing) return;
    this.closing = true;
    try { await this.peripheral?.disconnectAsync(); } catch { /* already gone */ }
  }
}

const VIA: Record<string, string> = { serial: "USB", tcp: "WiFi", ble: "Bluetooth" };

/** A meshcore.js connection for a USB port, a WiFi address or a Bluetooth radio (not connected yet). */
export function openMeshCore(c: Connection): MeshCoreConnection {
  if (c.mode === "serial") return new UsbConnection(c.target);
  if (c.mode === "tcp") { const { host, port } = parseTcpTarget(c.target, DEFAULT_MESHCORE_TCP_PORT); return new WifiConnection(host, port); }
  return new BleConnection(c.target);
}

/** Events "status" and "lost" as for Meshtastic; the driver for each session comes from `makeDriver`. */
export class MeshCoreLink extends ReconnectingLink {
  constructor(private conn: Connection, private makeDriver: (c: MeshCoreConnection) => MeshCoreDriver, label: string,
    opts: Partial<LinkOptions> = {}, private open: (c: Connection) => MeshCoreConnection = openMeshCore) {
    super(label, opts);
  }

  protected async session(failures: number): Promise<{ configured: boolean; reason: string; fatal?: boolean }> {
    let configured = false, mc: MeshCoreConnection | undefined, driver: MeshCoreDriver | undefined;
    const t0 = Date.now();
    /** One log line: how long connecting took, stage by stage (see where the time goes). */
    const timing = (outcome: string) => {
      const link = mc?.stages?.text(), setup = driver?.stages?.text();
      console.log(`[meshcore] ${outcome} over ${VIA[this.conn.mode] ?? this.conn.mode} in ${secs(Date.now() - t0)}` +
        `${link ? ` — link: ${link}` : ""}${setup ? `; setup: ${setup}` : ""}`);
    };
    try {
      this.set({ state: "connecting", attempt: failures });
      mc = this.open(this.conn);
      const lost = new Promise<string>((resolve) => {
        this.endSession = resolve;
        mc.on("disconnected", () => resolve("Connection to the radio was lost"));
      });
      await withTimeout(mc.connect(), this.opts.connectTimeoutMs, "Timed out connecting to the radio");
      if (this.stopped) return { configured, reason: "stopped" };

      this.set({ state: "configuring" });
      driver = this.makeDriver(mc);
      const dead = new Promise<string>((resolve) => { driver!.onDead = resolve; });
      const setUp = withTimeout(driver.start(), this.opts.configTimeoutMs, `Radio did not finish setup within ${this.opts.configTimeoutMs / 1000}s`)
        .then(() => {
          configured = true;
          timing("connected");
          this.set({ state: "connected", attempt: 0, error: undefined });
          console.log(`[radio] connected (${this.status.label})`);
          return new Promise<string>(() => {});
        }, (e) => `Radio setup failed: ${errText(e)}`);
      const reason = await Promise.race([lost, dead, setUp]);
      if (!configured && !this.stopped) timing("couldn't connect");
      return { configured, reason };
    } catch (e) {
      if (!this.stopped) timing("couldn't connect");
      return { configured, reason: errText(e), fatal: e instanceof FatalLinkError };
    } finally {
      this.endSession = undefined;
      if (mc) {
        this.emit("lost", "radio disconnected");
        const closing = Promise.resolve().then(() => mc.close()).catch(() => {});
        if (this.stopped) await withTimeout(closing, 5_000, "close timed out").catch(() => {});
      }
    }
  }
}
