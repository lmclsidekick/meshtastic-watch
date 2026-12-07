// Radio connection with automatic reconnect.
// Opens a transport (TCP, serial or Bluetooth), wraps it in a MeshDevice, waits until the node
// reports DeviceConfigured, and reconnects with backoff whenever the link drops or setup stalls.
import { EventEmitter } from "node:events";
import { randomInt } from "node:crypto";
import { MeshDevice, Types } from "@meshtastic/core";
import { varint } from "./drivers/meshtastic-proto.js";

/** failed: gave up, because trying again can't help (e.g. the device isn't a radio this app can use); `error` says why */
export type LinkState = "none" | "connecting" | "configuring" | "connected" | "reconnecting" | "stopped" | "failed";
export interface LinkStatus {
  state: LinkState;
  label: string;        // e.g. "ble Meshtastic_dd24"
  attempt: number;      // failed attempts in a row (0 once connected)
  since: number;        // when this state began (ms epoch)
  retryAt?: number;     // when the next attempt starts (reconnecting only)
  error?: string;       // why the last attempt or session ended
}
export interface LinkOptions {
  connectTimeoutMs: number;   // opening the transport (TCP connect, BLE scan + connect)
  configTimeoutMs: number;    // from "configure" until the node says it is configured
  heartbeatMs: number;        // keep-alive; also surfaces dead links as write errors
  baseDelayMs: number;
  maxDelayMs: number;
}
export const DEFAULT_LINK_OPTIONS: LinkOptions = {
  connectTimeoutMs: 45_000, configTimeoutMs: 120_000, heartbeatMs: 30_000, baseDelayMs: 2_000, maxDelayMs: 60_000,
};

/** Wait before retry number `attempt` (1-based): 2s, 4s, 8s, ... capped at maxDelayMs. */
export function backoffMs(attempt: number, baseDelayMs = DEFAULT_LINK_OPTIONS.baseDelayMs, maxDelayMs = DEFAULT_LINK_OPTIONS.maxDelayMs) {
  return Math.min(maxDelayMs, baseDelayMs * 2 ** Math.max(0, attempt - 1));
}

/**
 * A random id for the setup request. The radio echoes it back in its "setup done" frame, and @meshtastic/core
 * throws away any frame whose contents include its frame-start marker (0x94 0xC3). An id that encodes to those
 * bytes (about 1 in 5,000) would stall setup until configTimeoutMs, so pick one that can't.
 */
export function setupId(rand = () => randomInt(1, 1_000_000_000)) {
  for (;;) {
    const id = rand(), b = varint(id);
    if (!b.some((x, i) => x === 0x94 && b[i + 1] === 0xc3)) return id;
  }
}

/** A connection error that trying again can't fix: the link stops instead of reconnecting. */
export class FatalLinkError extends Error {}

export const errText = (e: unknown) => (e instanceof Error ? e.message : typeof e === "string" ? e : JSON.stringify(e));
export function withTimeout<T>(p: Promise<T>, ms: number, message: string): Promise<T> {
  let t: NodeJS.Timeout;
  return Promise.race([p, new Promise<never>((_, rej) => { t = setTimeout(() => rej(new Error(message)), ms); })])
    .finally(() => clearTimeout(t));
}

/**
 * A radio connection that reconnects with backoff: each subclass runs one session (open, set up, wait for loss).
 * Events:
 *  - "status" (LinkStatus): every state change
 *  - "lost" (reason: string): the current radio is gone; drop anything tied to it
 */
export abstract class ReconnectingLink extends EventEmitter {
  /** The Meshtastic device, for Meshtastic links. */
  device?: MeshDevice;
  status: LinkStatus;
  protected opts: LinkOptions;
  protected stopped = false;
  private wake?: () => void;
  protected endSession?: (reason: string) => void;

  constructor(label: string, opts: Partial<LinkOptions> = {}) {
    super();
    this.opts = { ...DEFAULT_LINK_OPTIONS, ...opts };
    this.status = { state: "connecting", label, attempt: 0, since: Date.now() };
  }

  /** One connection from open to loss. Resolves (never rejects) with why it ended. */
  protected abstract session(failures: number): Promise<{ configured: boolean; reason: string; fatal?: boolean }>;

  private running?: Promise<void>;
  start() { this.running ??= this.loop(); return this; }

  /** Disconnect for good (e.g. on Ctrl+C) so the radio is released cleanly. */
  async stop(timeoutMs = 6_000) {
    this.stopped = true;
    this.wake?.();
    this.endSession?.("stopped"); // the session's cleanup disconnects the device
    if (this.running) await withTimeout(this.running, timeoutMs, "stop timed out").catch(() => {});
    this.set({ state: "stopped" });
  }

