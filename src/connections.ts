// What a "radio connection" is, and how to open one.
// Transports are loaded only when used: Bluetooth (noble) and USB (serialport) have native parts that may be
// missing (e.g. a machine without Bluetooth support), and a WiFi-only setup shouldn't need them.
import type { Types } from "@meshtastic/core";
import { readdirSync } from "node:fs";
import { makeSerialPort } from "./win-serial.js";

export const MODES = ["ble", "serial", "tcp"] as const;
export type Mode = (typeof MODES)[number];
/** The radio's firmware: Meshtastic (the default) or MeshCore (companion radio firmware). */
export const KINDS = ["meshtastic", "meshcore"] as const;
export type Kind = (typeof KINDS)[number];
export interface Connection { mode: Mode; target: string; kind?: Kind }

export const DEFAULT_TCP_PORT = 4403, DEFAULT_MESHCORE_TCP_PORT = 5000;
export const kindOf = (c: Connection): Kind => c.kind ?? "meshtastic";

/** Stable key for a connection, e.g. "ble:Meshtastic_dd24" or "meshcore:serial:COM5" (Meshtastic keys have no prefix). */
export const connKey = (c: Connection) => `${kindOf(c) === "meshcore" ? "meshcore:" : ""}${c.mode}:${c.target}`;

/** Human label, e.g. "Bluetooth Meshtastic_dd24" or "MeshCore USB COM5". */
export function connLabel(c: Connection) {
  const kind = c.mode === "ble" ? "Bluetooth" : c.mode === "serial" ? "USB" : "WiFi";
  return `${kindOf(c) === "meshcore" ? "MeshCore " : ""}${kind} ${c.target || "(first radio found)"}`;
}

/** "host" or "host:port" (IPv6 in brackets: "[fe80::1]:4403"). */
export function parseTcpTarget(t: string, defaultPort = DEFAULT_TCP_PORT): { host: string; port: number } {
  const v6 = t.match(/^\[(.+)\](?::(\d+))?$/);
  if (v6) return { host: v6[1], port: v6[2] ? Number(v6[2]) : defaultPort };
  const m = t.match(/^([^:]+):(\d+)$/);
  return m ? { host: m[1], port: Number(m[2]) } : { host: t, port: defaultPort };
}

/** Validate untrusted input (from the page or the command line). Throws with a readable message. */
export function validConnection(x: any): Connection {
  const mode = String(x?.mode ?? "");
  const target = String(x?.target ?? "").trim();
  const kind = String(x?.kind ?? "meshtastic");
  if (!(MODES as readonly string[]).includes(mode)) throw new Error(`Connection type must be one of: ${MODES.join(", ")}`);
  if (!(KINDS as readonly string[]).includes(kind)) throw new Error(`Radio type must be one of: ${KINDS.join(", ")}`);
  if (target.length > 200 || /[\u0000-\u001f]/.test(target)) throw new Error("That address doesn't look right");
  if (mode === "tcp") {
    if (!target) throw new Error("Enter the radio's WiFi address, e.g. 192.168.1.50");
    const { host, port } = parseTcpTarget(target);
    if (!host || !/^[A-Za-z0-9.\-:%]+$/.test(host)) throw new Error("That WiFi address doesn't look right");
    if (!(port >= 1 && port <= 65535)) throw new Error("Port must be 1 to 65535");
  }
  if (mode === "serial" && !target) throw new Error("Choose a USB port, e.g. /dev/tty.usbmodem1101");
  return kind === "meshcore" ? { mode: mode as Mode, target, kind: "meshcore" } : { mode: mode as Mode, target };
}

/** Open the transport for a connection. */
export async function openTransport(c: Connection): Promise<Types.Transport> {
  if (c.mode === "serial") return openSerial(c.target);
  if (c.mode === "ble") return (await import("./transport-ble.js")).TransportNodeBle.create(c.target);
  const { host, port } = parseTcpTarget(c.target);
  return (await import("@meshtastic/transport-node")).TransportNode.create(host, port);
}

// ---------- USB serial ----------

/** Readable text for common errors when opening a USB serial port. */
export function serialErrorText(msg: string): string {
  // Windows says "Access to the port 'COM9' is denied." when another program has it open
  if (/lock|busy|resource temporarily unavailable|access to the port .* is denied/i.test(msg)) return "This USB port is busy (another program, or another copy of this app, is using it)";
  if (/no such file|does not exist|ENOENT|not found/i.test(msg)) return "That USB port isn't there any more (was the radio unplugged?)";
  if (/permission|EACCES|access denied/i.test(msg)) return "No permission to open that USB port";
  return msg;
}

type PortLike = {
  open(cb: (err: Error | null) => void): void; on(ev: string, fn: (...a: any[]) => void): unknown;
  removeListener(ev: string, fn: (...a: any[]) => void): unknown; listeners(ev: string): Function[];
};

