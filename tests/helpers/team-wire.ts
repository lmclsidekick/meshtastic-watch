// Team beacons and alerts as teammates send them (see src/team.ts for the layouts), built byte by byte.

const str = (s: string) => { const b = Buffer.from(s, "utf8"); return [b.length, ...b]; };
const u16 = (v: number) => [(v >> 8) & 0xff, v & 0xff];
const i32 = (v: number) => { const b = Buffer.alloc(4); b.writeInt32BE(v | 0); return [...b]; };
const i16 = (v: number) => { const b = Buffer.alloc(2); b.writeInt16BE(v); return [...b]; };
const deg = (d: number) => Math.round(d * 1e7);

export function teamPosition(o: {
  num: number; callsign: string; lat?: number; lon?: number; flags?: number; alt?: number; speed?: number; heading?: number;
  accuracy?: number; battery?: number; role?: number; color?: number; status?: number; tail?: number[];
}) {
  const none = o.lat == null;
  const flags = (o.flags ?? 0) | (o.alt != null ? 0x01 : 0) | (o.speed != null ? 0x02 : 0);
  return Uint8Array.from([0x50, ...i32(o.num), flags, ...i32(none ? 0x7fffffff : deg(o.lat!)), ...i32(none ? 0x7fffffff : deg(o.lon!)),
    ...i16(o.alt ?? 0), Math.round((o.speed ?? 0) * 2), Math.round(((o.heading ?? 0) * 256) / 360) & 0xff, o.accuracy ?? 5,
    o.battery ?? 255, (((o.role ?? 0) & 0x0f) << 4) | ((o.color ?? 0) & 0x0f), o.status ?? 0, ...str(o.callsign), ...(o.tail ?? [])]);
}

export function teamAlert(o: { num: number; id: number; active: boolean; type?: number; lat?: number; lon?: number; callsign: string; note?: string; nonce?: number }) {
  const pos = o.lat != null;
  const state = (o.active ? 0x01 : 0) | (pos ? 0x02 : 0) | (o.nonce != null ? 0x04 : 0) | ((o.type ?? 0) << 4);
  return Uint8Array.from([0x53, ...i32(o.num), ...u16(o.id), state, ...i32(pos ? deg(o.lat!) : 0), ...i32(pos ? deg(o.lon!) : 0), 10,
    ...str(o.callsign), ...str(o.note ?? ""), ...(o.nonce != null ? [o.nonce] : [])]);
}

/** A text team beacon (#TEL:): lat, lon (int32 BE, x1e7), radio battery code, phone battery, forwarding byte. */
export function teamTel(lat: number, lon: number, radioBattery = 0, phoneBattery = 0) {
  return "#TEL:" + Buffer.from([...i32(deg(lat)), ...i32(deg(lon)), radioBattery, phoneBattery, 0]).toString("base64").replace(/=+$/, "");
}
