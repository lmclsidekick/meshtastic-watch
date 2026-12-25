// Team traffic: position beacons and alerts (SOS...) that teammates' apps and radios send on a private team channel.
// Watch only reads them; it never sends any.
//
// Team beacons are channel data (GRP_DATA) of type 0x5654 ('VT'). Every message starts with its kind and the first
// 4 bytes of the sender's public key (a MeshCore node number here). Integers are big-endian, coordinates degrees x 1e7,
// strings a length byte then UTF-8:
//   position [0x50][key4][flags][lat i32][lon i32][alt i16][speed u8][heading u8][accuracy u8][battery u8]
//            [role<<4|colour][status][callsign]  then, by flag: [added role u8] (0x20), [reach block] (0x40), [seq u16] (0x80)
//   alert    [0x53][key4][alertId u16][active 0x01|position 0x02|nonce 0x04|type<<4][lat i32][lon i32][accuracy u8]
//            [callsign][note][nonce u8]?
// Text team beacons are channel text instead: "Name: #TEL:<unpadded base64 of 11 bytes>" (and #T:, the same first 10).

/** GRP_DATA data type of team traffic ('VT'). */
export const TEAM_DATA_TYPE = 0x5654;

export const TEAM_ROLES = ["Team member", "Team lead", "Medic", "Navigator", "Comms", "Driver / vehicle", "Security", "Observer", "Command / HQ", "Press"];
/** Team colours (ATAK's palette), by the index sent. */
export const TEAM_COLORS: { name: string; hex: string }[] = [
  { name: "Cyan", hex: "#00bcd4" }, { name: "White", hex: "#ffffff" }, { name: "Yellow", hex: "#ffeb3b" },
  { name: "Orange", hex: "#ff9800" }, { name: "Magenta", hex: "#e040fb" }, { name: "Red", hex: "#f44336" },
  { name: "Maroon", hex: "#8b1a1a" }, { name: "Purple", hex: "#7e57c2" }, { name: "Dark blue", hex: "#1a237e" },
  { name: "Blue", hex: "#2196f3" }, { name: "Teal", hex: "#009688" }, { name: "Green", hex: "#4caf50" },
  { name: "Dark green", hex: "#1b5e20" }, { name: "Brown", hex: "#795548" },
];
export const TEAM_STATUS = ["", "OK", "Busy", "Need help", "Returning", "Resting"];
export const TEAM_ALERTS = ["SOS / 911", "In contact", "Ring the bell", "Geofence breached", "Alert"];

/** What a node's team beacons say, kept on the node. */
export interface TeamInfo {
  callsign: string;
  role: string;
  /** The team colour, as #rrggbb. */
  color: string;
  status?: string;
  /** Battery, percent. */
  battery?: number;
  /** m/s and degrees, when sent. */
  speed?: number; heading?: number;
  /** An SOS of theirs is active. */
  sos?: boolean;
  /** The position came from the radio's own GPS, not the phone's. */
  fromRadio?: boolean;
  /** From a text team beacon (#TEL:) rather than channel data. */
  format?: "text";
  /** The channel (slot) the beacon came on, and when it was heard. */
  channel?: number; at: number;
}

export interface TeamPosition {
  kind: "position"; num: number; callsign: string;
  /** Missing: the member has no fix and no location set. */
  lat?: number; lon?: number; alt?: number;
  speed?: number; heading?: number; accuracy: number; battery?: number;
  role: string; color: string; status?: string; sos: boolean; fromRadio: boolean;
}
export interface TeamAlert {
  kind: "alert"; num: number; id: number; active: boolean; type: string;
  lat?: number; lon?: number; callsign: string; note: string;
}

const NO_POSITION = 0x7fffffff;

