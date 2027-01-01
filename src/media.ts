// Photos, videos and voice clips that phone apps send over MeshCore: the pieces Watch hears, and asking for the ones
// it lacks.
//
// The chat message only announces the clip: "VI1:{sid}:{mode}:{packets}:{aspect} IMAGE [caption]" for a photo,
// "VV1:…:{seconds} VIDEO" for a video, "VE3:{sid}:{mode}:{packets}:{seconds} [caption]" for a Codec2 voice clip
// (fields base36; sid is a 32-bit session id). The clip itself is fetched on
// request. When the sender can't be reached directly, the request and the answer are flooded on the channel the
// announcement was posted in, as channel data (GRP_DATA) of type 0x5643 ('VC'). Every radio with that channel hears
// those pieces, so Watch keeps them and puts the clip together. Asked to (src/media-fetch.ts), it also floods a
// request of its own on that channel for the pieces it still lacks.
//
//   piece      [0x56][sid:4 BE][index:1][data]           (0x57: one salt byte after the data;
//                                                          0x58: a countdown byte after the data: resend << 6 | left)
//   request    [0x72][sid:4][flags][key6][count][indices] ([path length][path] after them with flag 0x04: the route
//                                                          the asker took to reach the sender, as MeshCore writes it;
//                                                          Watch answers those for the photos it sent, src/media-send.ts)
//   text ask   "VR3:{sid}:{a | m<ranges>}:{key6 hex}"     (a direct message, when the asker has no route to the sender:
//                                                          a, all of it; m1-3.7, pieces 1, 2, 3 and 7; never shown)
//
// A photo sent in a direct message is only announced there: the other side asks for it, as raw data along its route
// to the sender, or with a VR3 text, and the sender answers along its route back.
//
// Every piece but the last carries 156 bytes. Repair pieces (a mix of others) go out under another session id,
// so they never match an announced clip.
//
// The clip, put together: a photo is [1][AV1 OBUs], or [2][thumbnail length][thumbnail OBUs][photo OBUs]; a video
// starts [3 or 4][thumbnail length][thumbnail OBUs]… The page decodes the AV1 (WebCodecs). A voice clip's pieces each
// carry whole Codec2 frames (as many as fit in 156 bytes), decoded by the page (public/codec2-voice.js); VM1 clips
// (the Mimi codec) can't be played here, so Watch leaves them alone.

/** GRP_DATA data type of channel media transfers ('VC'). */
export const MEDIA_DATA_TYPE = 0x5643;
/** The most pieces one clip has. */
export const MEDIA_MAX_PIECES = 255;

export type MediaKind = "photo" | "video" | "voice";

export interface MediaAnnouncement {
  kind: MediaKind;
  /** Session id: 8 lowercase hex digits. */
  sid: string;
  /** How many pieces the clip has. */
  pieces: number;
  /** A photo's width / height; a video's or voice clip's length in seconds. */
  aspect?: number;
  seconds?: number;
  /** The codec's mode id: 40 a photo, 41 a video, 0-6 a Codec2 voice clip, 32 a Mimi one. */
  mode: number;
}

/** A clip Watch can do something with: not a Mimi voice clip (VM1), which it can't play. */
export const usableClip = (c: MediaAnnouncement | null | undefined): c is MediaAnnouncement => !!c && !(c.kind === "voice" && c.mode === MEDIA_MIMI_MODE);
/** The Mimi codec's mode id (VM1 clips). */
export const MEDIA_MIMI_MODE = 32;

/**
 * One piece of a clip. `left`: on a marked piece (0x58), how many more pieces of the answer it belongs to are
 * still to come (63: that many or more).
 */
export interface MediaPiece { sid: string; index: number; data: Uint8Array; left?: number }

/** Request flags Watch sets: only the pieces listed (0x01), salted pieces read (0x02), marked pieces read (0x08). */
export const MEDIA_REQUEST_FLAGS = 0x01 | 0x02 | 0x08;
/** The most pieces one request lists, leaving room for the salt's repeats in one channel data packet. */
export const MEDIA_REQUEST_MAX = 124;

/**
 * A request for the pieces of a clip `missing` (indexes), as channel data: [0x72][sid][flags][key6][count][indices].
 * Repeaters drop a packet they've already passed on, so each request repeats one of the indexes (salt & 15) + 1
 * times, the salt counting up from one request to the next, as the phone apps do: no two are alike.
 */
export function mediaRequest(sid: string, key6: Uint8Array, missing: number[], salt: number): Uint8Array {
  if (!/^[0-9a-f]{8}$/.test(sid)) throw new Error("sid must be 8 hex digits");
  if (key6.length < 6) throw new Error("The radio's key isn't known");
  const want = [...new Set(missing.filter((i) => Number.isInteger(i) && i >= 0 && i < MEDIA_MAX_PIECES))].sort((a, b) => a - b)
    .slice(0, MEDIA_REQUEST_MAX);
  const listed = [...want];
  if (want.length) for (let i = 0; i <= (salt & 15); i++) listed.push(want[((salt & 0xff) >> 4) % want.length]!);
  return Uint8Array.from([0x72, ...Buffer.from(sid, "hex"), MEDIA_REQUEST_FLAGS, ...key6.subarray(0, 6), listed.length, ...listed]);
}