/** Closing a connection on purpose aborts its streams; that AbortError is expected, not a failure to report. */
export const isAbort = (e: unknown) => (e as Error | undefined)?.name === "AbortError";

/**
 * Open a USB serial radio. Replaces TransportNodeSerial.create, which on a failed open calls close() on a port
 * that never opened; that throws from an 'error' event nobody listens to and crashes the whole server.
 * Here the port is opened explicitly with a guard listener, so a failure is just a rejected promise.
 * `makePort` is for tests (a mock port); by default a real port at 115200 baud (Windows' own reader on Windows, see
 * win-serial.ts).
 */
export async function openSerial(path: string, makePort?: (o: { path: string; baudRate: number; autoOpen: false }) => PortLike): Promise<Types.Transport> {
  const opts = { path, baudRate: 115200, autoOpen: false as const };
  const port: PortLike = makePort ? makePort(opts) : await makeSerialPort(opts);
  const guard = () => {}; // stray 'error' events during open must not crash the process
  port.on("error", guard);
  try {
    await new Promise<void>((resolve, reject) => port.open((err) => (err ? reject(err) : resolve())));
  } catch (e) {
    throw new Error(serialErrorText((e as Error).message));
  }
  const { TransportNodeSerial } = await import("@meshtastic/transport-node-serial");
  const transport = new TransportNodeSerial(port as any); // adds its own 'error' listener
  port.removeListener("error", guard);
  // The library logs every port error ("Serial port connection error: ..."), including the AbortError that
  // disconnecting on purpose causes. Pass it real errors only.
  for (const fn of port.listeners("error")) {
    port.removeListener("error", fn as (...a: any[]) => void);
    port.on("error", (e: unknown) => { if (!isAbort(e)) (fn as (e: unknown) => void)(e); });
  }
  return quietOnAbort(transport);
}

/**
 * The same transport, but its incoming stream ends quietly when it is aborted. On a deliberate disconnect the serial
 * library clears its "closing on purpose" flag before the port's read side fails, so it errors the stream with an
 * AbortError; MeshDevice reads that stream without catching, which surfaced as an unhandled rejection.
 */
export function quietOnAbort(t: Types.Transport): Types.Transport {
  const source = t.fromDevice;
  const fromDevice = new ReadableStream({
    async start(ctrl) {
      const reader = source.getReader();
      try {
        for (;;) { const { value, done } = await reader.read(); if (done) break; ctrl.enqueue(value); }
        ctrl.close();
      } catch (e) {
        if (isAbort(e)) ctrl.close(); else ctrl.error(e);
      }
    },
  });
  return { toDevice: t.toDevice, fromDevice, disconnect: () => t.disconnect() } as Types.Transport;
}

/** Ports that are probably a radio (USB serial adapters), vs. the computer's own (debug console, Bluetooth audio...). */
export function isLikelyRadioPort(p: { path: string; vendorId?: string }) {
  if (/debug-console|Bluetooth-Incoming-Port/i.test(p.path)) return false;
  return /usbmodem|usbserial|wchusbserial|SLAB_USBtoUART|ttyACM|ttyUSB|cu\.usb|^COM\d+$/i.test(p.path) || !!p.vendorId;
}

type SerialInfo = { path: string; manufacturer?: string; vendorId?: string };
const linuxUsbSerial = () => readdirSync("/dev").filter((n) => /^tty(ACM|USB)\d+$/.test(n)).map((n) => `/dev/${n}`);

/**
 * USB serial ports on this machine, likely radios first. On Linux, serialport lists ports with `udevadm`, which a
 * container usually lacks (and its udev database misses devices passed in with --device), so /dev/ttyACM* and
 * /dev/ttyUSB* are added from /dev, and a failed listing only counts when nothing is found there either.
 */
export async function listSerialPorts(deps: { list?: () => Promise<SerialInfo[]>; platform?: string; devices?: () => string[] } = {}) {
  const list = deps.list ?? (async () => (await import("serialport")).SerialPort.list());
  const linux = (deps.platform ?? process.platform) === "linux";
  let ports: SerialInfo[] = [];
  try { ports = await list(); }
  catch (e) { if (!linux) throw e; }
  if (linux) {
    let extra: string[] = [];
    try { extra = (deps.devices ?? linuxUsbSerial)(); } catch { /* no /dev to read */ }
    for (const path of extra) if (!ports.some((p) => p.path === path)) ports.push({ path });
  }
  return ports
    .map((p) => ({ path: p.path, manufacturer: p.manufacturer, vendorId: p.vendorId, likely: isLikelyRadioPort(p) }))
    .sort((a, b) => Number(b.likely) - Number(a.likely) || a.path.localeCompare(b.path));
}

/** Nearby Meshtastic (or MeshCore) radios over Bluetooth. */
export async function scanBluetooth(ms: number, kind?: Kind) {
  return (await import("./transport-ble.js")).scanBle(ms, kind);
}