/** Reads a buffer from the front; every read past the end makes ok false. */
class Reader {
  i = 0; ok = true;
  constructor(private b: Uint8Array) {}
  has(n: number) { return this.i + n <= this.b.length; }
  u8() { if (!this.has(1)) { this.ok = false; return 0; } return this.b[this.i++]; }
  u16() { return (this.u8() << 8) | this.u8(); }
  i16() { const v = this.u16(); return v & 0x8000 ? v - 0x10000 : v; }
  i32() { return ((this.u8() << 24) | (this.u8() << 16) | (this.u8() << 8) | this.u8()) | 0; }
  u32() { return this.i32() >>> 0; }
  str() {
    const n = this.u8();
    if (!this.has(n)) { this.ok = false; return ""; }
    const s = Buffer.from(this.b.subarray(this.i, this.i + n)).toString("utf8");
    this.i += n;
    return s;
  }
}

const role = (id: number) => TEAM_ROLES[id] ?? `Team role ${id}`;
const color = (i: number) => (TEAM_COLORS[i] ?? TEAM_COLORS[0]).hex;
const coord = (lat: number, lon: number) => (Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? { lat, lon } : null);

/** One team message (the data of a GRP_DATA of type TEAM_DATA_TYPE). Null: another kind, or one that can't be read. */
export function parseTeamData(data: Uint8Array): TeamPosition | TeamAlert | null {
  const r = new Reader(data), kind = r.u8();
  if (kind === 0x50) {
    if (data.length < 23) return null;
    const num = r.u32(), flags = r.u8(), rawLat = r.i32(), rawLon = r.i32();
    const alt = r.i16(), speed = r.u8() / 2, heading = (r.u8() * 360) / 256, accuracy = r.u8(), battery = r.u8();
    const rc = r.u8(), status = r.u8(), callsign = r.str();
    if (!r.ok) return null;
    const none = rawLat === NO_POSITION && rawLon === NO_POSITION;
    const pos = none ? null : coord(rawLat / 1e7, rawLon / 1e7);
    if (!none && !pos) return null;
    let roleId = rc >> 4;
    if (roleId === 15) { roleId = flags & 0x20 && r.has(1) ? r.u8() : 0; if (roleId > 24) roleId = 0; }
    return {
      kind: "position", num, callsign: callsign.trim(), ...(pos ?? {}),
      ...(flags & 0x01 && pos ? { alt } : {}), ...(flags & 0x02 ? { speed, heading: Math.round(heading) } : {}),
      accuracy, ...(battery !== 255 ? { battery: Math.min(battery, 100) } : {}),
      role: role(roleId), color: color(rc & 0x0f), ...(TEAM_STATUS[status] ? { status: TEAM_STATUS[status] } : {}),
      sos: !!(flags & 0x08), fromRadio: !!(flags & 0x04),
    };
  }
  if (kind === 0x53) {
    if (data.length < 18) return null;
    const num = r.u32(), id = r.u16(), state = r.u8(), lat = r.i32() / 1e7, lon = r.i32() / 1e7;
    r.u8(); // accuracy
    const callsign = r.str(), note = r.str();
    if (!r.ok) return null;
    const pos = state & 0x02 ? coord(lat, lon) : null;
    return { kind: "alert", num, id, active: !!(state & 0x01), type: TEAM_ALERTS[state >> 4] ?? "Alert", ...(pos ?? {}),
      callsign: callsign.trim(), note: note.trim() };
  }
  return null;
}

/** A text team beacon's position (the text after "Name: "): #TEL: or #T:. Null when it isn't one, or can't be read. */
export function parseTeamTel(text: string): { lat: number; lon: number; batteryMv?: number; fromRadio: boolean } | null {
  const m = /^#(TEL|T):([A-Za-z0-9+/_-]+)=*$/.exec(text.trim());
  if (!m) return null;
  const b = Buffer.from(m[2].replace(/-/g, "+").replace(/_/g, "/"), "base64");
  if (b.length < (m[1] === "TEL" ? 11 : 10)) return null;
  const pos = coord(b.readInt32BE(0) / 1e7, b.readInt32BE(4) / 1e7);
  if (!pos) return null;
  // radio battery: 0/1 unknown, else (mV - 2750) / 6 + 2; a phone battery of 0xFF marks a radio on its own GPS
  const mv = b[8] > 1 ? (b[8] - 2) * 6 + 2750 : undefined;
  return { ...pos, ...(mv != null ? { batteryMv: mv } : {}), fromRadio: b[9] === 0xff };
}