  protected set(patch: Partial<LinkStatus>) {
    const next = { ...this.status, ...patch };
    if (patch.state && patch.state !== this.status.state) next.since = Date.now();
    if (next.state !== "reconnecting") delete next.retryAt;
    this.status = next;
    this.emit("status", next);
  }

  private async loop() {
    let failures = 0;
    while (!this.stopped) {
      const { configured, reason, fatal } = await this.session(failures);
      if (this.stopped) break;
      if (fatal) {
        console.warn(`[radio] ${reason}. Not retrying: pick another radio on the page.`);
        this.set({ state: "failed", error: reason });
        break;
      }
      failures = configured ? 1 : failures + 1; // after a good session, retry fast
      const delay = backoffMs(failures, this.opts.baseDelayMs, this.opts.maxDelayMs);
      console.warn(`[radio] ${reason}. Reconnecting in ${Math.round(delay / 1000)}s (attempt ${failures})`);
      this.set({ state: "reconnecting", attempt: failures, error: reason, retryAt: Date.now() + delay });
      await new Promise<void>((r) => { const t = setTimeout(r, delay); this.wake = () => { clearTimeout(t); r(); }; });
      this.wake = undefined;
    }
  }

}

/**
 * A Meshtastic radio. Extra event:
 *  - "device" (MeshDevice): a new device object, before configuration starts; subscribe to its events here
 */
export class RadioLink extends ReconnectingLink {
  constructor(private open: () => Promise<Types.Transport>, label: string, opts: Partial<LinkOptions> = {}) {
    super(label, opts);
  }

  /** True when the node is fully configured and usable. */
  get ready() { return this.status.state === "connected" && !!this.device; }

  protected async session(failures: number): Promise<{ configured: boolean; reason: string }> {
    let configured = false;
    let device: MeshDevice | undefined;
    let transport: Types.Transport | undefined;
    try {
      this.set({ state: "connecting", attempt: failures });
      transport = await withTimeout(this.open(), this.opts.connectTimeoutMs, "Timed out connecting to the radio");
      if (this.stopped) { await transport.disconnect().catch(() => {}); return { configured, reason: "stopped" }; }

      device = new MeshDevice(transport, setupId());
      this.device = device;
      const ended = new Promise<string>((resolve) => {
        this.endSession = resolve;
        device!.events.onDeviceStatus.subscribe((s: Types.DeviceStatusEnum) => {
          if (s === Types.DeviceStatusEnum.DeviceConfigured && !configured) {
            configured = true;
            this.set({ state: "connected", attempt: 0, error: undefined });
            console.log(`[radio] connected (${this.status.label})`);
          } else if (s === Types.DeviceStatusEnum.DeviceDisconnected) {
            resolve("Connection to the radio was lost");
          }
        });
      });
      this.emit("device", device);

      this.set({ state: "configuring" });
      // configure() only settles when the packet queue gives up waiting for an ack the radio never
      // sends (~60s), so don't await it: completion is signalled by DeviceConfigured instead.
      const configureFailed = device.configure().then(
        () => new Promise<string>(() => {}),
        (e) => `Radio did not accept the configuration request: ${errText(e)}`);
      device.setHeartbeatInterval(this.opts.heartbeatMs);

      let cfgTimer: NodeJS.Timeout | undefined;
      const stalled = new Promise<string>((resolve) => {
        cfgTimer = setTimeout(() => { if (!configured) resolve(`Radio did not finish setup within ${this.opts.configTimeoutMs / 1000}s`); }, this.opts.configTimeoutMs);
      });
      const reason = await Promise.race([ended, stalled, configureFailed]);
      clearTimeout(cfgTimer);
      return { configured, reason };
    } catch (e) {
      return { configured, reason: errText(e) };
    } finally {
      this.endSession = undefined;
      if (device) {
        if (this.device === device) this.device = undefined;
        this.emit("lost", "radio disconnected");
        // On a link that already dropped, disconnect() hangs until its timeout, so only wait for it when
        // stopping on purpose (to release the radio); otherwise clean up in the background and retry now.
        withTimeout(device.disconnect(), 5_000, "disconnect timed out").catch(() => {});
        // MeshDevice.disconnect() can hang in toDevice.close() on a real USB radio and then never closes the
        // transport, leaving the serial port open (switching back to that radio is refused). Close it directly;
        // transport.disconnect() is safe to call twice.
        const closingTransport = transport?.disconnect().catch(() => {});
        if (this.stopped) await closingTransport;
      }
    }
  }
}