/** Data bytes in every piece but a clip's last. */
export const MEDIA_PIECE_BYTES = 156;
/** The most a photo carries: the phone apps' largest (Super Sharp), 247 pieces. */
export const MEDIA_PHOTO_MAX_BYTES = 38_500;
/** The mode id of an AV1 photo, in its announcement. */
export const MEDIA_PHOTO_MODE = 40;

/** A clip cut into its pieces' data: 156 bytes each, the last what's left. */
export function splitPieces(payload: Uint8Array): Uint8Array[] {
  const out: Uint8Array[] = [];
  for (let i = 0; i < payload.length; i += MEDIA_PIECE_BYTES) out.push(payload.subarray(i, i + MEDIA_PIECE_BYTES));
  return out;
}

/**
 * One piece as channel data: plain [0x56][sid][index][data]; salted (`salt`, 0..255) [0x57]…[salt], so a resend
 * is never a copy repeaters drop; or marked (`mark`: resend << 6 | min(left, 63)) [0x58]…[mark], saying how many
 * more of the answer are coming.
 */
export function pieceData(sid: string, index: number, data: Uint8Array, extra?: { salt: number } | { mark: number }): Uint8Array {
  const head = [extra === undefined ? 0x56 : "mark" in extra ? 0x58 : 0x57, ...Buffer.from(sid, "hex"), index];
  const tail = extra === undefined ? [] : ["mark" in extra ? extra.mark & 0xff : extra.salt & 0xff];
  return Uint8Array.from([...head, ...data, ...tail]);
}

/**
 * The chat message that announces a photo: "VI1:{sid}:{mode}:{pieces}:{aspect} IMAGE caption" (fields base36,
 * aspect = width * 100 / height), as the phone apps send it.
 */
export function photoAnnouncement(sid: string, pieces: number, aspect: number, caption = ""): string {
  const a = Math.min(600, Math.max(1, Math.round((Number.isFinite(aspect) && aspect > 0 ? aspect : 1) * 100)));
  const env = ["VI1", parseInt(sid, 16), MEDIA_PHOTO_MODE, pieces, a].map((v, i) => (i ? (v as number).toString(36) : v)).join(":");
  return [env, "IMAGE", caption.trim()].filter(Boolean).join(" ");
}

/** The Codec2 mode Watch sends voice clips in: 1200 (VE3 mode 1), the phone apps' default. */
export const MEDIA_VOICE_MODE = 1;
/** The longest voice clip, as the phone apps allow; and the most bytes one carries (20 s of 1200). */
export const MEDIA_VOICE_MAX_SECONDS = 20;
export const MEDIA_VOICE_MAX_BYTES = 3_000;

/**
 * The chat message that announces a voice clip: "VE3:{sid}:{mode}:{pieces}:{seconds} caption" (fields base36), as
 * the phone apps send it. Codec2 clips have no label word, only the caption.
 */
export function voiceAnnouncement(sid: string, pieces: number, seconds: number, caption = "", mode = MEDIA_VOICE_MODE): string {
  const env = ["VE3", parseInt(sid, 16), mode, pieces, Math.min(MEDIA_VOICE_MAX_SECONDS, Math.max(1, Math.round(seconds)))]
    .map((v, i) => (i ? (v as number).toString(36) : v)).join(":");
  return [env, caption.trim()].filter(Boolean).join(" ");
}

/**
 * A request someone sent for a clip's pieces. `indices` empty: all of them. `path`: the route it took to reach the
 * sender, with MeshCore's length byte (`pathLen`: hops, and the hash size - 1 in the top two bits).
 */
export interface MediaRequest { sid: string; flags: number; key6: string; indices: number[]; path?: Uint8Array; pathLen?: number }

/** A route as MeshCore writes it: the length byte (hops, hash size - 1 << 6) and each hop's hash, first hop first. */
export interface MediaRoute { len: number; bytes: Uint8Array }
/** The same route the other way: its hops in reverse order, each hash kept whole. */
export function reverseRoute(r: MediaRoute): MediaRoute {
  const size = (r.len >> 6) + 1, hops = r.len & 63, out = new Uint8Array(r.bytes.length);
  for (let h = 0; h < hops; h++) out.set(r.bytes.subarray(h * size, (h + 1) * size), (hops - 1 - h) * size);
  return { len: r.len, bytes: out };
}

