// Photos and videos that phone apps send over MeshCore, as far as Watch can follow them by listening.
//
// The chat message only announces the clip: "VI1:{sid}:{mode}:{packets}:{aspect} IMAGE [caption]" for a photo,
// "VV1:…:{seconds} VIDEO" for a video (fields base36; sid is a 32-bit session id). The clip itself is fetched on
// request. When the sender can't be reached directly, the request and the answer are flooded on the channel the
// announcement was posted in, as channel data (GRP_DATA) of type 0x5643 ('VC'). Every radio with that channel hears
// those pieces, so Watch keeps them and puts the clip together, sending nothing itself.
//
//   piece      [0x56][sid:4 BE][index:1][data]           (0x57: one salt byte after the data;
//                                                          0x58: one countdown byte after the data)
//   request    [0x72][sid:4][flags][key6][count][indices] (a listener asking: ignored)
//
// Every piece but the last carries 156 bytes. Repair pieces (a mix of others) go out under another session id,
// so they never match an announced clip.
//
// The clip, put together: a photo is [1][AV1 OBUs], or [2][thumbnail length][thumbnail OBUs][photo OBUs]; a video
// starts [3 or 4][thumbnail length][thumbnail OBUs]… The page decodes the AV1 (WebCodecs).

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
}

export interface MediaPiece { sid: string; index: number; data: Uint8Array }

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
  const out: MediaAnnouncement = { kind: spec.kind, sid: sid.toString(16).padStart(8, "0"), pieces };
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
  return { sid, index: data[5]!, data: Uint8Array.from(data.subarray(6, end)) };
}

/** How much of a clip is here: the pieces held, and its leading pieces joined (all of it once `complete`). */
export function joinPieces(pieces: Map<number, Uint8Array>, total: number): { have: number; complete: boolean; prefix: Uint8Array } {
  const parts: Uint8Array[] = [];
  for (let i = 0; i < total && pieces.has(i); i++) parts.push(pieces.get(i)!);
  let have = 0;
  for (const i of pieces.keys()) if (i < total) have++;
  return { have, complete: parts.length === total, prefix: Buffer.concat(parts) };
}
