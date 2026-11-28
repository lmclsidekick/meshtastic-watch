// What a "radio connection" is, and how to open one.
// Transports are loaded only when used: Bluetooth (noble) and USB (serialport) have native parts that may be
// missing (e.g. a machine without Bluetooth support), and a WiFi-only setup shouldn't need them.
import type { Types } from "@meshtastic/core";

export const MODES = ["ble", "serial", "tcp"] as const;
export type Mode = (typeof MODES)[number];
export interface Connection { mode: Mode; target: string }

export const DEFAULT_TCP_PORT = 4403;

/** Stable key for a connection, e.g. "ble:Meshtastic_dd24". */
export const connKey = (c: Connection) => `${c.mode}:${c.target}`;

/** Human label, e.g. "Bluetooth Meshtastic_dd24". */
export function connLabel(c: Connection) {
  const kind = c.mode === "ble" ? "Bluetooth" : c.mode === "serial" ? "USB" : "WiFi";
  return `${kind} ${c.target || "(first radio found)"}`;
}

/** "host" or "host:port" (IPv6 in brackets: "[fe80::1]:4403"). */
export function parseTcpTarget(t: string): { host: string; port: number } {
  const v6 = t.match(/^\[(.+)\](?::(\d+))?$/);
  if (v6) return { host: v6[1], port: v6[2] ? Number(v6[2]) : DEFAULT_TCP_PORT };
  const m = t.match(/^([^:]+):(\d+)$/);
  return m ? { host: m[1], port: Number(m[2]) } : { host: t, port: DEFAULT_TCP_PORT };
}

/** Validate untrusted input (from the page or the command line). Throws with a readable message. */
export function validConnection(x: any): Connection {
  const mode = String(x?.mode ?? "");
  const target = String(x?.target ?? "").trim();
  if (!(MODES as readonly string[]).includes(mode)) throw new Error(`Connection type must be one of: ${MODES.join(", ")}`);
  if (target.length > 200 || /[\u0000-\u001f]/.test(target)) throw new Error("That address doesn't look right");
  if (mode === "tcp") {
    if (!target) throw new Error("Enter the radio's WiFi address, e.g. 192.168.1.50");
    const { host, port } = parseTcpTarget(target);
    if (!host || !/^[A-Za-z0-9.\-:%]+$/.test(host)) throw new Error("That WiFi address doesn't look right");
    if (!(port >= 1 && port <= 65535)) throw new Error("Port must be 1 to 65535");
  }
  if (mode === "serial" && !target) throw new Error("Choose a USB port, e.g. /dev/tty.usbmodem1101");
  return { mode: mode as Mode, target };
}

/** Open the transport for a connection. */
export async function openTransport(c: Connection): Promise<Types.Transport> {
  if (c.mode === "serial") return (await import("@meshtastic/transport-node-serial")).TransportNodeSerial.create(c.target);
  if (c.mode === "ble") return (await import("./transport-ble.js")).TransportNodeBle.create(c.target);
  const { host, port } = parseTcpTarget(c.target);
  return (await import("@meshtastic/transport-node")).TransportNode.create(host, port);
}

/** USB serial ports on this machine. */
export async function listSerialPorts() {
  const { SerialPort } = await import("serialport");
  return (await SerialPort.list()).map((p) => ({ path: p.path, manufacturer: p.manufacturer, vendorId: p.vendorId }));
}

/** Nearby Meshtastic radios over Bluetooth. */
export async function scanBluetooth(ms: number) {
  return (await import("./transport-ble.js")).scanBle(ms);
}
