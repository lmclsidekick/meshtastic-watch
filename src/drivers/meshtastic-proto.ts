// Pure Meshtastic helpers: protobuf names, packet fields and encodings (no device, no state).
import { Protobuf } from "@meshtastic/core";
import { create, toBinary } from "@bufbuild/protobuf";

/** Protobuf base-128 varint. */
export const varint = (v: number) => { const b: number[] = []; v >>>= 0; while (v > 0x7f) { b.push((v & 0x7f) | 0x80); v >>>= 7; } b.push(v); return b; };
/** A one-field AdminMessage carrying a uint32 (e.g. set_favorite_node = 39, remove_favorite_node = 40). */
export const adminU32 = (field: number, v: number) => new Uint8Array([...varint(field << 3), ...varint(v)]);
export const FAVORITE_SET = 39, FAVORITE_REMOVE = 40;

/** Traceroute SNRs arrive as dB x4; -128 means unknown. */
export const decodeSnr = (a: number[] = []) => a.map((v) => (v === -128 ? null : v / 4));

/** Hops a packet travelled, or null when the sender's firmware doesn't report hop_start. */
export const packetHops = (p: { hopStart?: number; hopLimit?: number }) => (p.hopStart ? p.hopStart - (p.hopLimit ?? 0) : null);

export const portName = (portnum: number | undefined) =>
  portnum === undefined ? "ENCRYPTED" : (Protobuf.Portnums.PortNum[portnum] ?? String(portnum));

const ROUTING_TEXT: Record<string, string> = {
  TIMEOUT: "No response", MAX_RETRANSMIT: "No response after retries", NO_ROUTE: "No route to node",
  NO_RESPONSE: "Node did not answer", NO_CHANNEL: "Node is on a different channel", RATE_LIMIT_EXCEEDED: "Rate limited by the mesh",
};
/** Human text for a send failure: either { error: Routing_Error } from the packet queue, or an Error. */
export function routingError(e: any): string {
  const name = typeof e?.error === "number" ? Protobuf.Mesh.Routing_Error[e.error] : undefined;
  if (name) return ROUTING_TEXT[name] ?? name;
  return String(e?.message ?? e);
}

/** Browser message for one heard MeshPacket. relayNode = last byte of the node that handed it to us (firmware 2.5+). */
export function packetMessage(p: any, now = Date.now()) {
  const portnum = p.payloadVariant?.case === "decoded" ? p.payloadVariant.value.portnum : undefined;
  return {
    type: "packet" as const, id: p.id, from: p.from, to: p.to, snr: p.rxSnr, rssi: p.rxRssi, hops: packetHops(p),
    relay: p.relayNode || null, mqtt: !!p.viaMqtt, port: portName(portnum), time: now,
  };
}

/**
 * The usable readings in an environment telemetry packet (°C, %, hPa, MΩ), or null when there are none.
 * Protobuf reports a field the sensor doesn't have as 0, so a humidity, pressure or gas value of 0 means "absent",
 * and a temperature of exactly 0 only counts when another sensor value came with it. Impossible values are dropped.
 */
export function environmentReading(m: any) {
  const pick = (v: unknown, lo: number, hi: number) =>
    (typeof v === "number" && Number.isFinite(v) && v >= lo && v <= hi ? Math.round(v * 100) / 100 : null);
  const humidity = pick(m.relativeHumidity, 0.01, 100), pressure = pick(m.barometricPressure, 300, 1100), gasResistance = pick(m.gasResistance, 0.0001, 100_000);
  const others = humidity != null || pressure != null || gasResistance != null;
  const t = pick(m.temperature, -60, 125);
  const temperature = t === 0 && !others ? null : t;
  return temperature == null && !others ? null : { temperature, humidity, pressure, gasResistance };
}

/** A node's role as Meshtastic names it ("CLIENT", "ROUTER_LATE"...), or undefined. */
export function roleName(role: unknown): string | undefined {
  return typeof role === "number" ? Protobuf.Config.Config_DeviceConfig_Role[role] : undefined;
}
/** A hardware model for display ("HELTEC_V3" -> "HELTEC V3"); undefined when unknown or unset. */
export function hwName(model: unknown): string | undefined {
  const raw = typeof model === "number" && model > 0 ? Protobuf.Mesh.HardwareModel[model] : undefined;
  return raw ? raw.replace(/_/g, " ") : undefined;
}
/** Altitude in metres, or undefined when missing or impossible (protobuf sends 0 for "not set", so 0 is treated as unknown). */
export const altitude = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v !== 0 && v > -500 && v < 12_000 ? Math.round(v) : undefined);

/** "LONG_FAST" -> "LongFast", the way Meshtastic apps name the primary channel when it has no name. */
export function presetName(preset: number | undefined): string | undefined {
  const raw: string | undefined = preset == null ? undefined : Protobuf.Config.Config_LoRaConfig_ModemPreset[preset];
  return raw ? raw.toLowerCase().split("_").map((w: string) => w[0].toUpperCase() + w.slice(1)).join("") : undefined;
}

/** Our own User, as sent in NodeInfo packets (with its public key, so other nodes keep it). */
export function encodeUser(user: unknown): Uint8Array {
  return toBinary(Protobuf.Mesh.UserSchema, create(Protobuf.Mesh.UserSchema, user as any));
}
/** A request for a node's device telemetry (battery, voltage, channel use). */
export const deviceTelemetryRequest = () =>
  toBinary(Protobuf.Telemetry.TelemetrySchema, create(Protobuf.Telemetry.TelemetrySchema, { variant: { case: "deviceMetrics", value: {} } }));

/**
 * While the radio sends its node list, the library also re-sends each stored position and user as if it were a packet
 * from that node to itself. Those are saved data, not something heard now. (A real packet never goes from a node to itself.)
 */
export const fromRadioDb = (p: { from?: number; to?: number }) => p.from != null && p.from === p.to;
