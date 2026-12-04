// A MeshCore companion radio over USB or WiFi, with automatic reconnect (the same loop as Meshtastic radios).
import { SerialConnection, TCPConnection } from "@liamcottle/meshcore.js";
import { ReconnectingLink, errText, withTimeout, type LinkOptions } from "./device.js";
import { DEFAULT_MESHCORE_TCP_PORT, parseTcpTarget, serialErrorText, type Connection } from "./connections.js";
import type { MeshCoreConnection, MeshCoreDriver } from "./drivers/meshcore.js";

/**
 * meshcore.js's own USB connection only logs a port that fails to open (so connecting would just time out),
 * and logs every port error. This one reports a failed open as a readable error.
 */
class UsbConnection extends SerialConnection {
  private port: any;
  constructor(private path: string) { super(); }
  async connect() {
    const { SerialPort } = await import("serialport");
    const port = new SerialPort({ path: this.path, baudRate: 115200, autoOpen: false });
    this.port = port;
    port.on("error", () => {}); // a port error is followed by "close", which ends the session
    await new Promise<void>((resolve, reject) => port.open((err) => (err ? reject(new Error(serialErrorText(err.message))) : resolve())));
    port.on("close", () => this.onDisconnected());
    port.on("data", (data: Buffer) => this.onDataReceived(data));
    await this.onConnected();
  }
  async write(bytes: Uint8Array) { this.port.write(bytes); }
  async close() { await new Promise<void>((r) => { try { this.port?.close(() => r()); } catch { r(); } }); }
}

/** meshcore.js's WiFi connection, but a failed connect is an error (not a log line and a hang). */
class WifiConnection extends TCPConnection {
  constructor(host: string, port: number) { super(host, port); }
  async connect() {
    const { Socket } = await import("node:net");
    const socket = new Socket();
    this.socket = socket;
    await new Promise<void>((resolve, reject) => {
      socket.once("error", reject);
      socket.connect(this.port, this.host, () => { socket.off("error", reject); resolve(); });
    });
    socket.on("error", () => {}); // followed by "close"
    socket.on("close", () => this.onDisconnected());
    socket.on("data", (data: Buffer) => this.onSocketDataReceived(data));
    await this.onConnected();
  }
}

/** A meshcore.js connection for a USB port or a WiFi address (not connected yet). */
export function openMeshCore(c: Connection): MeshCoreConnection {
  if (c.mode === "serial") return new UsbConnection(c.target);
  if (c.mode === "tcp") { const { host, port } = parseTcpTarget(c.target, DEFAULT_MESHCORE_TCP_PORT); return new WifiConnection(host, port); }
  throw new Error("MeshCore radios over Bluetooth aren't supported yet: use USB or WiFi");
}

/** Events "status" and "lost" as for Meshtastic; the driver for each session comes from `makeDriver`. */
export class MeshCoreLink extends ReconnectingLink {
  constructor(private conn: Connection, private makeDriver: (c: MeshCoreConnection) => MeshCoreDriver, label: string,
    opts: Partial<LinkOptions> = {}, private open: (c: Connection) => MeshCoreConnection = openMeshCore) {
    super(label, opts);
  }

  protected async session(failures: number): Promise<{ configured: boolean; reason: string }> {
    let configured = false, mc: MeshCoreConnection | undefined, driver: MeshCoreDriver | undefined;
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
          this.set({ state: "connected", attempt: 0, error: undefined });
          console.log(`[radio] connected (${this.status.label})`);
          return new Promise<string>(() => {});
        }, (e) => `Radio setup failed: ${errText(e)}`);
      const reason = await Promise.race([lost, dead, setUp]);
      return { configured, reason };
    } catch (e) {
      return { configured, reason: errText(e) };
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
