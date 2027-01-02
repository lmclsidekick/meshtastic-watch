// The MeshCore radio driver (companion radio firmware, via meshcore.js): contacts become nodes, channel and direct
// messages go to history, and sending uses the radio's own commands.
//
// MeshCore identifies nodes by a 32-byte public key. The app keys everything by a 32-bit number, so a node's number is
// the first 4 bytes of its key; the full key is kept (node_keys) because it is needed to send a direct message.
import { createDecipheriv, createHash, createHmac, randomBytes } from "node:crypto";
import { Constants } from "@liamcottle/meshcore.js";
import type { MeshState, NodeState, TelemetryReading } from "../state.js";
import { Stages, secs } from "../stages.js";
import type { MessagePath, PathHop } from "../db.js";
import { channelKind } from "../channels.js";
import { MEDIA_DATA_TYPE, mediaPiece, mediaRequest, mediaRequestOf, type MediaRoute } from "../media.js";
import { MEDIA_CHANNEL_PATH_MAX, MEDIA_RAW_PATH_MAX, type MediaTarget } from "../media-send.js";
import { parseReaction, reactionHashes, reactionText, type ReactionHashes } from "../reactions.js";
import { MCOIMG_DATA_TYPE, MCOIMG_CHANNEL_DATA_MAX, CHANNEL_DATA_MIN_FIRMWARE, mcoimgChannelData, mcoimgFromChannelData, mcoimgText } from "../mcoimg.js";
import { TEAM_DATA_TYPE, parseTeamData, parseTeamTel, type TeamAlert, type TeamInfo, type TeamPosition } from "../team.js";
import { isOneEmoji, checkPatch, tooLong, type Caps, type NodeStatus, type RadioDriver, type Reply, type RadioSettings, type SettingField } from "./types.js";
import { MESHCORE_PRESETS } from "./meshcore-presets.js";

/** A meshcore.js connection (Connection subclass), already connected. */
export type MeshCoreConnection = any;

/** The longest repeater command, in bytes (the firmware takes up to 160 of text, less the reply tag). */
export const REPEATER_COMMAND_MAX = 150;

export const MESHCORE = {
  /**
   * A command the radio doesn't answer within this fails (meshcore.js itself waits forever). Reading the contacts
   * fails only when the radio goes this long without sending the next one: a long list over Bluetooth takes longer.
   */
  commandTimeoutMs: 15_000,
  /** A command taking this long or more from asking to answer is logged: how long it waited in line, and for the radio. */
  slowCommandMs: 1_000,
  /** How often to read this radio's battery; it also checks that the radio still answers. */
  pollMs: 5 * 60_000,
  /** Extra wait on top of the radio's own estimate before a direct message counts as unconfirmed. */
  ackGraceMs: 15_000,
  /** Adverts from nodes not in the list yet are collected for this long, then the contacts are read once. */
  contactsDebounceMs: 3_000,
  /** Channel slots read from a radio that doesn't say how many it has (newer firmware does: usually 40). */
  channels: 8,
  /** Copies of the same packet heard within this time (repeaters passing it on) count as one packet. */
  repeatWindowMs: 60_000,
  /** One ping at a time every this long (each one uses mesh airtime). */
  pingCooldownMs: 30_000,
  /** Wait this long on top of the radio's own estimate for a ping's answer (and never longer than pingMaxWaitMs). */
  pingGraceMs: 10_000,
  pingMaxWaitMs: 60_000,
  /**
   * A login or status request waits at least this long for the node's answer: a busy radio can pass on what it
   * hears many seconds late, beyond its own estimate.
   */
  askMinWaitMs: 30_000,
  /**
   * A path discovery floods the mesh and its answer comes back the same way; the radio's estimate (a few seconds)
   * doesn't allow for a large busy mesh, so wait at least this long.
   */
  pingFloodMinWaitMs: 30_000,
  /**
   * A command to a repeater logged in to as admin is sent this many times in all when no answer comes (each try
   * waits like a login does); an answer to any try is taken.
   */
  repeaterTries: 2,
  /** A route learned from a node's advert is trusted for this long (repeaters advertise every few hours). */
  advertRouteMaxAgeMs: 14 * 86_400_000,
  /** The radio's clock is set from this PC's when it is off by more than this. */
  clockSkewS: 60,
  /** One advert (the Scan button) every this long: it floods the whole mesh. */
  advertCooldownMs: 10 * 60_000,
};
const BROADCAST = 0xffffffff;

export const keyHex = (k: Uint8Array) => Buffer.from(k).toString("hex");
export const keyBytes = (hex: string) => new Uint8Array(Buffer.from(hex, "hex"));
/** A node's number: the first 4 bytes of its public key (or of a 6-byte key prefix). */
export const numOfKey = (k: ArrayLike<number>) => ((k[0] << 24) | (k[1] << 16) | (k[2] << 8) | k[3]) >>> 0;

/** The most channel slots read, whatever the radio says it has. */
const MAX_CHANNEL_SLOTS = 64;
const ROLES: Record<number, string> = { 1: "COMPANION", 2: "REPEATER", 3: "ROOM", 4: "SENSOR" };
/** MeshCore has no short names: the first 4 characters of the name (spaces removed), for the node's badge. */
/**
 * A repeater's answer to a command: the command text type. Older firmware sent the type shifted up two bits, as in
 * the packet's own flags byte (4).
 */
export const isCliReply = (t: unknown) => t === Constants.TxtTypes.CliData || t === Constants.TxtTypes.CliData << 2;

/** A command as logged: what it reads or sets, never the value set (it may be a password). */
export function describeCommand(line: string) {
  const w = line.trim().split(/\s+/);
  return w[0].toLowerCase() === "set" || /password/i.test(w[0]) ? w.slice(0, 2).join(" ") + (w.length > 2 ? " …" : "") : w.slice(0, 2).join(" ");
}

export function shortName(name: string | undefined): string | undefined {
  const chars = Array.from((name ?? "").replace(/\s+/g, ""));
  return chars.length ? chars.slice(0, 4).join("") : undefined;
}
/** Channel messages carry the sender only as a "Name: " prefix on the text. */
/** A MeshCore reply: the phone app starts it with "@[Name] ", naming whose message it answers. */
export function splitMention(text: string): { name?: string; text: string } {
  const m = text.match(/^@\[([^\]\n]{1,40})\] ?([\s\S]*)$/);
  return m && m[2] ? { name: m[1], text: m[2] } : { text };
}
/** How long back an "@[Name]" reply, or a phone app's reaction, looks for the message it answers. */
const MENTION_WINDOW_MS = 24 * 3600_000;
/** A message's reaction hashes, from the sender's timestamp (seconds; missing or 0: not known) and the text as sent. */
function hashesOf(ts: unknown, name: string | undefined, text: string): { react?: ReactionHashes } {
  const t = Number(ts) >>> 0;
  return t ? { react: reactionHashes(t, name, text) } : {};
}
/** A channel message's logged packet still gives its route if the radio hands the message over within this. */
const HEARD_TEXT_MS = 10 * 60_000;
/** Someone else's channel message heard as a packet: its route and repeats so far, and its message once the radio hands it over. */
interface HeardText { path: MessagePath; at: number; mid?: number }
/**
 * What a received message itself says about its way here: hops (path length; 0xFF when it came along a known route,
 * which doesn't say how many), and the signal (newer firmware).
 */
function arrived(m: { pathLen?: number; snr?: number | null }): MessagePath {
  const len = Number(m.pathLen), snr = typeof m.snr === "number" && Number.isFinite(m.snr) ? m.snr : undefined;
  return { hops: !Number.isInteger(len) || len === 0xff ? null : len & 63, ...(snr != null ? { snr } : {}) };
}
export function splitSender(text: string): { name?: string; text: string } {
  const m = text.match(/^([^:\n]{1,40}): ([\s\S]*)$/);
  return m ? { name: m[1], text: m[2] } : { text };
}
/**
 * A route as the radio stores it: a length byte (top 2 bits: hash size - 1, low 6 bits: how many hops; -1 or 0xFF:
 * no route known, the radio floods) and the hops' key prefixes. Returns the hops, or undefined when there's no route.
 */
export function routeHops(len: number, bytes: ArrayLike<number>): Uint8Array[] | undefined {
  if (len < 0 || len === 0xff) return undefined;
  const size = (len >> 6) + 1, count = len & 63, b = Uint8Array.from(bytes);
  if (size > 3 || count * size > b.length) return undefined;
  return Array.from({ length: count }, (_, i) => b.subarray(i * size, (i + 1) * size));
}
/**
 * A route typed in: each repeater's key prefix in hex, the first repeater from this radio first ("a1,b2,c3", or
 * spaces, or "›"). All hops the same size: 1, 2 or 3 bytes (2 and 3 need firmware that takes them). Blank: none
 * between, the repeater is in direct range. Returns the radio's length byte and the path bytes.
 */
export function parseRoutePath(text: string): { len: number; bytes: Uint8Array; hops: string[] } {
  const hops = text.trim().split(/[\s,>›→]+/).filter(Boolean).map((h) => h.toLowerCase());
  if (!hops.length) return { len: 0, bytes: new Uint8Array(0), hops };
  const bad = hops.find((h) => !/^([0-9a-f]{2}){1,3}$/.test(h));
  if (bad) throw new Error(`"${bad}" isn't a repeater's key prefix: 2, 4 or 6 hex digits, as in a1 or a1b2`);
  const size = hops[0].length / 2;
  if (hops.some((h) => h.length / 2 !== size)) throw new Error("Give every hop the same number of hex digits");
  if (hops.length > 63 || hops.length * size > 64) throw new Error(`At most ${Math.floor(64 / size)} hops of ${size} byte${size > 1 ? "s" : ""}`);
  return { len: ((size - 1) << 6) | hops.length, bytes: Uint8Array.from(Buffer.from(hops.join(""), "hex")), hops };
}
/**
 * A path set for photo and voice pieces: as parseRoutePath, or "direct" for no repeaters between. A full piece nearly
 * fills the radio's frame, so only `maxBytes` of path fit beside it. Returns the path as kept ("a1,b2" or "direct").
 */
export function parseMediaPath(text: string, maxBytes: number): MediaRoute & { path: string } {
  const { len, bytes, hops } = parseRoutePath(/^\s*direct\s*$/i.test(text) ? "" : text);
  if (bytes.length > maxBytes) {
    const size = (len >> 6) + 1, most = Math.floor(maxBytes / size);
    throw new Error(`That path is too long for photo and voice pieces: at most ${most} repeater${most === 1 ? "" : "s"} of ${size * 2} hex digits here`);
  }
  return { len, bytes, path: hops.join(",") || "direct" };
}
/** How a message, login, status request or command goes to a node: the radio's saved path, always flood, or a path set here. */
export type RepeaterRoute = { mode: "direct" | "flood" | "path"; path?: string };

const int8 = (v: number) => (v > 127 ? v - 256 : v);
/** "3 min ahead", "2 days behind"... */
function fmtSkew(secs: number) {
  const a = Math.abs(secs), n = a >= 86_400 ? `${Math.round(a / 86_400)} days` : a >= 3600 ? `${Math.round(a / 3600)} h` : `${Math.round(a / 60)} min`;
  return `${n} ${secs < 0 ? "behind" : "ahead"}`;
}

/**
 * A region (flood scope): repeaters can be set to pass on only flood messages tagged with their region's code, so
 * an untagged message stops at the first such repeater. The tag is made from a 16-byte key: the start of
 * SHA-256("#<region>"), as the MeshCore app and firmware make it. Names are kept without the "#".
 */
export const regionKey = (name: string) => createHash("sha256").update(`#${name}`).digest().subarray(0, 16);
/** Command codes for the region: 54 set it for this connection (v8+), 63 save it on the radio, 64 read the saved one. */
const SET_FLOOD_SCOPE = 54, SET_DEFAULT_FLOOD_SCOPE = 63, GET_DEFAULT_FLOOD_SCOPE = 64, DEFAULT_FLOOD_SCOPE = 28;
const ERR_UNSUPPORTED = 1;
/** A command for the radio's own command line: [0x42][text]; its reply: [29][text], starting with the tag sent. */
const RUN_CLI_COMMAND = 0x42, CLI_REPLY = 29;
/**
 * Newer settings commands: 38 the "other" settings in one (adding contacts by hand, who may ask for telemetry, the
 * position in adverts, extra delivery confirmations), 40/41 read and set the radio's custom settings (21 answers), 60
 * the frequencies it allows client repeat on (26 answers), 61 the path hash size, 19 restart.
 */
const SET_OTHER_PARAMS = 38, GET_CUSTOM_VARS = 40, SET_CUSTOM_VAR = 41, CUSTOM_VARS = 21, GET_REPEAT_FREQS = 60, REPEAT_FREQS = 26,
  SET_PATH_HASH_MODE = 61, REBOOT = 19;
/** Who may ask this radio for each kind of telemetry: 2 bits each in its telemetry byte (battery, location, sensors). */
const TELEMETRY_CHOICES = [{ value: 0, label: "Nobody" }, { value: 1, label: "Only contacts you allow" }, { value: 2, label: "Everyone" }];
/** The radio's custom settings, as it lists them ("gps:1,gps_interval:900", NUL-ended): by name. */
export function parseCustomVars(data: Uint8Array): Record<string, string> {
  const end = data.indexOf(0), text = Buffer.from(data.subarray(0, end < 0 ? data.length : end)).toString("utf8"), out: Record<string, string> = {};
  for (const part of text.split(",")) {
    const i = part.indexOf(":");
    if (i > 0) out[part.slice(0, i).trim()] = part.slice(i + 1).trim();
  }
  return out;
}
/** The frequency ranges a radio allows client repeat on: pairs of kHz (u32 little-endian). */
export function parseRepeatFreqs(data: Uint8Array): { lo: number; hi: number }[] {
  const b = Buffer.from(data), out: { lo: number; hi: number }[] = [];
  for (let i = 0; i + 8 <= b.length; i += 8) out.push({ lo: b.readUInt32LE(i), hi: b.readUInt32LE(i + 4) });
  return out;
}
const fmtMhz = (khz: number) => `${+(khz / 1000).toFixed(3)}`;
/** Send channel data (pictures): [62][channel][path length, 0xFF: flood][data type u16 LE][data]. */
const SEND_CHANNEL_DATA = 62, FLOOD = 0xff, SEND_RAW_DATA = 25;
/**
 * The longest message text, in bytes (firmware MAX_TEXT_LEN). On a channel it includes the "<radio name>: " the radio
 * puts in front, and the radio silently cuts off the rest; a longer direct message is refused.
 */
export const MESHCORE_TEXT_MAX = 160;

/** MeshCore packet payload types (header bits 2-5), named as the firmware names them. */
const PAYLOAD_TYPES = ["REQ", "RESPONSE", "TXT_MSG", "ACK", "ADVERT", "GRP_TXT", "GRP_DATA", "ANON_REQ", "PATH", "TRACE", "MULTIPART", "CONTROL"];

/**
 * The header of a packet the radio heard over the air (as the radio logs it): its type, whether it was flooded (then
 * `path` lists the repeaters it passed, oldest first) or sent along a set route (then `path` is the rest of the route),
 * and the payload. Each path entry is the first 1-3 bytes of that repeater's public key. Null when it can't be read.
 */
export function parseRxPacket(raw: Uint8Array): { type: string; typeNum: number; flood: boolean; path: Uint8Array[]; payload: Uint8Array; scope?: number } | null {
  if (raw.length < 2) return null;
  const header = raw[0], route = header & 3, t = (header >> 2) & 0x0f;
  let i = route === 0 || route === 3 ? 5 : 1; // routes 0 and 3 carry two 2-byte transport codes first
  if (i >= raw.length) return null;
  // The first transport code is the region (flood scope) code, little-endian; 0 means none
  const scope = i === 5 ? raw[1] | (raw[2] << 8) : 0;
  const pathLen = raw[i++], size = (pathLen >> 6) + 1, count = pathLen & 63;
  if (size > 3 || i + count * size > raw.length) return null;
  const path = Array.from({ length: count }, (_, k) => raw.subarray(i + k * size, i + (k + 1) * size));
  return { type: t === 15 ? "RAW_CUSTOM" : PAYLOAD_TYPES[t] ?? `TYPE_${t}`, typeNum: t, flood: route <= 1, path, payload: raw.subarray(i + count * size),
    ...(scope ? { scope } : {}) };
}

/**
 * The region code a packet tagged with this region carries (firmware TransportKey::calcTransportCode): the first two
 * bytes of HMAC-SHA256(region key, payload type, payload), little-endian, with 0 and 0xFFFF kept free.
 */
export function regionCode(key: Uint8Array, typeNum: number, payload: Uint8Array): number {
  const d = createHmac("sha256", key).update(Uint8Array.of(typeNum)).update(payload).digest();
  const code = d[0] | (d[1] << 8);
  return code === 0 ? 1 : code === 0xffff ? 0xfffe : code;
}

/** Region names as typed in the settings ("#sea, pnw wa"): without "#", one each, in order. */
/**
 * The model and firmware version in the radio's device info: the firmware sends the model padded with zero bytes
 * (40), then its version (20, e.g. "v1.19.0.1-halo-keym"), and newer firmware a few setting bytes after.
 */
export function deviceModel(raw: string): { model?: string; version?: string } {
  const parts = String(raw).split("\0").map((p) => p.replace(/[\x00-\x1f\x7f]/g, "").trim()).filter(Boolean);
  const version = parts.slice(1).find((p) => /^v?\d+\.\d+/i.test(p));
  return { ...(parts[0] ? { model: parts[0] } : {}), ...(version ? { version } : {}) };
}

/** The firmware as shown: its version and build date ("1.19.0.1-halo-keym, built 05-Dec-2026"), else its version code. */
export function firmwareLabel(code: unknown, built: string, version?: string): string {
  return version ? `${version.replace(/^v/i, "")}${built ? `, built ${built}` : ""}` : `v${code} ${built}`.trim();
}