/** A request (channel data, or raw data sent straight to this radio): [0x72][sid][flags][key6][count][indices]; null otherwise. */
export function mediaRequestOf(data: Uint8Array): MediaRequest | null {
  if (data[0] !== 0x72 || data.length < 13) return null;
  const count = data[12]!;
  if (data.length < 13 + count) return null;
  const req: MediaRequest = { sid: Buffer.from(data.subarray(1, 5)).toString("hex"), flags: data[5]!,
    key6: Buffer.from(data.subarray(6, 12)).toString("hex"), indices: [...new Set(data.subarray(13, 13 + count))].sort((a, b) => a - b) };
  if (req.flags & 0x04 && data.length > 13 + count) {
    const len = data[13 + count]!, size = (len >> 6) + 1, n = (len & 63) * size, path = data.subarray(14 + count, 14 + count + n);
    if (size <= 3 && path.length === n) { req.path = Uint8Array.from(path); req.pathLen = len; }
  }
  return req;
}

/** A VR3 text request (a direct message: "VR3:{sid}:{a|m<ranges>}:{key6}"); null when it isn't a valid one. */
export function textRequestOf(text: string): MediaRequest | null {
  const m = /^VR3:([0-9a-z]{1,7}):(a|m[0-9a-z.\-]+):([0-9a-f]{12})$/i.exec(text.trim());
  if (!m) return null;
  const sid = parseInt(m[1]!.toLowerCase(), 36);
  if (!(sid <= 0xffffffff)) return null;
  const indices = new Set<number>();
  if (m[2] !== "a") {
    for (const tok of m[2]!.slice(1).toLowerCase().split(".")) {
      if (!tok) continue;
      const ends = tok.split("-").map(b36);
      if (ends.length > 2 || ends.some((n) => !Number.isFinite(n))) return null;
      for (let i = ends[0]!; i <= (ends[1] ?? ends[0]!) && i < MEDIA_MAX_PIECES; i++) indices.add(i);
    }
    if (!indices.size) return null;
  }
  return { sid: sid.toString(16).padStart(8, "0"), flags: indices.size ? 0x01 : 0, key6: m[3]!.toLowerCase(), indices: [...indices].sort((a, b) => a - b) };
}

const MODES: Record<string, { kind: MediaKind; modes?: number[] }> = {
  VI1: { kind: "photo", modes: [40] },
  VV1: { kind: "video", modes: [41] },
  VE3: { kind: "voice" },
  VM1: { kind: "voice", modes: [32] },
};
const b36 = (s: string) => (/^[0-9a-z]{1,7}$/.test(s) ? parseInt(s, 36) : NaN);

/** The clip a chat message announces; null when it isn't an announcement. */
export function mediaAnnouncement(text: string): MediaAnnouncement | null {
  const m = /^(VE3|VM1|VI1|VV1):([0-9a-z]+):([0-9a-z]+):([0-9a-z]+):([0-9a-z]+)(?:\s|$)/.exec(text.trim());
  if (!m) return null;
  const spec = MODES[m[1]!]!;
  const sid = b36(m[2]!), mode = b36(m[3]!), pieces = b36(m[4]!), last = b36(m[5]!);
  if (![sid, mode, pieces, last].every(Number.isFinite) || sid > 0xffffffff) return null;
  if (spec.modes ? !spec.modes.includes(mode) : mode > 6) return null;
  if (pieces < 1 || pieces > MEDIA_MAX_PIECES || last > 600) return null;
  const out: MediaAnnouncement = { kind: spec.kind, sid: sid.toString(16).padStart(8, "0"), pieces, mode };
  if (spec.kind === "photo") { if (last > 0) out.aspect = last / 100; } else out.seconds = last;
  return out;
}

/** One piece of a clip (channel data of type MEDIA_DATA_TYPE); null for a request or anything else. */
export function mediaPiece(data: Uint8Array): MediaPiece | null {
  const magic = data[0];
  if (magic !== 0x56 && magic !== 0x57 && magic !== 0x58) return null;
  const end = magic === 0x56 ? data.length : data.length - 1;
  if (end <= 6) return null;
  const sid = Buffer.from(data.subarray(1, 5)).toString("hex");
  const piece: MediaPiece = { sid, index: data[5]!, data: Uint8Array.from(data.subarray(6, end)) };
  if (magic === 0x58) piece.left = data[data.length - 1]! & 63;
  return piece;
}

/** How much of a clip is here: the pieces held, and its leading pieces joined (all of it once `complete`). */
export function joinPieces(pieces: Map<number, Uint8Array>, total: number): { have: number; complete: boolean; prefix: Uint8Array } {
  const parts: Uint8Array[] = [];
  for (let i = 0; i < total && pieces.has(i); i++) parts.push(pieces.get(i)!);
  let have = 0;
  for (const i of pieces.keys()) if (i < total) have++;
  return { have, complete: parts.length === total, prefix: Buffer.concat(parts) };
}