export function regionNames(text: string): string[] {
  return [...new Set(text.split(/[\s,]+/).map((n) => n.replace(/^#+/, "")).filter(Boolean))];
}

/** A channel key as packets use it: the 16-byte secret, and the 1-byte hash a packet names its channel by. */
export interface ChannelKey { index: number; secret: Buffer; hash: number }
export const channelKey = (index: number, secret: ArrayLike<number>): ChannelKey => {
  const s = Buffer.from(Uint8Array.from(secret));
  return { index, secret: s, hash: createHash("sha256").update(s).digest()[0] };
};

/**
 * The text of a channel packet (GRP_TXT payload), when it is on one of our channels: channel hash (1 byte), MAC (2),
 * then AES-128 (ECB) of timestamp (4), flags (1) and "Name: text". The MAC (HMAC-SHA256 over the ciphertext, keyed with
 * the secret padded to 32 bytes) shows which channel key fits. Null when none does.
 */
export function openChannelText(payload: Uint8Array, keys: ChannelKey[]): { channel: number; text: string; ts: number } | null {
  const o = openChannel(payload, keys);
  if (!o || o.plain.length < 5) return null;
  const plain = o.plain.subarray(5), end = plain.indexOf(0);
  // ts: when the sender sent it (seconds), as its radio put it in front of the text
  return { channel: o.channel, text: plain.subarray(0, end < 0 ? plain.length : end).toString("utf8"), ts: o.plain.readUInt32LE(0) };
}
/** Channel data (GRP_DATA) on one of these channels: [data type u16 LE][length u8][data]. Null when it isn't one of them. */
export function openChannelData(payload: Uint8Array, keys: ChannelKey[]): { channel: number; type: number; data: Uint8Array } | null {
  const o = openChannel(payload, keys);
  if (!o || o.plain.length < 3 || o.plain[2] > o.plain.length - 3) return null;
  return { channel: o.channel, type: o.plain.readUInt16LE(0), data: Uint8Array.from(o.plain.subarray(3, 3 + o.plain[2])) };
}
/** A channel packet's payload ([channel hash][MAC 2][ciphertext]) decrypted with the key of the channel it is on. */
function openChannel(payload: Uint8Array, keys: ChannelKey[]): { channel: number; plain: Buffer } | null {
  const ct = payload.subarray(3);
  if (!ct.length || ct.length % 16) return null;
  for (const k of keys) {
    if (k.hash !== payload[0]) continue;
    const macKey = Buffer.alloc(32); k.secret.copy(macKey);
    const mac = createHmac("sha256", macKey).update(ct).digest();
    if (mac[0] !== payload[1] || mac[1] !== payload[2]) continue;
    const d = createDecipheriv("aes-128-ecb", k.secret, null);
    d.setAutoPadding(false);
    return { channel: k.index, plain: Buffer.concat([d.update(ct), d.final()]) };
  }
  return null;
}

/**
 * An advert's payload: key (32), timestamp (4), signature (64), flags (the node's type in the low 4 bits; 0x10: a
 * position follows, 0x20 and 0x40: two 2-byte feature fields, 0x80: a name), then those fields. Null when too short.
 */
export function parseAdvert(payload: Uint8Array): { key: Uint8Array; type: number; lat?: number; lon?: number; name?: string } | null {
  if (payload.length < 101) return null;
  const b = Buffer.from(payload.buffer, payload.byteOffset, payload.length), flags = b[100];
  const a: { key: Uint8Array; type: number; lat?: number; lon?: number; name?: string } = { key: Uint8Array.from(b.subarray(0, 32)), type: flags & 0x0f };
  let i = 101;
  if (flags & 0x10) {
    if (i + 8 > b.length) return null;
    Object.assign(a, position(b.readInt32LE(i), b.readInt32LE(i + 4)));
    i += 8;
  }
  i += (flags & 0x20 ? 2 : 0) + (flags & 0x40 ? 2 : 0);
  if (flags & 0x80 && i < b.length) {
    const raw = b.subarray(i), end = raw.indexOf(0);
    const name = raw.subarray(0, end < 0 ? raw.length : end).toString("utf8").trim();
    if (name) a.name = name;
  }
  return a;
}
/** The name in an advert's payload, if it has one. */
export const advertName = (payload: Uint8Array) => parseAdvert(payload)?.name;

/**
 * A room server's post, from the raw contact-message frame (code 7, or 16 with the signal first): a "signed" text
 * (type 2) starts with the first 4 bytes of its author's key. meshcore.js reads those as text, so they are taken from
 * the frame. Null for any other frame.
 */
export function roomPost(frame: ArrayLike<number>): { from: Uint8Array; author: Uint8Array; text: string } | null {
  const b = Buffer.from(Uint8Array.from(frame));
  let i = b[0] === 16 ? 4 : b[0] === 7 ? 1 : -1;
  if (i < 0 || b.length < i + 16) return null;
  const from = Uint8Array.from(b.subarray(i, i + 6));
  i += 7; // key prefix, path length
  if (b[i++] !== Constants.TxtTypes.SignedPlain) return null;
  i += 4; // the sender's timestamp
  return { from, author: Uint8Array.from(b.subarray(i, i + 4)), text: b.subarray(i + 4).toString("utf8").replace(/\0+$/, "") };
}

/** A repeater's or room server's status (the bytes after its key prefix in the status push), as its firmware sends it. */
export function parseStatus(d: Uint8Array): NodeStatus | null {
  if (d.length < 48) return null;
  const b = Buffer.from(d.buffer, d.byteOffset, d.length), mv = b.readUInt16LE(0);
  return {
    voltage: Math.round(mv) / 1000, battery: batteryPercent(mv), queue: b.readUInt16LE(2), noise: b.readInt16LE(4), rssi: b.readInt16LE(6),
    received: b.readUInt32LE(8), sent: b.readUInt32LE(12), airTx: b.readUInt32LE(16), uptime: b.readUInt32LE(20),
    sentFlood: b.readUInt32LE(24), sentDirect: b.readUInt32LE(28), receivedFlood: b.readUInt32LE(32), receivedDirect: b.readUInt32LE(36),
    snr: b.readInt16LE(42) / 4, ...(b.length >= 52 ? { airRx: b.readUInt32LE(48) } : {}),
  };
}

/** Rough charge of a single-cell lithium battery from its voltage (3.3 V empty, 4.2 V full), as Meshtastic estimates it. */
export const batteryPercent = (mv: number) => Math.max(0, Math.min(100, Math.round(((mv / 1000 - 3.3) / 0.9) * 100)));
/** MeshCore positions are degrees x 1e6; 0,0 means "not set". */
const u32le = (v: number) => [v & 0xff, (v >>> 8) & 0xff, (v >>> 16) & 0xff, (v >>> 24) & 0xff];
const position = (lat: number, lon: number) => (lat || lon ? { lat: lat / 1e6, lon: lon / 1e6 } : {});

function withTimeout<T>(p: Promise<T>, ms: number, what: string): Promise<T> {
  let t: NodeJS.Timeout;
  return Promise.race([p, new Promise<never>((_, rej) => { t = setTimeout(() => rej(new Error(`The radio didn't answer (${what})`)), ms); })])
    .finally(() => clearTimeout(t));
}

/** The bandwidths (kHz) LoRa radios offer. */
const BANDWIDTHS = [7.8, 10.4, 15.6, 20.8, 31.25, 41.7, 62.5, 125, 250, 500];
/** A list of choices that includes the radio's current value. */
const withCurrent = (list: number[], v: number) => (list.includes(v) ? list : [...list, v].sort((a, b) => a - b));

/** A ping on its way. route: the repeaters a trace goes through (BROADCAST: one not known by name); hops: their key bytes (hex). */
type Ping = { t0: number; timer?: NodeJS.Timeout; tag?: number; prefix?: string; route: number[]; hops?: string[] };

export class MeshCoreDriver implements RadioDriver {
  readonly kind = "meshcore" as const;
  readonly caps: Caps = { traffic: true, neighbors: false, ping: true, favorites: false, refresh: false, scan: true, login: true, settings: true,
    channels: true, radioCommand: true, photos: true, text: { maxBytes: MESHCORE_TEXT_MAX, prefix: true } };
  /** How many channel slots the radio answered for (read on connect), and how many it says it has. */
  private slotCount = 0;
  private channelMax?: number;
  /** The radio's own details as it last sent them (name, radio settings, position), for the settings form. */
  private self?: any;
  /** Repeaters and room servers logged in to this session (passwords are never kept). */
  private logins = new Map<number, { admin: boolean }>();
  /** Answers awaited from nodes (logins, status requests), by kind and the node's 6-byte key prefix. */
  private awaiting = new Map<string, { resolve: (v: any) => void; reject: (e: Error) => void; timer: NodeJS.Timeout }>();
  /** Commands sent to repeaters logged in to as admin, awaiting their reply, by the "XX|" tag the reply starts with. */
  /** Commands to repeaters waiting for their answer, by the tag of each try ("3F|"): tries of one command share it. */
  private cliPending = new Map<string, { num: number; resolve: (v: string) => void; reject: (e: Error) => void; timer?: NodeJS.Timeout }>();
  private cliTag = 0;
  /** Which way the last login or status request to a repeater went, as the radio said: "flood" or "direct". */
  private lastVia = new Map<number, "flood" | "direct">();
  /** One command at a time per repeater (its replies come back in order, and each fills a packet). */
  private cliChains = new Map<number, Promise<unknown>>();
  /** The command for this radio's own command line waiting for its reply (one at a time), by the tag it was sent with. */
  private radioCmd?: { tag: string; resolve: (v: string) => void; reject: (e: Error) => void };
  /** The last contact-message frame the radio sent, as it came (room posts carry their author in it). */
  private lastMsgFrame?: Uint8Array;
  /** When the next advert is allowed (ms epoch). */
  scanReadyAt = 0;
  /** The radio's airtime counters at the last poll, for channel use; statsOff: its firmware has none. */
  private lastAir?: { t: number; tx: number; rx: number };
  private statsOff = false;
  /** The nodes in the radio's own contact list. */
  private contacts = new Set<number>();
  /**
   * The region its flood messages are tagged with ("" for none; undefined until read). regionSaved: the radio keeps
   * it (newer firmware); otherwise this app keeps it with the radio's history and sets it on every connect.
   */
  private region?: string;
  private regionSaved = false;
  /** The firmware's version code from device info (0 when unknown): "No region" for a channel needs 12 or later. */
  private fwVer = 0;
  /** Each channel's own region, by channel name: a region name, or "-" for none. Others use the radio's region. */
  private chanRegions?: Record<string, string>;
  /**
   * Device-info bytes newer firmware sends past what meshcore.js reads: client repeat (byte 80) and the path hash mode
   * (81: 0-2, one to three bytes per hop). Undefined: older firmware, which has neither.
   */
  private devExtra?: { clientRepeat: number; pathHashMode: number };
  /** The radio's custom settings (gps, gps_interval...); undefined: its firmware has none. */
  private customVars?: Record<string, string>;
  /** The frequency ranges it allows client repeat on (kHz). */
  private repeatFreqs?: { lo: number; hi: number }[];
  /** How many contacts the radio can keep (newer firmware says). */
  contactsMax?: number;
  /** Whether the radio's firmware sends channel data: pictures then go out as it, as MeshCore Open sends them. */
  channelData = false;
  /** The route the radio knows to each contact (repeater key prefixes); missing: none known, the radio floods. */
  private routes = new Map<number, Uint8Array[]>();
  /**
   * The way each node's own flooded adverts reached this radio, turned around: repeater key prefixes from this radio
   * towards the node (empty: heard directly). Used to ping a repeater the radio itself knows no route to.
   * Kept with the radio's history (meta "advertRoutes"), so it survives a restart.
   */
  private advertRoutes = new Map<number, { hops: Uint8Array[]; at: number }>();
  private advertRoutesDb?: unknown;
  private pings = new Map<number, Ping>();
  private lastPing = 0;
  /** Public keys by node number. */
  private keys = new Map<number, Uint8Array>();
  /** This radio's channel keys, to read who sent a channel packet. */
  private channelKeys: ChannelKey[] = [];
  /** Packets heard lately, by fingerprint: when first heard. */
  private heardPackets = new Map<string, number>();
  /** MediaMesh firmware marked the next packet log as heard on its second radio (radio2). */
  private radio2Next = false;
  private pendingAcks = new Map<number, { id: number; timer: NodeJS.Timeout }>();
  /** Delivery confirmations that arrived before the radio said which one to expect. */
  private earlyAcks = new Set<number>();
  /** Our channel messages lately, as they went on air ("Name: text"), until a repeater is heard passing one on. */
  private sentOnChannel: { id: number; mid?: number; channel: number; line: string; at: number }[] = [];
  /** Our channel messages that repeaters passed on, by packet fingerprint: how many copies came back, from whom, and their routes. */
  private echoes = new Map<string, { id: number; mid?: number; copies: number; by: Set<number>; routes: { route: PathHop[]; snr?: number }[] }>();
  /** Others' channel messages heard lately ("channel\nName: text"), with their route, until the radio hands the message over. */
  private heardTexts = new Map<string, HeardText>();
  /** The same, by packet fingerprint: more copies of one count as its repeats (on its message, once the radio hands it over). */
  private heardByPid = new Map<string, HeardText>();
  /** Photo pieces and requests heard lately, by packet fingerprint: who sent them, for the copies repeaters pass on. */
  private dataSenders = new Map<string, { from: number; fromName?: string; fromKey?: string }>();
  /** Region names to recognize on packets heard (besides the radio's own region), and their keys by name. */
  private regionLabels?: string[];
  private regionKeys = new Map<string, Uint8Array>();
  /** Ids for messages this app sends (the page matches delivery updates by id). */
  private nextId = Date.now() % 1_000_000_000;
  private queue: Promise<unknown> = Promise.resolve();
  /** Messages handed to the radio and not answered yet, with why they fail on a disconnect (then, not later). */
  private sending = new Map<number, string>();
  /** How long each step of setting up took (logged when connecting). */
  readonly stages = new Stages();
  /** Commands that finished lately (for saying what a slow one waited behind). */
  private ran: { what: string; start: number; end: number }[] = [];
  private draining?: Promise<number>;
  private drainAgain = false;
  /** When the radio last said messages are waiting. */
  private announcedAt = 0;
  private contactsTimer?: NodeJS.Timeout;
  /** A contact read is running; contacts heard meanwhile are checked once it ends (not read again at once). */
  private contactsReading = false;
  private heardWhileReading = new Set<number>();
  /** The radio's clock was wrong when it connected: its contacts' change times may be too, so read them all. */
  private clockWasOff = false;
  private pollTimer?: NodeJS.Timeout;
  private missedPolls = 0;
  private stopped = false;
  private contactsFullSaid = false;
  /** Called when the radio stops answering (the link then reconnects). */
  onDead?: (reason: string) => void;

  constructor(private state: MeshState, private conn: MeshCoreConnection, private opts = MESHCORE) {}

  snapshot() {
    return { scanReadyAt: this.scanReadyAt, contactsMax: this.contactsMax, channelData: this.channelData, logins: [...this.logins].map(([num, l]) => ({ num, ...l })),
      repeaterRoutes: [...this.savedRepeaterRoutes()].map(([num, r]) => ({ num, ...r })),
      mediaRoutes: Object.entries(this.mediaPaths().nodes).map(([num, path]) => ({ num: Number(num), path })) };
  }

  /**
   * One command at a time: meshcore.js matches answers by type only, so two commands in flight could take each
   * other's answer. Each has a time limit, because the library waits forever for an answer that never comes.
   */
  private run<T = any>(what: string, fn: () => Promise<T>, timeoutMs = this.opts.commandTimeoutMs): Promise<T> {
    const queued = Date.now();
    const run = this.queue.then(() => {
      const start = Date.now(), p = Promise.resolve().then(fn);
      return (timeoutMs > 0 ? withTimeout(p, timeoutMs, what) : p).finally(() => this.noteRun(what, queued, start));
    });
    this.queue = run.catch(() => {});
    return run;
  }

  /**
   * A command that took a second or more from asking to answer: say how long it waited in line, behind what, and how
   * long the radio took. A message that is slow to show "sent" is one of these.
   */
  private noteRun(what: string, queued: number, start: number) {
    const end = Date.now();
    this.ran = [...this.ran.filter((r) => end - r.end < 120_000).slice(-30), { what, start, end }];
    if (end - queued < this.opts.slowCommandMs || this.stopped) return; // after a disconnect: not the radio being slow
    const behind = this.ran.filter((r) => r.end > queued && r.start < start)
      .map((r) => `${r.what} ${secs(r.end - Math.max(r.start, queued))}`);
    console.warn(`[meshcore] slow: "${what}" waited ${secs(start - queued)} in line${behind.length ? ` (behind ${behind.join(", ")})` : ""}, ` +
      `then the radio took ${secs(end - start)} to answer`);
  }

  /** Read who this radio is, its channels, contacts and battery, and any messages waiting; then keep listening. */
  async start() {
    const c = this.conn, s = this.state, st = this.stages;
    this.listen();
    const self = this.self = await st.run("its own details", () => this.run("its own details", () => c.getSelfInfo()));
    const me = numOfKey(self.publicKey);
    s.setMyNode(me); // switches to this radio's history
    for (const [num, hex] of s.database?.nodeKeys() ?? []) this.keys.set(num, keyBytes(hex));
    this.rememberKey(me, self.publicKey);
    s.emit({ type: "node", node: s.touch(me, { name: self.name || undefined, short: shortName(self.name), role: "COMPANION",
      ...position(self.advLat, self.advLon) }) });
    s.emit({ type: "settings", settings: this.settings() });
    try {
      const info = await st.run("device info", () => this.run("device info", () => c.deviceQuery(Constants.SupportedCompanionProtocolVersion)));
      const { model, version } = deviceModel(info?.manufacturerModel ?? "");
      if (info?.firmware_build_date) s.setFirmware(firmwareLabel(info.firmwareVer, String(info.firmware_build_date).trim(), version));
      this.channelData = Number(info?.firmwareVer) >= CHANNEL_DATA_MIN_FIRMWARE;
      this.fwVer = Number(info?.firmwareVer) || 0;
      s.emit({ type: "channelData", on: this.channelData });
      if (model) s.updateOwn({ hw: model });
      const max = Number(info?.reserved?.[0]) * 2; // the firmware sends its contact capacity halved, to fit a byte
      if (max > 0) { this.contactsMax = max; s.emit({ type: "contactsMax", max }); }
      const chans = Number(info?.reserved?.[1]);                // how many channel slots it has (8 on older firmware, 40 now)
      if (chans > 0) this.channelMax = Math.min(chans, MAX_CHANNEL_SLOTS);
    } catch { /* older firmware: no device info */ }
    await this.loadExtras();
    await st.run("region", () => this.loadRegion());
    await st.run("clock", () => this.syncClock());
    await st.run("channels", () => this.loadChannels(), (n) => `${n} slot${n === 1 ? "" : "s"}`);
    s.emit({ type: "settings", settings: this.settings() });
    await st.run("battery", () => this.pollBattery());
    this.messagesThenContacts();
    this.pollTimer = setInterval(() => void this.pollBattery(), this.opts.pollMs);
    this.pollTimer.unref?.();
  }

  /**
   * After setup, not as part of it: the messages waiting on the radio, then its contacts. Over Bluetooth contacts take
   * about 0.13 s each, and the app is usable meanwhile (the nodes are already shown from the last time). Messages come
   * first because they don't need the contacts: a direct message carries its sender's key. Until the read ends, the
   * radio's contacts are taken to be the ones saved then, and contacts heard meanwhile are checked after it. Commands
   * asked meanwhile wait in the radio's line.
   */
  private messagesThenContacts() {
    for (const ct of this.savedContacts()?.list ?? []) this.contacts.add(numOfKey(ct.publicKey));
    this.contactsReading = true;
    void this.drain().then(() => {
      if (this.stopped) return;
      const start = Date.now();
      return this.loadContacts().then((r) => {
        if (!this.stopped) console.log(`[meshcore] contacts ${secs(Date.now() - start)} (${r.full ? r.count : `${r.count}, ${r.changed} changed`}), read after connecting`);
      });
    }).catch((e) => {
      if (!this.stopped) console.warn(`[meshcore] couldn't read the radio's contacts after connecting: ${e?.message ?? e}`);
    });
  }

  private listen() {
    const c = this.conn, P = Constants.PushCodes;
    c.on(P.MsgWaiting, () => { if (!this.stopped) { this.announcedAt = this.state.now(); void this.drain(); } });
    // A node the radio heard but didn't add (it is set to add contacts by hand): shown, not in its contacts
    c.on(P.NewAdvert, (contact: any) => { if (!this.stopped) this.fromRadio(contact, true, false); });
    c.on(P.Advert, (a: any) => { if (!this.stopped) this.heard(a.publicKey); });
    // a new route to a contact: read again, so answers sent along it (direct-message photos) use the new one
    c.on(P.PathUpdated, (a: any) => { if (!this.stopped) { this.heard(a.publicKey); this.readContactsSoon(); } });
    c.on(P.LogRxData, (d: any) => { if (!this.stopped) this.rxPacket(d); });
    // a piece of a photo or video sent straight to this radio along a route (raw data), as phone apps answer a
    // request from a radio they have a route to, or send a whole clip to one contact
    c.on(P.RawData, (d: { payload: Uint8Array }) => {
      if (this.stopped) return;
      const data = new Uint8Array(d.payload), piece = mediaPiece(data), req = piece ? null : mediaRequestOf(data);
      if (piece) this.state.mediaPiece(piece);
      else if (req) this.state.mediaRequest(req, 0, "raw"); // asked straight: a channel photo is answered on its channel, a direct one along the route
    });
    c.on(P.TraceData, (d: any) => { if (!this.stopped) this.traceAnswer(d); });
    c.on(0x8d, (d: { data: Uint8Array }) => { if (!this.stopped) this.discoveryAnswer(d.data); });
    // MediaMesh firmware: the packet log that comes next was heard on the radio's second radio (profile 0xA1)
    c.on(0x92, (d: { data: Uint8Array }) => { this.radio2Next = d.data[0] === 0xa1; });
    c.on(CLI_REPLY, (d: { data: Uint8Array }) => this.radioCliReply(d.data));
    // Newer firmware (see NEWER_PUSHES in meshcore-link.ts). A contact the radio dropped to make room stays in the app.
    c.on("rx", (f: ArrayLike<number>) => {
      if (f[0] === 7 || f[0] === 16) this.lastMsgFrame = Uint8Array.from(f);
      if (f[0] === Constants.ResponseCodes.DeviceInfo) this.devExtra = f.length >= 82 ? { clientRepeat: f[80], pathHashMode: f[81] } : undefined;
    });
    c.on(P.LoginSuccess, (d: any) => { if (!this.stopped) this.answer("login", d.pubKeyPrefix, { ok: true, admin: !!d.reserved }); });
    c.on(0x86, (d: { data: Uint8Array }) => { if (!this.stopped) this.answer("login", d.data.subarray(1, 7), { ok: false }); });
    c.on(P.StatusResponse, (d: any) => { if (!this.stopped) this.answer("status", d.pubKeyPrefix, d.statusData); });
    c.on(0x8f, (d: { data: Uint8Array }) => {
      if (this.stopped || d.data.length < 4) return;
      const num = numOfKey(d.data), n = this.markContact(num, false);
      this.uncache([num]);
      if (n) this.state.emit({ type: "node", node: n });
    });
    c.on(0x90, () => {
      if (this.contactsFullSaid || this.stopped) return;
      this.contactsFullSaid = true;
      console.log(`[meshcore] The radio's contact list is full${this.contactsMax ? ` (${this.contactsMax} contacts)` : ""}, so nodes it ` +
        "hears for the first time aren't added to it. They still show as nodes, marked as not in the radio's contacts. " +
        "To make room, remove some (Remove from radio on a node's card), or let the radio overwrite the oldest.");
    });
    c.on(P.SendConfirmed, (a: any) => {
      if (this.stopped) return;
      const p = this.pendingAcks.get(a.ackCode >>> 0);
      if (!p) { this.earlyAcks.add(a.ackCode >>> 0); return; }
      clearTimeout(p.timer); this.pendingAcks.delete(a.ackCode >>> 0);
      this.state.emit({ type: "textStatus", id: p.id, ok: true });
    });
  }

  // ---- nodes ----

  private rememberKey(num: number, key: Uint8Array) {
    const known = this.keys.get(num);
    if (known && keyHex(known) !== keyHex(key)) {
      console.warn(`[meshcore] two nodes share the id ${num.toString(16)}; keeping the first one`);
      return false;
    }
    if (!known) {
      this.keys.set(num, key);
      this.state.save("node key", (db) => db.setNodeKey(num, keyHex(key)));
    }
    return true;
  }

  /** Whether a node is in the radio's contacts. Returns the node when its entry changed. */
  private markContact(num: number, on: boolean): NodeState | undefined {
    if (on) this.contacts.add(num); else this.contacts.delete(num);
    const n = this.state.nodes.get(num);
    if (!n || n.contact === on) return undefined;
    n.contact = on;
    return n;
  }

  /**
   * A contact from the radio's list (or a node it heard advertise): name, type and position.
   * @param heard it advertised just now @param inRadio it is in the radio's contacts
   */
  private fromRadio(ct: any, heard: boolean, inRadio = true) {
    const s = this.state, num = numOfKey(ct.publicKey);
    if (num === s.myNode || !this.rememberKey(num, ct.publicKey)) return;
    if (inRadio) this.contacts.add(num); else this.contacts.delete(num);
    const patch: Partial<NodeState> = { ...position(ct.advLat, ct.advLon), contact: inRadio };
    if (ct.advName) { patch.name = ct.advName; patch.short = shortName(ct.advName); }
    if (ROLES[ct.type]) patch.role = ROLES[ct.type];
    const hops = routeHops(ct.outPathLen, ct.outPath ?? []);
    if (hops) { this.routes.set(num, hops); patch.hopsAway = hops.length; } else this.routes.delete(num);
    if (!heard) {
      // When it last advertised, by its own clock (which may be wrong): never in the future, never older than what we know
      const advertised = Math.min((ct.lastAdvert >>> 0) * 1000, s.now());
      patch.lastHeard = Math.max(advertised, s.nodes.get(num)?.lastHeard ?? 0);
    }
    s.emit({ type: "node", node: s.touch(num, patch, heard) });
  }

  /**
   * A contact was heard (an advert or a new route to it). Ones the app doesn't have as contacts yet (new, or the radio
   * just added them) are read from the contacts shortly.
   */
  private heard(key: Uint8Array) {
    const num = numOfKey(key);
    if (this.keys.has(num) && this.state.nodes.has(num)) {
      this.state.emit({ type: "node", node: this.state.touch(num) });
      this.state.alerts?.heard(num);
      if (this.contacts.has(num)) return;
    }
    if (this.contactsReading) { this.heardWhileReading.add(num); return; } // the read under way likely has it
    this.readContactsSoon();
  }

  private readContactsSoon() {
    this.contactsTimer ??= setTimeout(() => { this.contactsTimer = undefined; void this.loadContacts().catch(() => {}); }, this.opts.contactsDebounceMs);
  }

  /**
   * Read the radio's contacts. Reading all of them takes a while over Bluetooth (about 0.13 s each), so after the first
   * time only the ones changed since the last read are asked for, and the rest come from the copy saved then. The
   * radio also says how many it has in all: when that doesn't match, or its clock was wrong (the change times may be
   * too), or `full`, all of them are read.
   */
  private async loadContacts(full = false): Promise<{ count: number; changed: number; full: boolean }> {
    this.contactsReading = true;
    let res: { list: any[]; total?: number; lastmod: number }, list: any[], changed: number;
    try {
      const cache = full || this.clockWasOff ? undefined : this.savedContacts();
      // From a second before the last change seen: one changed in that same second after the last read is included
      const since = cache?.lastmod ? cache.lastmod - 1 : undefined;
      res = await this.run("contacts", () => this.readContacts(since), 0); // its own time limit, per contact
      list = res.list; changed = list.length;
      if (cache) {
        const byKey = new Map(cache.list.map((ct) => [keyHex(ct.publicKey), ct]));
        for (const ct of res.list) byKey.set(keyHex(ct.publicKey), ct);
        if (res.total === byKey.size) list = [...byKey.values()];
        else {
          console.log(`[meshcore] the radio has ${res.total ?? "an unknown number of"} contacts, not the ${byKey.size} saved and changed: reading them all`);
          res = await this.run("contacts", () => this.readContacts(), 0);
          list = res.list; changed = list.length; full = true;
        }
      } else full = true;
      if (this.stopped) throw new Error("Radio disconnected before its contacts were read"); // its history is closed
      this.clockWasOff = false;
      this.saveContacts(Math.max(res.lastmod, cache?.lastmod ?? 0), list);
    } finally {
      this.contactsReading = false;
    }
    const inRadio = new Set(list.map((ct) => numOfKey(ct.publicKey)));
    for (const ct of list) this.fromRadio(ct, false);
    // The other nodes with a known key were heard, or were contacts once: not in the radio's list now
    for (const num of this.keys.keys()) {
      if (num === this.state.myNode || inRadio.has(num)) continue;
      const n = this.markContact(num, false);
      if (n) this.state.emit({ type: "node", node: n });
    }
    const missed = [...this.heardWhileReading].filter((num) => !this.contacts.has(num));
    this.heardWhileReading.clear();
    if (missed.length) this.readContactsSoon();
    return { count: list.length, changed, full };
  }

  /** The contacts saved at the last read, and the radio's latest change time then (by its clock). */
  private savedContacts(): { lastmod: number; list: any[] } | undefined {
    try {
      const v = JSON.parse(this.state.database?.getMeta("contactsCache") ?? "null");
      if (!v || !Number.isFinite(v.lastmod) || !Array.isArray(v.list)) return undefined;
      return { lastmod: v.lastmod >>> 0, list: v.list.map((c: any) => ({ publicKey: keyBytes(c.k), type: c.t, flags: c.f,
        outPathLen: c.l, outPath: keyBytes(c.p ?? ""), advName: c.n, lastAdvert: c.a, advLat: c.la, advLon: c.lo, lastMod: c.m })) };
    } catch { return undefined; } // damaged: read them all
  }

  private saveContacts(lastmod: number, list: any[]) {
    const out = list.map((c) => ({ k: keyHex(c.publicKey), t: c.type, f: c.flags, l: c.outPathLen,
      p: keyHex(Uint8Array.from(c.outPath ?? []).subarray(0, Math.max(0, c.outPathLen))), n: c.advName, a: c.lastAdvert,
      la: c.advLat, lo: c.advLon, m: c.lastMod }));
    this.state.save("contacts", (db) => db.setMeta("contactsCache", JSON.stringify({ lastmod, list: out })));
  }

  /** These are no longer in the radio's contacts: drop them from the saved copy too (else the count check reads all). */
  private uncache(nums: number[]) {
    const cache = this.savedContacts();
    if (!cache) return;
    const gone = new Set(nums), list = cache.list.filter((ct) => !gone.has(numOfKey(ct.publicKey)));
    if (list.length !== cache.list.length) this.saveContacts(cache.lastmod, list);
  }

  /**
   * The radio's contacts, one frame each. Unlike meshcore.js's getContacts (which waits forever, and keeps listening
   * after a time limit around it), this fails only when the radio goes commandTimeoutMs without sending the next
   * one: a few hundred contacts over Bluetooth can take longer than that in all, and then setup failed every time.
   */
  private readContacts(since?: number): Promise<{ list: any[]; total?: number; lastmod: number }> {
    const c = this.conn, R = Constants.ResponseCodes;
    return new Promise((resolve, reject) => {
      const list: any[] = [];
      let timer: NodeJS.Timeout | undefined, total: number | undefined, lastmod = 0;
      const done = (err?: Error) => {
        clearTimeout(timer);
        c.off(R.ContactsStart, onStart); c.off(R.Contact, onContact); c.off(R.EndOfContacts, onEnd); c.off(R.Err, onErr);
        if (err) reject(err); else resolve({ list, total, lastmod });
      };
      const waitMore = () => {
        clearTimeout(timer);
        timer = setTimeout(() => done(new Error(`The radio didn't answer (contacts, after ${list.length})`)), this.opts.commandTimeoutMs);
      };
      // The count is of all its contacts, also when only the changed ones are sent
      const onStart = (d: any) => { total = Number(d?.count) >>> 0; waitMore(); };
      const onContact = (ct: any) => { list.push(ct); lastmod = Math.max(lastmod, ct.lastMod >>> 0); waitMore(); };
      const onEnd = (d: any) => { lastmod = Math.max(lastmod, Number(d?.mostRecentLastmod) >>> 0); done(); };
      const onErr = () => done(new Error("The radio refused to list its contacts"));
      c.on(R.ContactsStart, onStart); c.on(R.Contact, onContact); c.on(R.EndOfContacts, onEnd); c.on(R.Err, onErr);
      waitMore();
      Promise.resolve().then(() => c.sendCommandGetContacts(since || undefined)).catch((e: unknown) => done(e instanceof Error ? e : new Error(String(e))));
    });
  }

  /** Read the radio's channel slots; how many it answered for. */
  private async loadChannels() {
    const slots = this.channelMax ?? this.opts.channels;
    for (let i = 0; i < slots; i++) {
      let ch: any;
      try { ch = await this.run(`channel ${i}`, () => this.conn.getChannel(i)); }
      catch { for (let j = i; j < slots; j++) this.state.setChannel(j, null); return this.slotCount = i; } // no more slots
      this.useSlot(i, ch);
    }
    return this.slotCount = slots;
  }
  /** A channel slot as the radio sent it: the channel list and the keys messages are opened with. */
  private useSlot(i: number, ch: { name?: string; secret?: Uint8Array }) {
    const secret = ch.secret ?? new Uint8Array(16), unused = !ch.name && !secret.some((b) => b !== 0);
    this.state.setChannel(i, unused ? null : { role: i === 0 ? "primary" : "secondary", name: ch.name || undefined, kind: channelKind(ch.name, secret) });
    this.channelKeys = this.channelKeys.filter((k) => k.index !== i);
    if (!unused && secret.length) this.channelKeys.push(channelKey(i, secret));
  }

  channelSlots() {
    const names = new Map(this.state.channels().map((c) => [c.index, c.named ? c.name : undefined]));
    return { slots: this.slotCount, used: this.channelKeys.map((k) => ({ index: k.index, name: names.get(k.index), key: k.secret.toString("hex") }))
      .sort((a, b) => a.index - b.index) };
  }

  async writeChannel(index: number, name: string, key: Uint8Array | null) {
    if (!Number.isInteger(index) || index < 0 || index >= this.slotCount) throw new Error(`The radio has no channel slot ${index}`);
    try { await this.run(`setting channel ${index}`, () => this.conn.setChannel(index, key ? name : "", key ?? new Uint8Array(16))); }
    catch (e) { throw e instanceof Error && e.message ? e : new Error("The radio refused the channel"); }
    // Read it back, so the list shows what the radio really keeps
    try { this.useSlot(index, await this.run(`channel ${index}`, () => this.conn.getChannel(index))); }
    catch { this.useSlot(index, { name: key ? name : "", secret: key ?? new Uint8Array(16) }); }
    this.state.emit({ type: "settings", settings: this.settings() }); // its region menu
  }

  /**
   * MeshCore stamps adverts and messages with the radio's clock, which resets when a radio without a clock chip
   * restarts: set it from this PC's when it is off by more than a minute.
   */
  private async syncClock() {
    try {
      const r = await this.run("its clock", () => this.conn.getDeviceTime());
      const now = Math.floor(this.state.now() / 1000), off = (Number(r?.epochSecs) >>> 0) - now;
      if (Math.abs(off) <= this.opts.clockSkewS) return;
      this.clockWasOff = true;
      await this.run("setting its clock", () => this.conn.setDeviceTime(now));
      console.log(`[meshcore] The radio's clock was ${fmtSkew(off)}; set it to this PC's time`);
    } catch { /* older firmware: leave the clock alone */ }
  }

  /**
   * This radio's battery and channel use, which also checks it still answers: two missed polls in a row end the
   * connection.
   */
  private async pollBattery() {
    if (this.stopped) return;
    const s = this.state;
    try {
      const r = await this.run("battery", () => this.conn.getBatteryVoltage());
      this.missedPolls = 0;
      // Ask for waiting messages anyway, in case the radio's "messages waiting" signal was lost on the way
      if (!this.draining) {
        const asked = s.now();
        void this.drain().then((n) => {
          if (n && this.announcedAt < asked) console.warn(`[meshcore] fetched ${n} waiting message${n === 1 ? "" : "s"} the radio hadn't announced`);
        });
      }
      const mv = Number(r?.batteryMilliVolts), reading: TelemetryReading = mv > 0 ? { voltage: mv / 1000, battery: batteryPercent(mv) } : {};
      const stats = await this.radioStats();
      Object.assign(reading, stats.reading);
      const me = s.myNode, n = me != null ? s.nodes.get(me) : undefined;
      if (me == null || !n) return;
      const noiseChanged = stats.noise != null && stats.noise !== n.noise;
      if (stats.noise != null) n.noise = stats.noise;
      if (Object.keys(reading).length) s.recordTelemetry(me, reading);
      else if (noiseChanged) s.emit({ type: "node", node: n });
    } catch (e) {
      if (++this.missedPolls >= 2 && !this.stopped) this.onDead?.("The radio stopped answering");
    }
  }

  /**
   * The radio's noise floor, and its channel use since the last poll: the share of that time it spent sending or
   * receiving (from its airtime counters, on newer firmware). Never throws: without them there is just no reading.
   */
  private async radioStats(): Promise<{ reading: TelemetryReading; noise?: number }> {
    if (this.statsOff) return { reading: {} };
    let d: any;
    try { d = (await this.run("radio stats", () => this.conn.getStats(Constants.StatsTypes.Radio)))?.data; }
    catch { this.statsOff = true; return { reading: {} }; } // not on this firmware: don't ask again
    const t = this.state.now(), tx = Number(d?.txAirSecs) >>> 0, rx = Number(d?.rxAirSecs) >>> 0;
    const noise = Number.isFinite(d?.noiseFloor) && d.noiseFloor < 0 ? d.noiseFloor : undefined;
    const prev = this.lastAir;
    this.lastAir = { t, tx, rx };
    // The first reading only sets the baseline; counters going back mean the radio restarted
    if (!prev || tx < prev.tx || rx < prev.rx || t - prev.t < 1000) return { reading: {}, noise };
    const secs = (t - prev.t) / 1000, pct = (v: number) => Math.round(Math.min(100, (v / secs) * 100) * 10) / 10;
    return { reading: { channelUtil: pct(tx - prev.tx + (rx - prev.rx)), airUtilTx: pct(tx - prev.tx) }, noise };
  }

  // ---- traffic ----

  /**
   * The node whose number starts with these key bytes (a MeshCore packet names nodes by the first 1-3 bytes of their
   * key), or 0 when no known node or several match.
   */
  private byPrefix(prefix: ArrayLike<number>): number {
    const n = Math.min(prefix.length, 4);
    if (!n) return 0;
    const shift = 32 - 8 * n, want = numOfKey([...Array.from(prefix).slice(0, n), 0, 0, 0, 0]) >>> shift;
    let found = 0;
    for (const num of this.state.nodes.keys()) {
      if (num >>> shift !== want) continue;
      if (found) return 0; // ambiguous
      found = num;
    }
    return found;
  }

  /**
   * A packet the radio heard (it logs every one, repeats included). Who sent it is known for adverts (they carry the
   * whole key) and, by key prefix, for direct messages, requests, responses and paths; channel messages and acks don't
   * say. For a flooded packet the last repeater in its path is the node our radio heard it from.
   */
  private rxPacket(d: { lastSnr: number; lastRssi: number; raw: Uint8Array }) {
    const radio2 = this.radio2Next;
    this.radio2Next = false;
    const p = parseRxPacket(new Uint8Array(d.raw));
    if (!p) return;
    const s = this.state, pl = p.payload, known = (num: number) => (s.nodes.has(num) ? num : 0);
    // Repeaters pass each packet on unchanged apart from its path, so the type and payload identify it
    const pid = createHash("sha1").update(p.type).update(pl).digest("hex").slice(0, 16), now = s.now();
    const first = this.heardPackets.get(pid), repeat = first != null && now - first < this.opts.repeatWindowMs;
    if (!repeat) this.heardPackets.set(pid, now);
    if (this.heardPackets.size > 2000) for (const [k, t] of this.heardPackets) if (now - t >= this.opts.repeatWindowMs) this.heardPackets.delete(k);
    let from = 0, to = 0, fromName: string | undefined;
    let media: "piece" | "ask" | undefined; // channel data that is a photo piece, or a request for pieces
    // A sender or recipient that isn't a node seen before (or several share its key prefix): the start of its key instead
    let fromKey: string | undefined, toKey: string | undefined;
    const keyStart = (k: Uint8Array) => keyHex(k.subarray(0, 1));
    switch (p.type) {
      case "ADVERT":
        to = BROADCAST;
        if (pl.length >= 32) from = known(numOfKey(pl));
        if (!repeat && pl.length >= 32 && !this.contacts.has(numOfKey(pl))) from = this.stranger(pl) || from;
        if (!from && !repeat) fromName = advertName(pl);
        if (!from && !fromName && pl.length >= 32) fromKey = keyStart(pl);
        break;
      case "GRP_TXT": {
        to = BROADCAST;
        const opened = repeat ? null : openChannelText(pl, this.channelKeys);
        if (opened) {
          const lastSnr = Number.isFinite(d.lastSnr) ? d.lastSnr : undefined;
          const route = p.path.map((h) => this.hop(h)), region = p.scope ? this.regionOf(p.scope, p.typeNum, pl) : undefined;
          this.ourMessage(pid, opened, { hops: route.length, route, ...(lastSnr != null ? { snr: lastSnr } : {}), ...(region != null ? { region } : {}) });
        }
        const said = opened ? splitSender(opened.text) : undefined, name = said?.name;
        if (name) { from = this.nodeNamed(name); if (!from) fromName = name; }
        // a text team beacon (#TEL:), from a node known by its name
        const tel = from && said ? parseTeamTel(said.text) : null;
        if (tel && opened) this.teamTel(from, tel, opened.channel);
        break;
      }
      case "GRP_DATA": {
        to = BROADCAST;
        // team beacons and alerts on one of the radio's channels
        const opened = repeat ? null : openChannelData(pl, this.channelKeys);
        const team = opened?.type === TEAM_DATA_TYPE ? parseTeamData(opened.data) : null;
        if (team && opened) from = this.teamMessage(team, opened.channel);
        // a piece of a photo or video someone is fetching on the channel: kept when its clip was announced
        const piece = opened?.type === MEDIA_DATA_TYPE ? mediaPiece(opened.data) : null;
        if (piece) s.mediaPiece(piece);
        // Who sent it: a piece doesn't say, but whoever announced its photo or video sends it; a request for pieces
        // carries the start of the asker's key. Copies of it count as the same sender's.
        const req = opened?.type === MEDIA_DATA_TYPE && !piece ? mediaRequestOf(opened.data) : null;
        const asker = req ? this.byPrefix(Buffer.from(req.key6, "hex")) : 0;
        media = piece ? "piece" : req ? "ask" : undefined;
        const sender: { from: number; fromName?: string; fromKey?: string } | undefined = repeat ? this.dataSenders.get(pid)
          : piece ? s.clipSender(piece.sid)
          : req ? (asker ? { from: asker } : { from: 0, fromKey: req.key6.slice(0, 2) })
          : undefined;
        if (sender) {
          if (sender.from) from = sender.from;
          else if (sender.fromName) fromName = sender.fromName;
          else if (sender.fromKey) fromKey = sender.fromKey;
          if (!repeat) {
            this.dataSenders.set(pid, sender);
            if (this.dataSenders.size > 500) this.dataSenders.delete(this.dataSenders.keys().next().value!);
          }
        }
        // a small picture from MeshCore Open: kept as the "im3:"/"im4:" message the app sends when binary won't do
        const pic = opened?.type === MCOIMG_DATA_TYPE ? mcoimgFromChannelData(opened.data) : null;
        if (pic && opened) {
          const lastSnr = Number.isFinite(d.lastSnr) ? d.lastSnr : undefined, route = p.path.map((h) => this.hop(h));
          this.channelMessage({ text: `${pic.sender || "Unknown"}: ${pic.text}`, channelIdx: opened.channel },
            { hops: route.length, route, ...(lastSnr != null ? { snr: lastSnr } : {}) });
        }
        break;
      }
      case "ANON_REQ":
        if (pl.length >= 1) { to = this.byPrefix(pl.subarray(0, 1)); if (!to) toKey = keyStart(pl); }
        if (pl.length >= 33) { from = known(numOfKey(pl.subarray(1))); if (!from) fromKey = keyStart(pl.subarray(1)); }
        break;
      case "REQ": case "RESPONSE": case "TXT_MSG": case "PATH":
        if (pl.length >= 2) {
          to = this.byPrefix(pl.subarray(0, 1)); from = this.byPrefix(pl.subarray(1, 2));
          if (!to) toKey = keyStart(pl);
          if (!from) fromKey = keyStart(pl.subarray(1));
        }
        break;
    }
    if (p.type === "ADVERT" && p.flood && pl.length >= 32) this.noteAdvertRoute(numOfKey(pl), p.path);
    const last = p.flood ? p.path.at(-1) : undefined;
    // A copy of a channel message we sent: a repeater passed it on (our radio doesn't log what it sends itself)
    const echo = p.type === "GRP_TXT" ? this.echoes.get(pid) : undefined;
    // A copy of someone else's channel message: one more repeat of it
    const other = repeat && !echo && p.type === "GRP_TXT" ? this.heardByPid.get(pid) : undefined;
    if (other) {
      other.path = { ...other.path, repeats: (other.path.repeats ?? 0) + 1 };
      if (other.mid != null) s.setMessagePath(other.mid, other.path);
    }
    if (echo) {
      echo.copies++;
      const by = last ? this.byPrefix(last) : 0;
      if (by) echo.by.add(by);
      s.emit({ type: "textHeard", id: echo.id, copies: echo.copies, by: [...echo.by] });
      // the route this copy took: from us, through each repeater that passed it on
      echo.routes.push({ route: p.path.map((h) => this.hop(h)), ...(Number.isFinite(d.lastSnr) ? { snr: d.lastSnr } : {}) });
      if (echo.mid != null) s.setMessagePath(echo.mid, { ...(s.message(echo.mid)?.path?.region != null ? { region: s.message(echo.mid)!.path!.region } : {}), copies: echo.routes });
    }
    const snr = Number.isFinite(d.lastSnr) ? d.lastSnr : undefined;
    // A flooded packet names every repeater it passed, oldest first (0: one that can't be told apart), for the map
    const route = p.flood && p.path.length ? p.path.map((h) => this.hop(h).num ?? 0) : undefined;
    const region = p.scope ? this.regionOf(p.scope, p.typeNum, pl) : undefined;
    s.recordPacket({ type: "packet", from, to, hops: p.flood ? p.path.length : null, relay: last ? this.byPrefix(last) || null : null,
      ...(route ? { route } : {}), ...(region != null ? { region } : {}), ...(radio2 ? { radio2: true } : {}),
      mqtt: false, port: p.type, snr, rssi: Number.isFinite(d.lastRssi) ? d.lastRssi : undefined, time: now, pid,
      ...(repeat ? { repeat: true } : {}), ...(fromName ? { fromName } : {}), ...(media ? { media } : {}),
      ...(fromKey ? { fromKey } : {}), ...(toKey ? { toKey } : {}) }, snr);
  }

  /**
   * An advert from a node that isn't in the radio's contacts (the list is full, or the radio adds contacts by hand):
   * it shows as a node, marked as not in the contacts, and can be added from its card. Returns its number, or 0.
   */
  private stranger(pl: Uint8Array): number {
    const a = parseAdvert(pl), s = this.state;
    if (!a || !ROLES[a.type]) return 0; // not a node type MeshCore knows: likely damaged
    const num = numOfKey(a.key);
    if (num === s.myNode || !this.rememberKey(num, a.key)) return 0;
    this.contacts.delete(num);
    const patch: Partial<NodeState> = { contact: false, role: ROLES[a.type], ...(a.lat != null ? { lat: a.lat, lon: a.lon } : {}) };
    if (a.name) { patch.name = a.name; patch.short = shortName(a.name); }
    s.emit({ type: "node", node: s.touch(num, patch) });
    return num;
  }

  /**
   * A channel packet heard for the first time: if it is a message we sent lately, count the copies of it from now on
   * (true). Otherwise keep its route for when the radio hands the message over.
   */
  private ourMessage(pid: string, opened: { channel: number; text: string; ts: number }, path: MessagePath): boolean {
    const now = this.state.now();
    this.sentOnChannel = this.sentOnChannel.filter((m) => now - m.at < this.opts.repeatWindowMs);
    // The same words sent again (a resend): the copy is of the one sent closest to the time it carries
    let i = -1;
    this.sentOnChannel.forEach((m, k) => {
      if (m.channel !== opened.channel || m.line !== opened.text) return;
      if (i < 0 || Math.abs(m.at / 1000 - opened.ts) < Math.abs(this.sentOnChannel[i].at / 1000 - opened.ts)) i = k;
    });
    if (i < 0) {
      const heard: HeardText = { path, at: now };
      this.heardTexts.set(`${opened.channel}\n${opened.text}`, heard);
      if (this.heardTexts.size > 200) this.heardTexts.delete(this.heardTexts.keys().next().value!);
      this.heardByPid.set(pid, heard);
      if (this.heardByPid.size > 200) this.heardByPid.delete(this.heardByPid.keys().next().value!);
      return false;
    }
    const sent = this.sentOnChannel[i];
    this.echoes.set(pid, { id: sent.id, mid: sent.mid, copies: 0, by: new Set(), routes: [] });
    this.sentOnChannel.splice(i, 1);
    if (this.echoes.size > 200) this.echoes.delete(this.echoes.keys().next().value!);
    return true;
  }

  /** A repeater named in a packet's path: a repeater or room server with that key start, else any one node with it. */
  private hop(prefix: Uint8Array): PathHop {
    const id = keyHex(prefix), n = Math.min(prefix.length, 4), shift = 32 - 8 * n;
    const want = numOfKey([...Array.from(prefix).slice(0, n), 0, 0, 0, 0]) >>> shift;
    const relays = [...this.state.nodes.values()].filter((x) => x.num >>> shift === want && (x.role === "REPEATER" || x.role === "ROOM"));
    const num = relays.length === 1 ? relays[0].num : relays.length ? 0 : this.byPrefix(prefix);
    return num ? { id, num } : { id };
  }

  // ---- teams: position beacons and alerts on a team channel, read only ----

  /** A teammate's position beacon or alert. Returns the sender's node number (0 for this radio's own). */
  private teamMessage(m: TeamPosition | TeamAlert, channel: number): number {
    const s = this.state, num = m.num >>> 0;
    if (num === s.myNode) return 0;
    if (m.kind === "alert") {
      s.alerts?.teamAlert(num, m);
      return s.nodes.has(num) ? num : 0;
    }
    const team: TeamInfo = { callsign: m.callsign, role: m.role, color: m.color, channel, at: s.now(),
      ...(m.status ? { status: m.status } : {}), ...(m.battery != null ? { battery: m.battery } : {}),
      ...(m.speed != null ? { speed: m.speed, heading: m.heading } : {}), ...(m.sos ? { sos: true } : {}),
      ...(m.fromRadio ? { fromRadio: true } : {}) };
    const n = s.nodes.get(num);
    const patch: Partial<NodeState> = { team, ...(m.lat != null ? { lat: m.lat, lon: m.lon } : {}), ...(m.alt != null ? { alt: m.alt } : {}),
      ...(!n?.name && m.callsign ? { name: m.callsign, short: shortName(m.callsign) } : {}) };
    s.emit({ type: "node", node: s.touch(num, patch) });
    return num;
  }

  /** A text team beacon (#TEL:), from the node with the sender's name. */
  private teamTel(num: number, t: { lat: number; lon: number; batteryMv?: number; fromRadio: boolean }, channel: number) {
    const s = this.state, n = s.nodes.get(num);
    if (!n || num === s.myNode) return;
    const team: TeamInfo = { ...(n.team ?? { role: "Team member", color: "#00bcd4" }), callsign: n.team?.callsign || n.name || "",
      format: "text", channel, at: s.now(), ...(t.batteryMv != null ? { battery: batteryPercent(t.batteryMv) } : {}),
      ...(t.fromRadio ? { fromRadio: true } : {}) };
    if (!t.fromRadio) delete team.fromRadio;
    s.emit({ type: "node", node: s.touch(num, { lat: t.lat, lon: t.lon, team }) });
  }

  /** The node with this name (this radio included), or 0 when none or several have it. */
  private nodeNamed(name: string): number {
    const matches = [...this.state.nodes.values()].filter((n) => n.name === name);
    return matches.length === 1 ? matches[0].num : 0;
  }

  // ---- messages ----

  /** Fetch every waiting message (the radio says "messages waiting"; the app asks for them one at a time). */
  private drain(): Promise<number> {
    if (this.draining) { this.drainAgain = true; return this.draining; }
    let got = 0;
    this.draining = (async () => {
      do {
        this.drainAgain = false;
        for (;;) {
          if (this.stopped) return got;
          let m: any;
          try { m = await this.run("waiting messages", () => this.conn.syncNextMessage()); } catch (e) {
            console.warn(`[meshcore] couldn't fetch waiting messages from the radio: ${(e as Error)?.message ?? e}`);
            return got;
          }
          if (!m) break;
          got++;
          if (m.contactMessage) this.directMessage(m.contactMessage);
          else if (m.channelMessage) this.channelMessage(m.channelMessage);
          else if (m.channelData) this.queuedChannelData(m.channelData);
        }
      } while (this.drainAgain);
      return got;
    })().finally(() => { this.draining = undefined; });
    return this.draining;
  }

  /**
   * Channel data the radio opened on one of its channels and queued (firmware 11 on). A photo's pieces mostly come
   * this way: a full piece makes a packet too big for the radio's packet log, so rxPacket only sees the short last one.
   */
  private queuedChannelData(m: { dataType?: number; data?: Uint8Array; pathLen?: number }) {
    if (m.dataType !== MEDIA_DATA_TYPE || !m.data) return;
    const data = new Uint8Array(m.data), piece = mediaPiece(data);
    if (piece) return this.state.mediaPiece(piece);
    // Someone asking for a photo's pieces: answered when it is one this radio sent. How far it came: its flood path
    const req = mediaRequestOf(data), len = Number(m.pathLen);
    if (req) this.state.mediaRequest(req, Number.isInteger(len) && len !== 0xff ? len & 63 : 0);
  }

  private directMessage(m: any) {
    const s = this.state;
    if (isCliReply(m.txtType)) { this.cliReply(numOfKey(m.pubKeyPrefix), String(m.text ?? "")); return; } // not chat
    const from = numOfKey(m.pubKeyPrefix);
    s.emit({ type: "node", node: s.touch(from, typeof m.snr === "number" ? { snr: m.snr } : {}) });
    s.alerts?.heard(from);
    // A room server passes on its members' posts: from the room, with the author's name
    const post = m.txtType === Constants.TxtTypes.SignedPlain && this.lastMsgFrame ? roomPost(this.lastMsgFrame) : null;
    if (post && keyHex(post.from) === keyHex(Uint8Array.from(m.pubKeyPrefix))) {
      const author = numOfKey(post.author), who = s.nodes.get(author);
      const fromName = author === s.myNode ? "You" : who?.name ?? `!${author.toString(16).padStart(8, "0")}`;
      s.recordMessage({ from, to: s.myNode ?? 0, channel: 0, fromName, ...this.mention(post.text, { peer: from }), path: arrived(m) });
      return;
    }
    const text = String(m.text);
    if (s.mediaTextRequest(from, text)) return; // a phone asking for a photo's pieces: never shown
    const said = this.phoneReaction(text, { peer: from }) ?? { ...this.mention(text, { peer: from }), ...hashesOf(m.senderTimestamp, undefined, text) };
    s.recordMessage({ from, to: s.myNode ?? 0, channel: 0, ...said, path: arrived(m) });
  }

  /**
   * A phone app's reaction (reactions.ts): its emoji, reacting to the message its hash names in the conversation.
   * When that message isn't saved, just the emoji. Null when the text isn't a reaction.
   */
  private phoneReaction(text: string, where: { channel: number } | { peer: number }): { text: string; replyTo?: number; reaction?: boolean } | null {
    const r = parseReaction(text);
    if (!r) return null;
    const s = this.state, o = s.messageByReact(r.kind, r.hash, where, s.now() - MENTION_WINDOW_MS);
    return o?.mid != null ? { text: r.emoji, replyTo: o.mid, reaction: true } : { text: r.emoji };
  }

  /**
   * A text starting "@[Name] " answers Name's latest message in the conversation: it becomes a reply to it (a lone emoji:
   * a reaction), shown without the prefix. With no such message the text stays as it came.
   */
  private mention(text: string, where: { channel: number } | { peer: number }): { text: string; replyTo?: number; reaction?: boolean } {
    const { name, text: rest } = splitMention(text);
    if (!name) return { text };
    const s = this.state, since = s.now() - MENTION_WINDOW_MS, me = s.myNode;
    const named = this.nodeNamed(name);
    const who: { from?: number; fromName?: string }[] = [
      ...(me != null && s.nodes.get(me)?.name === name ? [{ from: me }] : []), { fromName: name }, ...(named ? [{ from: named }] : [])];
    for (const w of who) {
      const o = s.lastMessageBy(w, where, since);
      if (o?.mid != null) return { text: rest, replyTo: o.mid, ...(isOneEmoji(rest) ? { reaction: true } : {}) };
    }
    return { text };
  }

  /** A channel message from the radio; `heardPath`: one heard as a packet (a picture sent as channel data). */
  private channelMessage(m: any, heardPath?: MessagePath) {
    const s = this.state;
    const { name, text } = splitSender(String(m.text));
    // The sender is known by name only: use the node when exactly one has that name
    const matches = name ? [...s.nodes.values()].filter((n) => n.name === name && n.num !== s.myNode) : [];
    const from = matches.length === 1 ? matches[0].num : 0;
    if (from) { s.emit({ type: "node", node: s.touch(from) }); s.alerts?.heard(from); }
    const channel = Number(m.channelIdx) || 0;
    // Its route, from the packet the radio logged as it heard it (the message itself says only how many hops)
    const key = `${channel}\n${String(m.text)}`, heard = this.heardTexts.get(key);
    this.heardTexts.delete(key);
    const fresh = heard && s.now() - heard.at < HEARD_TEXT_MS ? heard : undefined;
    const path = heardPath ?? fresh?.path ?? arrived(m);
    const said = this.phoneReaction(text, { channel }) ?? { ...this.mention(text, { channel }), ...(name ? hashesOf(m.senderTimestamp, name, text) : {}) };
    const row = s.recordMessage({ from, to: BROADCAST, channel, ...(from ? {} : name ? { fromName: name } : {}), ...said, path });
    if (fresh && !heardPath) fresh.mid = row.mid; // copies heard from now on update this message's repeats
  }

  /**
   * A MeshCore Open picture on a channel, as channel data (type 0x0120) after this radio's name: the way the app
   * sends them when the radio can. It shows right away as its im3: text, then {type:"textStatus", id, ok}.
   */
  async sendPicture(app: Uint8Array, channel: number) {
    const s = this.state, me = s.myNode ?? 0, id = this.nextId++, name = this.self?.name ?? s.nodes.get(me)?.name ?? "";
    const text = mcoimgText(app);
    if (!text) throw new Error("That isn't a picture");
    if (!this.channelData) throw new Error("This radio's firmware can't send channel data: send the picture as text");
    if (!name) throw new Error("The radio's name isn't known yet");
    const data = mcoimgChannelData(name, app);
    if (data.length > MCOIMG_CHANNEL_DATA_MAX) throw new Error(`The picture is ${data.length - MCOIMG_CHANNEL_DATA_MAX} bytes too big to send in one packet`);
    s.recordMessage({ from: me, to: BROADCAST, channel, text, ...this.sentPath(channel) }, id);
    this.sending.set(id, "Radio disconnected before it sent the picture");
    const frame = Uint8Array.from([SEND_CHANNEL_DATA, channel, FLOOD, MCOIMG_DATA_TYPE & 0xff, MCOIMG_DATA_TYPE >> 8, ...data]);
    this.run("send picture", () => this.scoped(channel, () => this.sendExpecting(frame, Constants.ResponseCodes.Ok, { 2: "no such channel on the radio", 3: "the radio is busy" }))).then(
      () => { if (this.sending.delete(id)) s.emit({ type: "textStatus", id, ok: true }); },
      (e) => { if (this.sending.delete(id)) s.emit({ type: "textStatus", id, ok: false, error: e?.message ?? "The radio refused the picture" }); });
  }

  /**
   * Ask for the pieces `missing` of an announced photo or video: a request flooded on `channel` as channel data, the
   * way the phone apps ask there. Whoever holds the clip answers with the pieces on that channel. Resolves once the
   * radio has taken it.
   */
  async sendMediaPiece(channel: number, data: Uint8Array, route?: MediaRoute) {
    if (this.stopped) throw new Error("Radio is not connected right now");
    if (!this.channelData) throw new Error("This radio's firmware can't send channel data, which photos need");
    const frame = Uint8Array.from([SEND_CHANNEL_DATA, channel, ...(route ? [route.len, ...route.bytes] : [FLOOD]), MEDIA_DATA_TYPE & 0xff, MEDIA_DATA_TYPE >> 8, ...data]);
    const send = () => this.sendExpecting(frame, Constants.ResponseCodes.Ok, { 2: "no such channel on the radio", 3: "the radio is busy" });
    await this.run("send a photo piece", () => route ? send() : this.scoped(channel, send)); // regions only tag floods
  }

  /** The paths set for photo and voice pieces: by contact (node number), and by channel (chanKey). Kept with this radio's history. */
  private mediaPaths(): { nodes: Record<string, string>; channels: Record<string, string> } {
    const read = (key: string): Record<string, string> => {
      try {
        const v = JSON.parse(this.state.database?.getMeta(key) ?? "{}") ?? {};
        return Object.fromEntries(Object.entries(v).filter((e): e is [string, string] => typeof e[1] === "string"));
      } catch { return {}; }
    };
    return { nodes: read("mediaRoutes"), channels: read("channelMediaPaths") };
  }

  /** The path set for the pieces sent to a contact or on a channel; null when none is (found, or flooded). */
  mediaPath(target: MediaTarget): MediaRoute | null {
    const all = this.mediaPaths(), path = "to" in target ? all.nodes[target.to] : all.channels[this.chanKey(target.channel)];
    if (!path) return null;
    const { len, bytes } = parseMediaPath(path, "to" in target ? MEDIA_RAW_PATH_MAX : MEDIA_CHANNEL_PATH_MAX);
    return { len, bytes };
  }

  /**
   * Set the path photo pieces take to a contact ("a1,b2", or "direct" for none between), or null to answer the way
   * each request came. Its own setting: MediaMesh is another frequency, whose repeaters may not be the main mesh's.
   */
  setMediaRoute(num: number, path: string | null) {
    this.routable(num);
    const all = this.mediaPaths().nodes, kept = path === null ? null : parseMediaPath(path, MEDIA_RAW_PATH_MAX).path;
    if (kept === null) delete all[num]; else all[num] = kept;
    this.state.save("media routes", (db) => db.setMeta("mediaRoutes", JSON.stringify(all)));
    this.state.emit({ type: "mediaRoute", num, path: kept });
  }

  /** One piece of a photo along a route (raw data: [25][path length][path][data]), as answers to direct-message photos go. */
  async sendMediaDirect(route: MediaRoute, data: Uint8Array) {
    if (this.stopped) throw new Error("Radio is not connected right now");
    const frame = Uint8Array.from([SEND_RAW_DATA, route.len, ...route.bytes, ...data]);
    await this.run("send a photo piece directly", () => this.sendExpecting(frame, Constants.ResponseCodes.Ok,
      { 1: "the radio can't send that", 3: "the radio is busy" }));
  }

  /**
   * The radio's route to a contact (raw data only goes along one), reading its contacts again while it has none, for
   * up to `waitMs`: after a phone floods a message to this radio, the radio learns the way back within seconds.
   */
  async mediaRouteTo(num: number, waitMs: number): Promise<MediaRoute | null> {
    const end = this.state.now() + waitMs;
    for (;;) {
      const hops = this.routes.get(num);
      if (hops) {
        const size = hops[0]?.length ?? 1, bytes = new Uint8Array(hops.length * size);
        hops.forEach((h, i) => bytes.set(h, i * size));
        return { len: ((size - 1) << 6) | hops.length, bytes };
      }
      if (this.stopped || this.state.now() >= end) return null;
      if (!this.contactsReading) await this.loadContacts().catch(() => {});
      if (this.routes.has(num)) continue;
      await new Promise((r) => setTimeout(r, Math.min(2_000, Math.max(0, end - this.state.now()))));
    }
  }

  contactKey(num: number): string | undefined {
    const k = this.keys.get(num);
    return k ? keyHex(k) : undefined;
  }

  async sendMediaRequest(channel: number, sid: string, missing: number[], salt: number) {
    if (this.stopped) throw new Error("Radio is not connected right now");
    if (!this.channelData) throw new Error("This radio's firmware can't send channel data, which asking for photo pieces needs");
    const key = this.self?.publicKey as Uint8Array | undefined;
    if (!key || key.length < 6) throw new Error("The radio's key isn't known yet");
    const data = mediaRequest(sid, key, missing, salt);
    const frame = Uint8Array.from([SEND_CHANNEL_DATA, channel, FLOOD, MEDIA_DATA_TYPE & 0xff, MEDIA_DATA_TYPE >> 8, ...data]);
    await this.run("ask for photo pieces", () => this.scoped(channel, () => this.sendExpecting(frame, Constants.ResponseCodes.Ok,
      { 2: "no such channel on the radio", 3: "the radio is busy" })));
  }

  /**
   * Send a text. The message shows right away; {type:"textStatus", id, ok} follows: for a channel once the radio has
   * sent it, for a direct message once the other node confirms it (or no confirmation came in time). For a channel
   * message, each copy heard from a repeater passing it on adds {type:"textHeard", id, copies, by: [repeaters known]}.
   */
  async sendText(shown: string, to: number | undefined, channel: number, reply?: Reply) {
    const s = this.state, me = s.myNode ?? 0, id = this.nextId++;
    const fail = (error: string) => s.emit({ type: "textStatus", id, ok: false, error });
    // MeshCore has no reply field on air: like its phone app, a reply starts with "@[Name] " (shown here without it).
    // A reaction to a message whose hash is known goes as the phone apps send one (reactions.ts)
    const onChannel = to === undefined || to === BROADCAST, radioName = this.self?.name ?? s.nodes.get(me)?.name ?? "";
    const text = reply?.reaction && reply.react ? reactionText(shown, reply.react.long, onChannel ? reply.name : undefined)
      : reply ? `@[${reply.name}] ${shown}` : shown;
    const link = reply ? { replyTo: reply.mid, ...(reply.reaction ? { reaction: true } : {}) } : {};
    // Its reaction hashes cover the time it goes (what the radio library stamps it with), for phone apps' reactions to it
    const stamp = (mid: number, name: string | undefined) => {
      if (!reply?.reaction) s.setMessageReact(mid, reactionHashes(Math.floor(Date.now() / 1000), name, text));
    };
    const long = tooLong("MeshCore", Buffer.byteLength(onChannel ? `${radioName}: ${text}` : text, "utf8"), MESHCORE_TEXT_MAX,
      onChannel ? `, counting "${radioName}: " in front` : "");
    if (long) throw new Error(long);
    if (onChannel) {
      const { mid } = s.recordMessage({ from: me, to: BROADCAST, channel, text: shown, ...link, ...this.sentPath(channel) }, id);
      const myName = s.nodes.get(me)?.name; // the radio puts "Name: " before the text
      if (myName) this.sentOnChannel = [...this.sentOnChannel.slice(-49), { id, mid, channel, line: `${myName}: ${text}`, at: s.now() }];
      this.sending.set(id, "Radio disconnected before it sent the message");
      this.run("send", () => this.scoped(channel, () => {
        if (radioName) stamp(mid!, radioName);
        return this.conn.sendChannelTextMessage(channel, text);
      })).then(
        () => { if (this.sending.delete(id)) s.emit({ type: "textStatus", id, ok: true }); },
        (e) => { if (this.sending.delete(id)) fail(e?.message ?? "The radio refused the message"); });
      return;
    }
    const key = this.keys.get(to);
    if (!key) throw new Error("This node's key isn't known yet: wait until it advertises, then try again");
    const { mid } = s.recordMessage({ from: me, to, channel: 0, text: shown, ...link }, id);
    this.sending.set(id, "Radio disconnected before delivery was confirmed");
    const onPath = this.savedRepeaterRoutes().get(to)?.mode === "path";
    // The route chosen for it and the message in one step of the queue, so nothing changes the route in between
    this.run("send", async () => { await this.applyRoute(to); stamp(mid!, undefined); return this.conn.sendTextMessage(key, text); }).then((sent: any) => {
      if (!this.sending.delete(id)) return;                       // the radio was disconnected meanwhile: already failed
      const ack = Number(sent?.expectedAckCrc) >>> 0;
      if (this.earlyAcks.delete(ack)) return void s.emit({ type: "textStatus", id, ok: true });
      const wait = Number(sent?.estTimeout) || 0;
      const timer = setTimeout(() => { this.pendingAcks.delete(ack); fail(onPath ? "No delivery confirmation along the path set for it" : "No delivery confirmation"); }, wait + this.opts.ackGraceMs);
      timer.unref?.();
      this.pendingAcks.set(ack, { id, timer });
    }, (e) => { if (this.sending.delete(id)) fail(e?.message ?? "The radio refused the message"); });
  }

  // ---- ping ----

  /**
   * Ping a node. MeshCore has no ping, so: a repeater or room server gets a trace (out along the radio's route to it,
   * through it and back the same way; each hop adds the signal it heard), which they forward without a login. A
   * companion or sensor gets a path discovery (a request flooded to it; it answers with the route it took there and
   * the route its answer took back), which it only answers if its owner lets it share basic telemetry.
   * The result is a {type:"ping"} message like a Meshtastic traceroute: round trip, route there and back, signals.
   */
  ping(num: number) {
    const s = this.state;
    if (num === s.myNode) return this.failPing(num, "That is this node");
    if (this.pings.has(num)) return;
    if (this.stopped) return this.failPing(num, "Radio is not connected right now");
    const wait = this.opts.pingCooldownMs - (s.now() - this.lastPing);
    if (wait > 0) return this.failPing(num, `Wait ${Math.ceil(wait / 1000)}s: one ping every ${this.opts.pingCooldownMs / 1000}s, to spare the mesh`);
    const key = this.keys.get(num);
    if (!key) return this.failPing(num, "This node's key isn't known yet: wait until it advertises, then try again");
    const role = s.nodes.get(num)?.role, t0 = this.lastPing = s.now();
    const ping: Ping = { t0, route: [] };
    this.pings.set(num, ping);
    s.emit({ type: "ping", num, state: "sending", t0 });
    let frame: Uint8Array, noAnswer: string, flood = false;
    if (role === "REPEATER" || role === "ROOM") {
      // A trace only goes along a given route (it can't flood): the radio's own route to it, else the way its
      // advert came in. With neither, all that can be tried is direct range.
      const known = this.routes.get(num), learned = known ? undefined : this.advertRoute(num);
      const out = known ?? learned?.hops ?? [];
      ping.tag = randomBytes(4).readUInt32LE(0);
      ping.route = out.map((h) => this.byPrefix(h) || BROADCAST);
      ping.hops = out.map((h) => keyHex(h.subarray(0, 1)));
      const path = [...out.map((h) => h[0]), key[0], ...[...out].reverse().map((h) => h[0])];
      frame = Uint8Array.from([36, ...u32le(ping.tag), 0, 0, 0, 0, 0, ...path]);
      const hops = (n: number) => (n === 1 ? "1 hop" : `${n} hops`);
      noAnswer = known ? "the route the radio knows to it may no longer work"
        : learned?.hops.length ? `the route its last advert took (${hops(learned.hops.length)}) may no longer work`
        : learned ? "its last advert came straight to this radio, but it may be out of direct range now"
        : "the radio knows no route to it and hasn't heard its advert, so the ping only reached direct range " +
          "(once its advert is heard, and repeaters send one every few hours, the ping follows that route)";
    } else {
      ping.prefix = keyHex(key.subarray(0, 6));
      frame = Uint8Array.from([52, 0, ...key]);
      flood = true;
      noAnswer = "it may be out of reach, or its owner doesn't let it share telemetry (MeshCore nodes only answer then)";
    }
    this.run("ping", () => this.sendExpecting(frame, Constants.ResponseCodes.Sent, { 2: "the node isn't in the radio's contacts", 3: "the radio is busy" })).then((sent) => {
      if (this.pings.get(num) !== ping) return;
      const ms = Math.min(this.opts.pingMaxWaitMs,
        Math.max((Number(sent?.estTimeout) || 0) + this.opts.pingGraceMs, flood ? this.opts.pingFloodMinWaitMs : 0));
      ping.timer = setTimeout(() => {
        if (this.pings.get(num) !== ping) return;
        this.pings.delete(num);
        this.failPing(num, `No answer within ${Math.round(ms / 1000)}s: ${noAnswer}`, true, ping);
      }, ms);
      ping.timer.unref?.();
    }, (e) => {
      if (this.pings.get(num) !== ping) return;
      this.pings.delete(num);
      this.failPing(num, `The radio didn't send the ping: ${e?.message ?? e}`, true, ping);
    });
  }

  /** The saved advert routes of the history in use (read again when the radio's history changes). */
  private savedAdvertRoutes() {
    const db = this.state.database;
    if (db === this.advertRoutesDb) return this.advertRoutes;
    this.advertRoutesDb = db;
    this.advertRoutes = new Map();
    try {
      const saved = JSON.parse(db?.getMeta("advertRoutes") ?? "{}") as Record<string, { hops: string[]; at: number }>;
      for (const [num, r] of Object.entries(saved)) {
        if (Array.isArray(r?.hops) && Number.isFinite(r.at)) this.advertRoutes.set(Number(num) >>> 0, { hops: r.hops.map(keyBytes), at: r.at });
      }
    } catch { /* a damaged entry: start over */ }
    return this.advertRoutes;
  }

  /** The route a node's advert took to this radio lately, turned around (from here towards it), if fresh enough. */
  private advertRoute(num: number) {
    const r = this.savedAdvertRoutes().get(num);
    return r && this.state.now() - r.at <= this.opts.advertRouteMaxAgeMs ? r : undefined;
  }

  /**
   * A node's own advert arrived by flood through these repeaters (oldest first). Copies of one advert come by several
   * routes, the first usually shortest: a route replaces a shorter one only once that one is stale or an hour old.
   */
  private noteAdvertRoute(num: number, path: Uint8Array[]) {
    const s = this.state;
    if (num === s.myNode) return;
    const routes = this.savedAdvertRoutes(), now = s.now(), old = routes.get(num);
    const hops = [...path].reverse().map((h) => Uint8Array.from(h));
    if (old && hops.length > old.hops.length && now - old.at < 3_600_000) return;
    const same = old && old.hops.length === hops.length && old.hops.every((h, i) => keyHex(h) === keyHex(hops[i]));
    routes.set(num, { hops, at: now });
    if (same) return; // nothing new to save
    // Show how far it is, unless the radio knows its own route to it
    const n = s.nodes.get(num);
    if (n && !this.routes.has(num) && n.hopsAway !== hops.length) s.emit({ type: "node", node: s.touch(num, { hopsAway: hops.length }, false) });
    for (const [k, r] of routes) if (now - r.at > this.opts.advertRouteMaxAgeMs) routes.delete(k);
    s.save("advert routes", (db) => db.setMeta("advertRoutes", JSON.stringify(Object.fromEntries(
      [...routes].map(([k, r]) => [k, { hops: r.hops.map(keyHex), at: r.at }])))));
  }

  /**
   * Send a command frame and wait for the radio's answer with this response code (for "sent": its estimate of how
   * long a reply takes). An error answer rejects with the text given for its code; err.code is the code.
   */
  private sendExpecting(frame: Uint8Array, code: number, errors: Record<number, string> = {}): Promise<any> {
    const c = this.conn, R = Constants.ResponseCodes;
    return new Promise((resolve, reject) => {
      const onDone = (r: any) => { c.off(R.Err, onErr); resolve(r); };
      const onErr = (r: any) => {
        c.off(code, onDone);
        const n = r?.errCode;
        reject(Object.assign(new Error(errors[n] ?? `the radio refused it (error ${n ?? "?"})`), { code: n }));
      };
      c.once(code, onDone); c.once(R.Err, onErr);
      Promise.resolve(c.sendToRadioFrame(frame)).catch((e: unknown) => { c.off(code, onDone); c.off(R.Err, onErr); reject(e); });
    });
  }

  // ---- region (flood scope) ----

  /** The region names this app looks for on packets heard: the radio's own region, then the ones listed in the settings. */
  private knownRegions(): string[] {
    this.regionLabels ??= regionNames(this.state.database?.getMeta("regionLabels") ?? "");
    return [...new Set([this.region, ...this.regionLabels].filter((n): n is string => !!n))];
  }

  /** Which known region a packet's region code is for: its name, or "" when it is tagged with a region not known here. */
  private regionOf(code: number, typeNum: number, payload: Uint8Array): string {
    for (const name of this.knownRegions()) {
      let key = this.regionKeys.get(name);
      if (!key) { key = regionKey(name); this.regionKeys.set(name, key); }
      if (regionCode(key, typeNum, payload) === code) return name;
    }
    return "";
  }


  /** The region saved on the radio: its name, "" for none, or undefined when its firmware can't keep one. */
  private async savedRegion(): Promise<string | undefined> {
    try {
      const r = await this.sendExpecting(Uint8Array.of(GET_DEFAULT_FLOOD_SCOPE), DEFAULT_FLOOD_SCOPE);
      const d: Uint8Array = r?.data ?? new Uint8Array();
      const end = d.subarray(0, 31).indexOf(0);
      return Buffer.from(d.subarray(0, end < 0 ? Math.min(31, d.length) : end)).toString("utf8").replace(/^#/, "");
    } catch (e) {
      if ((e as any)?.code === ERR_UNSUPPORTED) return undefined;
      throw e;
    }
  }

  /**
   * Tag this connection's flood messages with the region ("" clears it). Also replaces a region the phone app may
   * have set on the radio for its own connection, which would otherwise carry on until the radio restarts.
   */
  private useRegion(name: string) {
    return this.sendExpecting(Uint8Array.from([SET_FLOOD_SCOPE, 0, ...(name ? regionKey(name) : [])]), Constants.ResponseCodes.Ok);
  }

  /** On connect: read the saved region (or the one this app keeps for older firmware) and use it. */
  private async loadRegion() {
    const s = this.state;
    try {
      const saved = await this.run("its region", () => this.savedRegion());
      this.regionSaved = saved !== undefined;
      this.region = saved ?? s.database?.getMeta("region") ?? "";
      s.emit({ type: "settings", settings: this.settings() });
      await this.run("its region", () => this.useRegion(this.region!));
    } catch (e) {
      // firmware before regions (v8): there is nothing to set
      if ((e as any)?.code !== ERR_UNSUPPORTED) console.warn(`[meshcore] couldn't set the radio's region: ${(e as Error)?.message ?? e}`);
    }
  }

  /** What a channel's region setting is kept under: its name (slots can move), or its slot for an unnamed one. */
  private chanKey(channel: number) {
    const c = this.state.channels().find((x) => x.index === channel);
    return c?.named && c.name ? c.name : `slot ${channel}`;
  }
  private channelRegions(): Record<string, string> {
    if (!this.chanRegions) {
      try { this.chanRegions = JSON.parse(this.state.database?.getMeta("channelRegions") ?? "{}") ?? {}; } catch { this.chanRegions = {}; }
    }
    return this.chanRegions!;
  }
  /**
   * "No region" can be offered for a channel only where the radio can really send untagged: firmware 12 on has a
   * command for it; firmware that doesn't keep a region falls back to none. Firmware 11 falls back to its saved one.
   */
  private noRegionOk() { return this.fwVer >= 12 || !this.regionSaved; }
  /** The region a channel's messages go out in when it isn't the radio's own: a name, or "-" for none; else undefined. */
  private channelScope(channel: number): string | undefined {
    if (this.region === undefined) return undefined;           // firmware without regions
    const v = this.channelRegions()[this.chanKey(channel)];
    if (!v || (v === "-" && (!this.noRegionOk() || !this.region)) || v === this.region) return undefined;
    return v;
  }
  /** For a message sent on a channel: the region it goes out in ("-" sent untagged while the radio has a region). */
  private sentPath(channel: number): { path?: MessagePath } {
    const r = this.channelScope(channel) ?? this.region;
    return r ? { path: { region: r } } : {};
  }
  /**
   * Run a send on a channel (inside run()) in that channel's region: set it, send, and put the radio's region back,
   * all in one step of the command queue, so nothing else goes out in it. Channels in the radio's region just send.
   */
  private async scoped<T>(channel: number, send: () => Promise<T>): Promise<T> {
    const want = this.channelScope(channel);
    if (want === undefined) return send();
    if (want === "-" && this.fwVer >= 12) await this.sendExpecting(Uint8Array.of(SET_FLOOD_SCOPE, 1), Constants.ResponseCodes.Ok);
    else await this.useRegion(want === "-" ? "" : want);
    try { return await send(); }
    finally {
      try { await this.useRegion(this.region ?? ""); }
      catch (e) { console.warn(`[meshcore] couldn't put the radio's region back: ${(e as Error)?.message ?? e}`); }
    }
  }

  /** Save the region (on the radio when it can keep one, else with its history) and use it now. Inside run(). */
  private async saveRegion(name: string) {
    if (this.regionSaved) {
      const frame = name ? Uint8Array.from([SET_DEFAULT_FLOOD_SCOPE, ...Buffer.concat([Buffer.from(name, "utf8"), Buffer.alloc(31)]).subarray(0, 31), ...regionKey(name)])
        : Uint8Array.of(SET_DEFAULT_FLOOD_SCOPE);
      await this.sendExpecting(frame, Constants.ResponseCodes.Ok);
    } else this.state.database?.setMeta("region", name);
    await this.useRegion(name);
    this.region = name;
  }

  /** A trace came back: the signal each hop heard it with, and ours for the last hop. */
  private traceAnswer(d: { tag: number; pathSnrs: Uint8Array; lastSnr: number }) {
    for (const [num, p] of this.pings) {
      if (p.tag == null || p.tag !== d.tag >>> 0) continue;
      const snrs = Array.from(d.pathSnrs, (v) => int8(v) / 4), there = p.route.length + 1;
      this.pingDone(num, p, { route: p.route, routeBack: [...p.route].reverse(),
        snrTowards: snrs.slice(0, there), snrBack: [...snrs.slice(there), d.lastSnr] });
      return;
    }
  }

  /** A path discovery was answered: the route there and the route the answer took back (no signal readings). */
  private discoveryAnswer(data: Uint8Array) {
    if (data.length < 8) return;
    const prefix = keyHex(data.subarray(1, 7));
    for (const [num, p] of this.pings) {
      if (p.prefix !== prefix) continue;
      let i = 7;
      const outLen = data[i++], out = routeHops(outLen, data.subarray(i)) ?? [];
      i += out.reduce((n, h) => n + h.length, 0);
      const back = i < data.length ? routeHops(data[i], data.subarray(i + 1)) ?? [] : [];
      this.routes.set(num, out); // the radio uses this route from now on
      const n = this.state.nodes.get(num);
      if (n) n.hopsAway = out.length; // saved and sent with the touch below
      const resolve = (hops: Uint8Array[]) => hops.map((h) => this.byPrefix(h) || BROADCAST);
      this.pingDone(num, p, { route: resolve(out), routeBack: resolve(back), snrTowards: [], snrBack: [] });
      return;
    }
  }

  private pingDone(num: number, p: Ping, r: { route: number[]; routeBack: number[]; snrTowards: number[]; snrBack: number[] }) {
    clearTimeout(p.timer); this.pings.delete(num);
    const s = this.state, result = { num, rtt: s.now() - p.t0, ...r };
    // It answered, and the repeaters on the way passed it on: all were heard just now
    for (const n of new Set([num, ...r.route, ...r.routeBack]))
      if (n && n !== BROADCAST && n !== s.myNode && s.nodes.has(n)) { s.emit({ type: "node", node: s.touch(n) }); s.alerts?.heard(n); }
    s.save("ping", (db) => db.addPing({ time: s.now(), ok: true, ...result }));
    s.emit({ type: "ping", state: "ok", ...result });
  }

  /** @param record store it in history (only for pings that were actually sent) */
  /** @param tried the trace that got no answer: the page shows the route it was sent along (it can't tell where it stopped) */
  private failPing(num: number, error: string, record = false, tried?: Ping) {
    const route = tried?.tag != null ? { route: tried.route, routeBack: [...tried.route].reverse(), hops: tried.hops ?? [] } : {};
    if (record) this.state.save("ping", (db) => db.addPing({ time: this.state.now(), num, ok: false, error,
      ...(tried?.tag != null ? { route: tried.route, routeBack: [...tried.route].reverse() } : {}) }));
    this.state.emit({ type: "ping", num, state: "fail", error, ...route });
  }

  // ---- repeaters and room servers: login and status ----

  /** A node a route can be chosen for; throws saying why not. */
  private routable(num: number) {
    if (this.stopped) throw new Error("Radio is not connected right now");
    if (num === this.state.myNode) throw new Error("That is this radio");
    if (!this.keys.has(num)) throw new Error("This node's key isn't known yet: wait until it advertises, then try again");
  }

  /**
   * Send a request to a node and wait for its answer (a push naming the node by its key prefix): first the radio's
   * "sent" (with its estimate of how long an answer takes), then the answer, or a time limit.
   */
  private async ask(kind: "login" | "status", num: number, frame: Uint8Array, what: string, noAnswer: string): Promise<any> {
    const key = this.keys.get(num)!, id = `${kind}:${keyHex(key.subarray(0, 6))}`;
    if (this.awaiting.has(id)) throw new Error("Still waiting for its answer");
    // Listen from the start, for up to the longest wait: a busy radio can take longer than the command time limit to
    // say "sent", yet send the request, and the node's answer then still counts
    const answer = new Promise<any>((resolve, reject) =>
      this.awaiting.set(id, { resolve, reject, timer: this.answerTimer(id, this.opts.pingMaxWaitMs, noAnswer) }));
    answer.catch(() => {}); // a disconnect rejects it, maybe before it is returned
    try {
      await this.useRoute(num);
      const sent = await this.run(what, () => this.sendExpecting(frame, Constants.ResponseCodes.Sent,
        { 2: "it isn't in your radio's contacts: add it first" }));
      this.lastVia.set(num, sent?.result === 1 ? "flood" : "direct");
      if (this.stopped) throw new Error("Radio is not connected right now");
      const ms = Math.min(this.opts.pingMaxWaitMs, Math.max(this.opts.askMinWaitMs, (Number(sent?.estTimeout) || 0) + this.opts.pingGraceMs));
      const w = this.awaiting.get(id);
      if (w) { clearTimeout(w.timer); w.timer = this.answerTimer(id, ms, noAnswer); }
    } catch (e) {
      // Refused, or disconnected: no answer will come. Only slow to say "sent": keep listening.
      if (!String((e as Error)?.message).startsWith("The radio didn't answer")) {
        const w = this.awaiting.get(id);
        if (w) { clearTimeout(w.timer); this.awaiting.delete(id); }
        throw e;
      }
    }
    return answer;
  }
  /** Give up on a node's answer after ms. */
  private answerTimer(id: string, ms: number, noAnswer: string) {
    const timer = setTimeout(() => {
      const w = this.awaiting.get(id);
      if (!w) return;
      this.awaiting.delete(id);
      w.reject(new Error(`No answer within ${Math.round(ms / 1000)}s: ${noAnswer}`));
    }, ms);
    timer.unref?.();
    return timer;
  }
  private answer(kind: "login" | "status", prefix: ArrayLike<number>, value: unknown) {
    const id = `${kind}:${keyHex(Uint8Array.from(prefix))}`, w = this.awaiting.get(id);
    if (!w) return;
    clearTimeout(w.timer); this.awaiting.delete(id);
    w.resolve(value);
  }
  /** A node that takes logins and status requests: a repeater or room server whose key is known. */
  private server(num: number) {
    const n = this.state.nodes.get(num);
    if (this.stopped) throw new Error("Radio is not connected right now");
    if (!this.keys.has(num) || !n) throw new Error("This node's key isn't known yet: wait until it advertises, then try again");
    if (n.role !== "REPEATER" && n.role !== "ROOM") throw new Error("Only repeaters and room servers take a login");
    return this.keys.get(num)!;
  }

  /**
   * Log in to a repeater or room server; a blank password logs in as a guest (where the server allows it). A room
   * server then sends its members' posts. The password goes to the node only: it is never stored or logged.
   */
  async login(num: number, password: string) {
    const key = this.server(num), pw = Buffer.from(password, "utf8");
    if (pw.length > 15) throw new Error("MeshCore passwords are at most 15 characters");
    // Repeaters don't answer a wrong password at all (room servers say so), so silence usually means that
    const r = await this.ask("login", num, Uint8Array.from([26, ...key, ...pw]), "login", password
      ? "the password may be wrong (a repeater doesn't answer a wrong one), or it is out of reach"
      : "it may not take guests (a repeater then doesn't answer: enter its password), or it is out of reach");
    if (!r.ok) throw new Error(password ? "Wrong password" : "It doesn't take guests: enter a password");
    this.logins.set(num, { admin: r.admin });
    const s = this.state;
    s.emit({ type: "node", node: s.touch(num) }); s.alerts?.heard(num);
    return { admin: r.admin, via: this.lastVia.get(num) };
  }

  /**
   * Send a text command to a repeater or room server logged in to as admin ("get name", "set tx 20", "advert") and
   * resolve with its reply. It goes like a direct message; the reply comes back as one. Each starts with a tag
   * ("3F|") the repeater copies into its reply, so a late reply isn't taken for the next command's. "clock sync"
   * becomes "time <now>": companion firmware puts its own clock in a command, so this PC's time is sent instead.
   */
  repeaterCommand(num: number, text: string): Promise<string> {
    const key = this.server(num);
    if (!this.logins.get(num)?.admin) throw new Error("Log in to it as admin first (after the radio reconnects, log in again)");
    let line = text.trim();
    if (!line) throw new Error("Enter a command");
    if (/[\r\n]/.test(line)) throw new Error("One command at a time (no line breaks)");
    const clockSync = line.toLowerCase() === "clock sync";
    if (clockSync) line = `time ${Math.floor(this.state.now() / 1000)}`;
    if (Buffer.byteLength(line, "utf8") > REPEATER_COMMAND_MAX) throw new Error(`Commands are at most ${REPEATER_COMMAND_MAX} bytes`);
    const before = this.cliChains.get(num) ?? Promise.resolve();
    const p = before.catch(() => {}).then(() => this.sendRepeaterCommand(num, key, line, clockSync));
    const chain = p.catch(() => {});
    this.cliChains.set(num, chain);
    void chain.then(() => { if (this.cliChains.get(num) === chain) this.cliChains.delete(num); });
    return p;
  }

  private async sendRepeaterCommand(num: number, key: Uint8Array, line: string, clockSync = false): Promise<string> {
    if (this.stopped) throw new Error("Radio is not connected right now");
    // The radio going away while the command is still being handed over fails it the same way as one waiting for its answer
    const gone = () => new Error("Radio disconnected before the answer arrived");
    const what = describeCommand(line), who = this.state.nodes.get(num)?.name ?? `!${(num >>> 0).toString(16).padStart(8, "0")}`;
    const tags: string[] = [], started = Date.now();
    let settle!: { resolve: (v: string) => void; reject: (e: Error) => void };
    const answer = new Promise<string>((resolve, reject) => { settle = { resolve, reject }; });
    answer.catch(() => {}); // a disconnect while a try is still being sent: thrown when it is awaited
    const pending: { num: number; resolve: (v: string) => void; reject: (e: Error) => void; timer?: NodeJS.Timeout } =
      { num, resolve: (v) => settle.resolve(v), reject: (e) => settle.reject(e) };
    const done = () => { clearTimeout(pending.timer); for (const t of tags) if (this.cliPending.get(t) === pending) this.cliPending.delete(t); };
    try {
      const tries = Math.max(1, this.opts.repeaterTries);
      let ms = 0;
      for (let attempt = 0; attempt < tries; attempt++) {
        let tag = "";
        for (let i = 0; i < 256 && (!tag || this.cliPending.has(tag)); i++) tag = `${(this.cliTag++ & 0xff).toString(16).toUpperCase().padStart(2, "0")}|`;
        tags.push(tag); this.cliPending.set(tag, pending);
        // A clock sync sent again carries the time it is sent at, not the first try's
        const text = clockSync ? `time ${Math.floor(this.state.now() / 1000)}` : line;
        try { await this.useRoute(num); } catch (e) { throw this.stopped ? gone() : e; }
        const ts = Buffer.alloc(4); ts.writeUInt32LE(Math.floor(this.state.now() / 1000) >>> 0);
        const frame = Uint8Array.from([2, Constants.TxtTypes.CliData, attempt & 3, ...ts, ...key.subarray(0, 6), ...Buffer.from(tag + text, "utf8")]);
        let sent: { estTimeout?: number } | undefined;
        try {
          sent = await this.run("repeater command", () => this.sendExpecting(frame, Constants.ResponseCodes.Sent,
            { 2: "it isn't in your radio's contacts: add it first" }));
        } catch (e) { throw this.stopped ? gone() : e; }
        if (this.stopped) throw gone();
        // A restarting repeater doesn't answer
        if (/^reboot\b/i.test(line)) return "Sent: it restarts now, without answering";
        // A busy mesh can pass the answer on well after the radio's own estimate: wait as long as for a login
        ms = Math.min(this.opts.pingMaxWaitMs, Math.max(this.opts.askMinWaitMs, (Number(sent?.estTimeout) || 0) + this.opts.pingGraceMs));
        clearTimeout(pending.timer);
        const timedOut = new Promise<"timeout">((resolve) => { pending.timer = setTimeout(() => resolve("timeout"), ms); pending.timer.unref?.(); });
        const r = await Promise.race([answer, timedOut]);
        if (r !== "timeout") {
          console.log(`[meshcore] ${who}: "${what}" answered in ${secs(Date.now() - started)}${attempt ? ` (sent ${attempt + 1} times)` : ""}`);
          return r;
        }
        if (attempt + 1 < tries) console.warn(`[meshcore] ${who}: no answer to "${what}" within ${Math.round(ms / 1000)}s: sending it again`);
      }
      console.warn(`[meshcore] ${who}: no answer to "${what}" (sent ${tries} time${tries === 1 ? "" : "s"}, ${secs(Date.now() - started)} in all)`);
      throw new Error(`No answer within ${Math.round(ms / 1000)}s${tries > 1 ? ` (sent ${tries} times)` : ""}: it may be out of reach, or no longer have you logged in`);
    } finally { done(); }
  }

  /**
   * A repeater's reply to a command: to the command with its tag (none waiting: a late reply to one that gave up),
   * or, untagged (firmware that doesn't copy tags), to its oldest command waiting.
   */
  private cliReply(num: number, text: string) {
    const m = /^([0-9A-Fa-f]{2}\|)\s?/.exec(text);
    const p = m ? (this.cliPending.get(m[1].toUpperCase())?.num === num ? this.cliPending.get(m[1].toUpperCase()) : undefined)
      : [...this.cliPending.values()].find((x) => x.num === num);
    if (!p) return; // a late reply to a command that gave up
    p.resolve(m ? text.slice(m[0].length) : text);
    const s = this.state;
    s.emit({ type: "node", node: s.touch(num) }); s.alerts?.heard(num);
  }

  /**
   * Run a command on this radio's own command line ("get tx.media", "ver", "get radio"), as the phone apps' command screen
   * does, and resolve with its reply. Firmware that has a command line takes it over this connection (command 0x42),
   * so Watch stays connected; older firmware refuses it. Each starts with a tag ("3F|") the radio copies into its
   * reply, so a late reply isn't taken for the next command's. The radio's private key is never asked for here.
   */
  radioCommand(text: string): Promise<string> {
    const line = text.trim();
    if (!line) throw new Error("Enter a command");
    if (/[\r\n\0]/.test(line)) throw new Error("One command at a time (no line breaks)");
    if (Buffer.byteLength(line, "utf8") > REPEATER_COMMAND_MAX) throw new Error(`Commands are at most ${REPEATER_COMMAND_MAX} bytes`);
    if (/^get\s+prv\.key\b/i.test(line)) throw new Error("Watch doesn't show the radio's private key: anyone who has it can pose as this radio");
    if (this.stopped) throw new Error("Radio is not connected right now");
    const tag = `${(this.cliTag++ & 0xff).toString(16).toUpperCase().padStart(2, "0")}|`, R = Constants.ResponseCodes;
    const restarts = /^(reboot|poweroff|shutdown)\b/i.test(line), ms = this.opts.commandTimeoutMs;
    // Its own wait (not run's), so a command that gets no answer stops waiting for one before the next goes
    return this.run(`radio command "${describeCommand(line)}"`, () => new Promise<string>((resolve, reject) => {
      const c = this.conn;
      if (this.stopped) return reject(new Error("Radio is not connected right now"));
      const end = () => { clearTimeout(timer); c.off(R.Err, onErr); if (this.radioCmd === p) this.radioCmd = undefined; };
      const p = { tag, resolve: (v: string) => { end(); resolve(v); }, reject: (e: Error) => { end(); reject(e); } };
      const onErr = (r: any) => p.reject(new Error(r?.errCode === ERR_UNSUPPORTED
        ? "This radio's firmware has no command line Watch can use: update its firmware" : `The radio refused it (error ${r?.errCode ?? "?"})`));
      const timer = setTimeout(() => p.reject(new Error(`No answer from the radio within ${Math.round(ms / 1000)}s`)), ms);
      this.radioCmd = p;
      c.once(R.Err, onErr);
      Promise.resolve(c.sendToRadioFrame(Uint8Array.from([RUN_CLI_COMMAND, ...Buffer.from(tag + line, "utf8")])))
        .catch((e: unknown) => p.reject(e instanceof Error ? e : new Error(String(e))));
    }), 0).catch((e) => {
      // A radio told to restart may go before it answers
      if (restarts && this.stopped) return "Sent: the radio restarts now";
      throw e;
    });
  }

  /** The radio's reply to a command for its own command line: to the one waiting, by its tag (or untagged, from firmware that doesn't copy it). */
  private radioCliReply(data: Uint8Array) {
    const p = this.radioCmd;
    if (!p || this.stopped) return; // a late reply to one that gave up
    const text = Buffer.from(data).toString("utf8").replace(/\0+$/, "");
    if (text.startsWith(p.tag)) p.resolve(text.slice(p.tag.length).replace(/^ /, ""));
    else if (!/^[0-9A-F]{2}\|/i.test(text)) p.resolve(text);
  }

  /** The route chosen for each node, kept with this radio's history ("direct", the radio's saved path, isn't kept). */
  private savedRepeaterRoutes(): Map<number, RepeaterRoute> {
    try {
      const v = JSON.parse(this.state.database?.getMeta("repeaterRoutes") ?? "{}");
      return new Map(Object.entries(v ?? {}).filter(([, r]: [string, any]) => r?.mode === "flood" || r?.mode === "path")
        .map(([k, r]: [string, any]) => [Number(k) >>> 0, r.mode === "path" ? { mode: "path", path: String(r.path ?? "") } : { mode: "flood" }]));
    } catch { return new Map(); }
  }

  /**
   * Choose how messages go to a node (and logins, status requests and commands to a repeater or room server): "direct" along the radio's saved
   * path (it floods when it has none, and saves the path the answer came back by), always "flood", or a "path" set
   * here. Kept with this radio's history, and sent to every page: {type:"repeaterRoute", num, mode, path?}.
   */
  setRepeaterRoute(num: number, mode: string, path?: string): RepeaterRoute {
    this.routable(num);
    let route: RepeaterRoute;
    if (mode === "direct" || mode === "flood") route = { mode };
    else if (mode === "path") route = { mode, path: parseRoutePath(String(path ?? "")).hops.join(",") };
    else throw new Error("Choose direct, flood or a path");
    const all = this.savedRepeaterRoutes();
    if (route.mode === "direct") all.delete(num); else all.set(num, route);
    this.state.save("repeater routes", (db) => db.setMeta("repeaterRoutes", JSON.stringify(Object.fromEntries(all))));
    this.state.emit({ type: "repeaterRoute", num, ...route });
    return route;
  }

  /**
   * Before sending to a node, set the radio's saved path to the route chosen for it: none for flood (the radio
   * then floods, and saves the path the answer comes back by, so it is cleared every time), or the path set here.
   */
  private async useRoute(num: number) {
    if (this.savedRepeaterRoutes().has(num)) await this.run("setting its route", () => this.applyRoute(num));
  }
  /** useRoute's commands, for inside run(). */
  private async applyRoute(num: number) {
    const route = this.savedRepeaterRoutes().get(num), key = this.keys.get(num);
    if (!route || !key) return;
    const R = Constants.ResponseCodes, s = this.state;
    if (route.mode === "flood") {
      await this.sendExpecting(Uint8Array.from([13, ...key]), R.Ok, { 2: "it isn't in your radio's contacts: add it first" });
      this.routes.delete(num);
      this.cachePath(num, -1, new Uint8Array(0));
      return;
    }
    const { len, bytes } = parseRoutePath(route.path ?? "");
    const ct = this.savedContacts()?.list.find((c) => numOfKey(c.publicKey) === num);
    if (!ct) throw new Error("It isn't in your radio's contacts: add it first");
    // Its contact as the radio has it, with only the path changed (its last advert time is the radio's replay guard)
    const f = Buffer.alloc(1 + 32 + 3 + 64 + 32 + 12);
    let i = f.writeUInt8(9, 0); // AddUpdateContact
    i += Buffer.from(key).copy(f, i);
    i = f.writeUInt8(ct.type ?? 2, i); i = f.writeUInt8(ct.flags ?? 0, i); i = f.writeUInt8(len, i);
    Buffer.from(bytes).copy(f, i); i += 64;
    Buffer.from(ct.advName ?? "", "utf8").copy(f, i, 0, 31); i += 32;
    i = f.writeUInt32LE((ct.lastAdvert ?? 0) >>> 0, i);
    i = f.writeInt32LE(ct.advLat ?? 0, i);
    f.writeInt32LE(ct.advLon ?? 0, i);
    await this.sendExpecting(f, R.Ok, { 3: "The radio's contact list is full: remove some first" });
    this.cachePath(num, len, bytes);
    const hops = routeHops(len, bytes) ?? [];
    this.routes.set(num, hops);
    if (s.nodes.get(num)?.hopsAway !== hops.length) s.emit({ type: "node", node: s.touch(num, { hopsAway: hops.length }, false) });
  }

  /** The saved copy of a contact gets the path just written to the radio, or the next read would bring the old one back. */
  private cachePath(num: number, len: number, bytes: Uint8Array) {
    const cache = this.savedContacts(), ct = cache?.list.find((c) => numOfKey(c.publicKey) === num);
    if (!cache || !ct || (ct.outPathLen === len && keyHex(Uint8Array.from(ct.outPath)) === keyHex(bytes))) return;
    ct.outPathLen = len; ct.outPath = bytes;
    this.saveContacts(cache.lastmod, cache.list);
  }

  /** Ask a repeater or room server for its status; its battery and uptime also go to its history. */
  async status(num: number): Promise<NodeStatus> {
    const key = this.server(num);
    const st = parseStatus(new Uint8Array(await this.ask("status", num, Uint8Array.from([27, ...key]), "status request", "it may be out of reach, or no longer have you logged in")));
    if (!st) throw new Error("Its answer couldn't be read");
    this.state.recordTelemetry(num, { voltage: st.voltage, battery: st.battery, uptime: st.uptime });
    return st;
  }

  // ---- the radio's contacts ----

  /**
   * Add a node to the radio's contacts (with what the app knows of it: key, type, name, position; the radio finds a
   * route when it next hears from it), or remove it from there. A removed node stays in the app, with its history.
   */
  async setInRadio(num: number, on: boolean) {
    const s = this.state, key = this.keys.get(num), n = s.nodes.get(num), R = Constants.ResponseCodes;
    if (this.stopped) throw new Error("Radio is not connected right now");
    if (num === s.myNode) throw new Error("That is this radio");
    if (!key || !n) throw new Error("This node's key isn't known yet: wait until it advertises, then try again");
    if (on) {
      if (this.contacts.has(num)) return;
      const f = Buffer.alloc(1 + 32 + 3 + 64 + 32 + 12);
      let i = f.writeUInt8(9, 0); // AddUpdateContact
      i += Buffer.from(key).copy(f, i);
      const type = Number(Object.keys(ROLES).find((k) => ROLES[+k] === n.role) ?? 1);
      i = f.writeUInt8(type, i); i = f.writeUInt8(0, i); i = f.writeUInt8(0xff, i); // flags; no route known: flood
      i += 64;
      Buffer.from(n.name ?? "", "utf8").copy(f, i, 0, 31); i += 32;
      i = f.writeUInt32LE(Math.floor((n.lastHeard || 0) / 1000), i);
      i = f.writeInt32LE(n.lat != null ? Math.round(n.lat * 1e6) : 0, i);
      f.writeInt32LE(n.lon != null ? Math.round((n.lon ?? 0) * 1e6) : 0, i);
      await this.run("adding a contact", () => this.sendExpecting(f, R.Ok, { 3: "The radio's contact list is full: remove some first" }));
      await this.loadContacts();
    } else {
      if (!this.contacts.has(num)) { const m = this.markContact(num, false); if (m) s.emit({ type: "node", node: m }); return; }
      await this.run("removing a contact", () => this.sendExpecting(Uint8Array.from([15, ...key]), R.Ok)).catch((e) => {
        if (e?.code !== 2) throw e; // 2: not in its list (already gone)
      });
      this.uncache([num]);
      const m = this.markContact(num, false);
      if (m) s.emit({ type: "node", node: m });
    }
  }

  /** These nodes were removed from the list (cleared as stale): also take them off the radio's contacts. */
  forget(nums: number[]) {
    const R = Constants.ResponseCodes, inRadio = nums.filter((n) => this.contacts.has(n) && this.keys.has(n));
    for (const num of nums) {
      const p = this.pings.get(num); if (p) { clearTimeout(p.timer); this.pings.delete(num); }
      this.routes.delete(num); this.contacts.delete(num);
    }
    this.uncache(inRadio);
    if (!inRadio.length || this.stopped) return;
    let removed = 0;
    Promise.all(inRadio.map((num) => this.run("removing a contact", () => this.sendExpecting(Uint8Array.from([15, ...this.keys.get(num)!]), R.Ok))
      .then(() => { removed++; }, () => {}))).then(() => {
      if (removed) console.log(`[meshcore] removed ${removed} stale contact(s) from the radio`);
    });
  }

  /** MeshCore radios don't keep favorites: they are kept in this app only (for the star and favorite alerts). */
  async setFavorite(num: number, fav: boolean) { this.state.setFav(num, fav); }

  /**
   * The Scan button: send this radio's advert across the mesh (flooded), so nodes that hear it can add it and see where
   * it is. MeshCore has no way to ask other nodes to announce themselves. Once every 10 minutes.
   */
  scanNodes() {
    const s = this.state;
    if (this.stopped) throw new Error("Radio is not connected right now");
    const wait = this.scanReadyAt - s.now();
    if (wait > 0) throw new Error(`Wait ${Math.ceil(wait / 60_000)} min: one advert every ${this.opts.advertCooldownMs / 60_000} minutes`);
    this.scanReadyAt = s.now() + this.opts.advertCooldownMs;
    s.emit({ type: "scan", state: "sent", advert: true, readyAt: this.scanReadyAt });
    this.run("advert", () => this.conn.sendFloodAdvert()).then(
      () => s.emit({ type: "scan", state: "done", advert: true, readyAt: this.scanReadyAt }),
      (e) => {
        this.scanReadyAt = 0; // it didn't go out: allow another try
        s.emit({ type: "scan", state: "fail", advert: true, error: e?.message ?? "The radio refused to send it", readyAt: 0 });
      });
  }

  /** Read the radio's contacts again; optionally clear stale nodes afterwards. */
  refreshNodes(clearStale: boolean) {
    const s = this.state, before = s.nodes.size;
    if (this.stopped) throw new Error("Radio is not connected right now");
    s.emit({ type: "nodesRefresh", state: "running" });
    this.loadContacts(true).then(() => {
      const added = Math.max(0, s.nodes.size - before);
      const removed = clearStale ? s.clearStale() : [];
      s.flush();
      s.emit({ type: "nodesRefresh", state: "done", nodes: s.nodes.size, added, removed: removed.length });
    }, (e) => s.emit({ type: "nodesRefresh", state: "fail", error: e?.message ?? String(e) }));
  }

  // ---- settings ----

  /** Settings newer firmware has: its custom settings (GPS) and the frequencies it allows client repeat on. Best effort. */
  private async loadExtras() {
    try {
      const r = await this.run("its custom settings", () => this.sendExpecting(Uint8Array.of(GET_CUSTOM_VARS), CUSTOM_VARS));
      this.customVars = parseCustomVars(r?.data ?? new Uint8Array());
    } catch { this.customVars = undefined; }
    if (!this.devExtra) return;
    try {
      const r = await this.run("its repeat frequencies", () => this.sendExpecting(Uint8Array.of(GET_REPEAT_FREQS), REPEAT_FREQS));
      this.repeatFreqs = parseRepeatFreqs(r?.data ?? new Uint8Array());
    } catch { this.repeatFreqs = undefined; }
  }

  /**
   * Its settings as form fields: name; radio (with the phone apps' presets) and client repeat; who may ask it for
   * telemetry; the position it advertises and its GPS; adding contacts; region; path hash size. Plus its actions.
   */
  settings(): RadioSettings | null {
    const x = this.self;
    if (!x) return null;
    const restart = true, r: ArrayLike<number> = x.reserved ?? [0, 0, 0], tm = Number(r[2]) || 0, ex = this.devExtra, vars = this.customVars;
    const mhz = x.radioFreq / 1000, khz = x.radioBw / 1000;
    const preset = MESHCORE_PRESETS.find((p) => Math.abs(p.freq - mhz) < 0.0005 && p.bw === khz && p.sf === x.radioSf && p.cr === x.radioCr);
    const who = (bits: number) => Math.min(2, (tm >> bits) & 3);
    const ranges = this.repeatFreqs?.length ? ` (${this.repeatFreqs.map((f) => f.lo === f.hi ? fmtMhz(f.lo) : `${fmtMhz(f.lo)}–${fmtMhz(f.hi)}`).join(", ")} MHz)` : "";
    const fields: SettingField[] = [
      { key: "owner.name", section: "Owner", label: "Name", type: "text", value: x.name ?? "", maxBytes: 31, help: "Sent in its adverts and before its channel messages" },
      { key: "radio.preset", section: "Radio", label: "Preset", type: "select", value: preset?.name ?? "", restart,
        options: [{ value: "", label: "Custom" }, ...MESHCORE_PRESETS.map((p) => ({ value: p.name, label: `${p.name} (${p.freq} MHz)`,
          sets: { "radio.freq": p.freq, "radio.bw": p.bw, "radio.sf": p.sf, "radio.cr": p.cr } }))],
        help: "The usual radio settings for an area, as the phone apps list them. Picking one fills in the four below. Off-Grid ones are for client repeat" },
      { key: "radio.freq", section: "Radio", label: "Frequency", type: "number", value: mhz, min: 150, max: 2500, step: 0.001, unit: "MHz", restart },
      { key: "radio.bw", section: "Radio", label: "Bandwidth", type: "select", value: khz, unit: "kHz", restart,
        options: withCurrent(BANDWIDTHS, khz).map((v) => ({ value: v, label: String(v) })) },
      { key: "radio.sf", section: "Radio", label: "Spreading factor", type: "number", value: x.radioSf, min: 5, max: 12, restart },
      { key: "radio.cr", section: "Radio", label: "Coding rate", type: "number", value: x.radioCr, min: 5, max: 8, restart,
        help: "Every node you talk to needs the same frequency, bandwidth, spreading factor and coding rate" },
      ...(ex ? [{ key: "radio.repeat", section: "Radio", label: "Client repeat", type: "bool" as const, value: !!ex.clientRepeat, restart,
        help: `Pass on other radios' packets, for meshing off-grid without repeaters. Only on the frequencies the radio allows${ranges}` }] : []),
      { key: "radio.txPower", section: "Radio", label: "TX power", type: "number", value: x.txPower, min: 1, max: Math.max(1, x.maxTxPower || 30), unit: "dBm" },
      { key: "privacy.base", section: "Privacy", label: "Who can ask for its battery", type: "select", value: who(0), options: TELEMETRY_CHOICES,
        help: "Basic telemetry: battery level and similar" },
      { key: "privacy.location", section: "Privacy", label: "Who can ask for its location", type: "select", value: who(2), options: TELEMETRY_CHOICES },
      { key: "privacy.sensors", section: "Privacy", label: "Who can ask for its sensors", type: "select", value: who(4), options: TELEMETRY_CHOICES,
        help: "Only contacts you allow: the contacts given that permission in the phone apps" },
      { key: "privacy.advertPosition", section: "Privacy", label: "Share its position in adverts", type: "bool", value: (Number(r[1]) || 0) !== 0,
        help: "Off: its adverts carry no position, whatever is set under Location" },
      { key: "privacy.multiAck", section: "Privacy", label: "Extra delivery confirmations", type: "bool", value: (Number(r[0]) || 0) !== 0,
        help: "Confirm each direct message it receives more than once, so fewer confirmations are lost on a busy mesh" },
      { key: "position.lat", section: "Location & GPS", label: "Latitude", type: "number", value: x.advLat / 1e6, min: -90, max: 90, step: 0.000001 },
      { key: "position.lon", section: "Location & GPS", label: "Longitude", type: "number", value: x.advLon / 1e6, min: -180, max: 180, step: 0.000001,
        help: "0 and 0: it shares no position" },
      ...(vars && "gps" in vars ? [{ key: "gps.on", section: "Location & GPS", label: "GPS", type: "bool" as const, value: vars.gps === "1",
        help: "On: the radio takes its position from its GPS" }] : []),
      ...(vars && "gps_interval" in vars ? [{ key: "gps.interval", section: "Location & GPS", label: "GPS update every", type: "number" as const,
        value: Number(vars.gps_interval) || 0, min: 0, max: 86400, unit: "s" }] : []),
      { key: "contacts.autoAdd", section: "Contacts", label: "Add new contacts automatically", type: "bool", value: !x.manualAddContacts,
        help: "Off: nodes heard advertising show here, and you add the ones you want from their card" },
    ];
    if (this.region !== undefined) fields.push({ key: "region.name", section: "Channels & regions", label: "Default region", type: "text", value: this.region, maxBytes: 30, optional: true,
      help: "The region messages are tagged with unless a channel picks another (below), e.g. sea (as in the MeshCore app). Repeaters set to pass on only " +
        "their region's messages drop untagged ones. Blank: none." +
        (this.regionSaved ? "" : " This radio's firmware can't keep it, so the app sets it each time it connects.") });
    fields.push({ key: "region.labels", section: "Channels & regions", label: "Regions used around you", type: "text", value: this.regionLabelsText(), maxBytes: 200,
      optional: true, help: "Region names used on your mesh, separated by spaces or commas, e.g. west pnw wa sea. A channel can use any of them " +
        "(below), and Traffic and messages tagged with one show its name. Your own region is always recognized; one not listed shows as ?. " +
        "Kept by this app, not on the radio." });
    if (this.region !== undefined) {
      const chans = this.state.channels().sort((a, b) => a.index - b.index), regions = this.channelRegions();
      chans.forEach((ch, i) => {
        const v = regions[this.chanKey(ch.index)] ?? "", names = [...new Set([...this.regionLabelsText().split(" ").filter(Boolean), ...(v && v !== "-" ? [v] : [])])];
        fields.push({ key: `region.ch.${ch.index}`, section: "Channels & regions", label: ch.named && ch.name ? ch.name : `Channel ${ch.index}`, type: "select", value: v,
          options: [{ value: "", label: `Default (${this.region || "none"})` }, ...(this.noRegionOk() || v === "-" ? [{ value: "-", label: "No region" }] : []),
            ...names.map((n) => ({ value: n, label: n }))],
          ...(i === chans.length - 1 ? { help: "The region each channel's messages, photos and requests are tagged with. Default: the region above. " +
            "Add names to the regions used around you to pick them here. Kept by this app." +
            (this.noRegionOk() ? "" : " No region needs newer firmware when the radio keeps a region.") } : {}) });
      });
    }
    if (this.channelData) {
      // Not on Public: photos and voice clips aren't sent there
      const chans = this.state.channels().filter((c) => !/^#?public$/i.test((c.name ?? "").trim())).sort((a, b) => a.index - b.index), paths = this.mediaPaths().channels;
      chans.forEach((ch, i) => fields.push({ key: `mediaPath.ch.${ch.index}`, section: "Channels & regions",
        label: `${ch.named && ch.name ? ch.name : `Channel ${ch.index}`}: photo & voice path`, type: "text", value: paths[this.chanKey(ch.index)] ?? "", maxBytes: 40, optional: true,
        ...(i === chans.length - 1 ? { help: "Send this channel's photo and voice pieces along set MediaMesh repeaters instead of flooding them: each by the start of its key, " +
          `the first one from your radio first, e.g. a1,b2 (at most ${MEDIA_CHANNEL_PATH_MAX}). Only radios in range of the last one get them. "direct": no repeaters, only radios in ` +
          "range of yours. Blank: flood. Channel texts always flood: the radio has no path for them. Kept by this app." } : {}) }));
    }
    if (ex) fields.push({ key: "advanced.pathHash", section: "Advanced", label: "Path hash size", type: "select", value: Math.min(2, ex.pathHashMode) + 1, unit: "bytes",
      options: [1, 2, 3].map((v) => ({ value: v, label: String(v) })),
      help: "How many bytes name each repeater in a route. More tells repeaters apart better; use what your mesh uses" });
    return { fields, actions: [
      { key: "syncClock", label: "Sync clock", help: "Set the radio's clock to this PC's time. Watch also does this when it connects, if the clock is off" },
      { key: "reboot", label: "Reboot", help: "Restart the radio", confirm: "Restart the radio? Watch reconnects to it by itself." },
      { key: "forgetRoutes", label: "Forget all routes", help: "Clear the route the radio keeps to each contact. It finds new ones by flooding",
        confirm: "Forget the route to every contact? The radio finds new ones by flooding its next message to each." },
      { key: "removeContacts", label: "Remove all contacts", danger: true, help: "Take every contact off the radio. They show here again as they advertise",
        confirm: "Remove every contact from the radio? This can't be undone: their saved routes go too. Nodes show here again as they advertise." },
    ] };
  }

  private regionLabelsText() {
    this.regionLabels ??= regionNames(this.state.database?.getMeta("regionLabels") ?? "");
    return this.regionLabels.join(" ");
  }

  /** Change settings: each changed group is one command; afterwards the radio's details are read back. */
  async saveSettings(patch: Record<string, unknown>) {
    const now = this.settings(), c = this.conn, s = this.state;
    if (!now || this.stopped) throw new Error("Radio is not connected right now");
    const p = checkPatch(now.fields, patch);
    // Checked before anything is changed on the radio
    const pathKeys = Object.keys(p).filter((k) => k.startsWith("mediaPath.ch."));
    for (const k of pathKeys) if (String(p[k]).trim()) p[k] = parseMediaPath(String(p[k]), MEDIA_CHANNEL_PATH_MAX).path;
    const val = (k: string) => (k in p ? p[k] : now.fields.find((f) => f.key === k)!.value) as number;
    const has = (...keys: string[]) => keys.some((k) => k in p);
    const step = async (what: string, fn: () => Promise<unknown>) => {
      try { await this.run(what, fn); } catch (e) {
        const why = (e as Error)?.message;
        throw new Error(why ? `The radio refused ${what}: ${why}` : `The radio refused ${what}`);
      }
    };
    const R = Constants.ResponseCodes, on = (k: string) => !!(k in p ? p[k] : now.fields.find((f) => f.key === k)?.value);
    const preset = p["radio.preset"] ? MESHCORE_PRESETS.find((x) => x.name === p["radio.preset"]) : undefined;
    if (preset) for (const [k, v] of Object.entries({ "radio.freq": preset.freq, "radio.bw": preset.bw, "radio.sf": preset.sf, "radio.cr": preset.cr })) if (!(k in p)) p[k] = v;
    try {
      if (has("owner.name")) await step("the name", () => c.setAdvertName(p["owner.name"]));
      if (has("radio.freq", "radio.bw", "radio.sf", "radio.cr", "radio.repeat")) {
        // [11][freq kHz][bw Hz][sf][cr], and client repeat after them on firmware that has it
        const f = Buffer.alloc(this.devExtra ? 12 : 11);
        f[0] = 11; f.writeUInt32LE(Math.round(val("radio.freq") * 1000), 1); f.writeUInt32LE(Math.round(val("radio.bw") * 1000), 5);
        f[9] = val("radio.sf"); f[10] = val("radio.cr");
        if (this.devExtra) f[11] = on("radio.repeat") ? 1 : 0;
        await step("the radio settings", () => this.sendExpecting(f, R.Ok, { 6: "a value it doesn't take (client repeat works only on the frequencies it allows)" }));
      }
      if (has("radio.txPower")) await step("the TX power", () => c.setTxPower(val("radio.txPower")));
      if (has("position.lat", "position.lon"))
        await step("the position", () => c.setAdvertLatLong(Math.round(val("position.lat") * 1e6), Math.round(val("position.lon") * 1e6)));
      if (has("contacts.autoAdd", "privacy.base", "privacy.location", "privacy.sensors", "privacy.advertPosition", "privacy.multiAck")) {
        // all of them in one: [38][add contacts by hand][telemetry: sensors<<4 | location<<2 | battery][position in adverts][extra acks]
        const telemetry = (val("privacy.sensors") << 4) | (val("privacy.location") << 2) | val("privacy.base");
        await step(has("contacts.autoAdd") && !has("privacy.base", "privacy.location", "privacy.sensors", "privacy.advertPosition", "privacy.multiAck") ? "the contacts setting" : "the privacy settings",
          () => this.sendExpecting(Uint8Array.of(SET_OTHER_PARAMS, on("contacts.autoAdd") ? 0 : 1, telemetry, on("privacy.advertPosition") ? 1 : 0, on("privacy.multiAck") ? 1 : 0), R.Ok));
      }
      if (has("gps.on")) await step("the GPS setting", () => this.setCustomVar("gps", on("gps.on") ? "1" : "0"));
      if (has("gps.interval")) await step("the GPS interval", () => this.setCustomVar("gps_interval", String(Math.round(val("gps.interval")))));
      if (has("advanced.pathHash")) await step("the path hash size", () => this.sendExpecting(Uint8Array.of(SET_PATH_HASH_MODE, 0, val("advanced.pathHash") - 1), R.Ok));
      if (has("region.name")) {
        const name = String(p["region.name"]).trim().replace(/^#/, "");
        if (/[\s#]/.test(name)) throw new Error("Region: one name, without spaces (e.g. sea)");
        await step("the region", () => this.saveRegion(name));
      }
      if (has("region.labels")) {
        this.regionLabels = regionNames(String(p["region.labels"]));
        this.state.database?.setMeta("regionLabels", this.regionLabels.join(" "));
      }
      const chanKeys = Object.keys(p).filter((k) => k.startsWith("region.ch."));
      if (chanKeys.length) {
        const regions = { ...this.channelRegions() };
        for (const k of chanKeys) {
          const v = String(p[k]), key = this.chanKey(Number(k.slice(10)));
          if (v) regions[key] = v; else delete regions[key];
        }
        this.chanRegions = regions;
        this.state.database?.setMeta("channelRegions", JSON.stringify(regions));
      }
      if (pathKeys.length) {
        const paths = this.mediaPaths().channels;
        for (const k of pathKeys) {
          const v = String(p[k]).trim(), key = this.chanKey(Number(k.slice(13)));
          if (v) paths[key] = v; else delete paths[key];
        }
        this.state.database?.setMeta("channelMediaPaths", JSON.stringify(paths));
      }
    } finally {
      // What the radio took, even when one part was refused
      try {
        const self = this.self = await this.run("its own details", () => c.getSelfInfo());
        if (has("radio.repeat", "advanced.pathHash")) await this.run("device info", () => c.deviceQuery(Constants.SupportedCompanionProtocolVersion)).catch(() => {});
        if (has("gps.on", "gps.interval")) await this.loadExtras();
        if (has("region.name") && this.regionSaved) this.region = (await this.run("its region", () => this.savedRegion())) ?? this.region;
        if (s.myNode != null) s.emit({ type: "node", node: s.touch(s.myNode, { name: self.name || undefined, short: shortName(self.name), ...position(self.advLat, self.advLon) }) });
        s.emit({ type: "settings", settings: this.settings() });
      } catch { /* the radio went away: it is read again on reconnect */ }
    }
  }

  private setCustomVar(name: string, value: string) {
    return this.sendExpecting(Uint8Array.from([SET_CUSTOM_VAR, ...Buffer.from(`${name}:${value}`, "utf8"), 0]), Constants.ResponseCodes.Ok);
  }

  /** Do one of the settings' actions (see settings()): what happened, in words. */
  async radioAction(action: string, progress: (done: number, total: number) => void): Promise<string> {
    const s = this.state, c = this.conn, R = Constants.ResponseCodes;
    if (this.stopped) throw new Error("Radio is not connected right now");
    if (action === "syncClock") {
      const r = await this.run("its clock", () => c.getDeviceTime());
      const now = Math.floor(s.now() / 1000), off = (Number(r?.epochSecs) >>> 0) - now;
      await this.run("setting its clock", () => c.setDeviceTime(now));
      return Math.abs(off) <= 1 ? "Its clock was already right (within a second of this PC's)" : `Its clock was ${fmtSkew(off)}; set it to this PC's time`;
    }
    if (action === "reboot") {
      // it restarts without answering
      await this.run("restarting it", () => Promise.resolve(c.sendToRadioFrame(Uint8Array.from([REBOOT, ...Buffer.from("reboot")]))));
      return "Restarting: Watch reconnects to it by itself";
    }
    if (action === "forgetRoutes" || action === "removeContacts") {
      const remove = action === "removeContacts", nums = [...this.contacts].filter((n) => this.keys.has(n) && n !== s.myNode);
      let done = 0, failed = 0;
      progress(0, nums.length);
      for (const num of nums) {
        if (this.stopped) throw new Error("Radio disconnected before it finished");
        const key = this.keys.get(num)!;
        try {
          await this.run(remove ? "removing a contact" : "clearing its path", () => this.sendExpecting(Uint8Array.from([remove ? 15 : 13, ...key]), R.Ok));
          this.routes.delete(num);
          if (remove) { this.uncache([num]); const m = this.markContact(num, false); if (m) s.emit({ type: "node", node: m }); }
        } catch (e) { if ((e as any)?.code !== 2) failed++; }  // 2: not in its list any more
        progress(++done, nums.length);
      }
      const what = remove ? `Removed ${done - failed} contact${done - failed === 1 ? "" : "s"}` : `Forgot the routes to ${done - failed} contact${done - failed === 1 ? "" : "s"}`;
      return failed ? `${what}; the radio refused ${failed}` : what;
    }
    throw new Error(`Unknown action: ${action}`);
  }

  detach() {
    this.stopped = true;
    clearInterval(this.pollTimer); clearTimeout(this.contactsTimer);
    for (const p of this.pendingAcks.values()) {
      clearTimeout(p.timer);
      this.state.emit({ type: "textStatus", id: p.id, ok: false, error: "Radio disconnected before delivery was confirmed" });
    }
    this.pendingAcks.clear();
    for (const [id, error] of this.sending) this.state.emit({ type: "textStatus", id, ok: false, error });
    this.sending.clear();
    for (const [num, p] of this.pings) { clearTimeout(p.timer); this.failPing(num, "Radio disconnected before the reply arrived", true, p); }
    this.pings.clear();
    for (const w of this.awaiting.values()) { clearTimeout(w.timer); w.reject(new Error("Radio disconnected before the answer arrived")); }
    this.awaiting.clear(); this.logins.clear();
    for (const p of new Set(this.cliPending.values())) { clearTimeout(p.timer); p.reject(new Error("Radio disconnected before the answer arrived")); }
    this.cliPending.clear(); this.cliChains.clear();
    this.radioCmd?.reject(new Error("Radio disconnected before the answer arrived"));
  }
}
