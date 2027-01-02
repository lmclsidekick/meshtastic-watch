// Reactions as the phone apps send them on MeshCore, where a message has no id on air: a reaction names the message
// by a hash of what its sender and every receiver know, the sender's timestamp and the text as it went out.
// Two forms (from the MIT-licensed phone app source, lib/helpers/reaction_helper.dart):
// - short: "r:HASH:INDEX": HASH 4 hex digits, the low 16 bits of a one-at-a-time string hash over the timestamp
//   (seconds), the sender's name (channels; left out in a direct message) and the text's first 5 UTF-16 units;
//   INDEX 2 hex digits, the emoji's place in REACTION_EMOJIS.
// - long: "[@[Name]]EMOJI\nHASH": HASH 8 Crockford base32 characters, the first 5 bytes of SHA-256 over the text
//   (UTF-8) and the timestamp (4 bytes, little-endian); Name (channels) is whose message it is. Any emoji.
import { createHash } from "node:crypto";
import { isOneEmoji } from "./drivers/types.js";

/** The emoji a short reaction can carry, by index; the order is fixed (duplicates included) so indexes match. */
export const REACTION_EMOJIS: readonly string[] = [
  // quickEmojis
  "👍", "❤️", "😂", "🎉", "👏", "🔥",
  // smileys
  "😀", "😃", "😄", "😁", "😅", "😂", "🤣", "😊", "😇", "🙂", "🙃", "😉", "😌", "😍", "🥰", "😘", "😗", "😙", "😚", "😋", "😛", "😝", "😜", "🤪", "🤨", "🧐", "🤓", "😎", "🥸", "🤩", "🥳", "😏", "😒", "😞", "😔", "😟", "😕", "🙁", "😣", "😖", "😫", "😩", "🥺", "😢", "😭", "😤", "😠", "😡", "🤬", "🤯", "😳", "🥵", "🥶", "😱", "😨", "😰", "😥", "😓", "🤗", "🤔", "🤭", "🤫", "🤥", "😶",
  // gestures
  "👍", "👎", "👊", "✊", "🤛", "🤜", "🤞", "✌️", "🤟", "🤘", "👌", "🤌", "🤏", "👈", "👉", "👆", "👇", "☝️", "👋", "🤚", "🖐️", "✋", "🖖", "👏", "🙌", "👐", "🤲", "🤝", "🙏", "✍️", "💅", "🤳", "💪",
  // hearts
  "❤️", "🧡", "💛", "💚", "💙", "💜", "🖤", "🤍", "🤎", "💔", "❤️‍🔥", "❤️‍🩹", "💕", "💞", "💓", "💗", "💖", "💘", "💝", "💟", "💌", "💢", "💥", "💫", "💦", "💨", "🕳️", "💬", "👁️‍🗨️", "🗨️", "🗯️", "💭",
  // objects
  "🎉", "🎊", "🎈", "🎁", "🎀", "🪅", "🪆", "🏆", "🥇", "🥈", "🥉", "⚽", "⚾", "🥎", "🏀", "🏐", "🏈", "🏉", "🎾", "🥏", "🎳", "🏏", "🏑", "🏒", "🥍", "🏓", "🏸", "🥊", "🥋", "🥅", "⛳", "🔥", "⭐", "🌟", "✨", "⚡", "💡", "🔦", "🏮", "🪔", "📱", "💻", "⌚", "📷", "📺", "📻", "🎵", "🎶", "🚀",
];

/** The Dart VM's String.hashCode as the phone app reimplements it: one-at-a-time over UTF-16 units, 30 bits, never 0. */
function stringHash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) {
    h = (h + s.charCodeAt(i)) >>> 0;
    h = (h + (h << 10)) >>> 0;
    h = (h ^ (h >>> 6)) >>> 0;
  }
  h = (h + (h << 3)) >>> 0;
  h = (h ^ (h >>> 11)) >>> 0;
  h = (h + (h << 15)) >>> 0;
  h &= 0x3fffffff;
  return h || 1;
}

/** A message's short reaction hash: `name` is its sender's on a channel, undefined in a direct message. */
export function shortHash(ts: number, name: string | undefined, text: string): string {
  return (stringHash(`${ts >>> 0}${name ?? ""}${text.slice(0, 5)}`) & 0xffff).toString(16).padStart(4, "0");
}

const CROCKFORD = "0123456789abcdefghjkmnpqrstvwxyz";
/** A message's long reaction hash. */
export function longHash(ts: number, text: string): string {
  const t = Buffer.alloc(4);
  t.writeUInt32LE(ts >>> 0);
  const d = createHash("sha256").update(Buffer.concat([Buffer.from(text, "utf8"), t])).digest();
  let n = 0n;
  for (const b of d.subarray(0, 5)) n = (n << 8n) | BigInt(b);
  let s = "";
  for (let i = 7; i >= 0; i--) s += CROCKFORD[Number((n >> BigInt(i * 5)) & 31n)];
  return s;
}

/** Both reaction hashes of a message, as saved with it. */
export interface ReactionHashes { short: string; long: string }
export function reactionHashes(ts: number, name: string | undefined, text: string): ReactionHashes {
  return { short: shortHash(ts, name, text), long: longHash(ts, text) };
}

/** A received reaction: the emoji and the hash naming the message it reacts to. */
export interface ReactionText { emoji: string; kind: "short" | "long"; hash: string }

/** The text of a reaction in either form, or null when it is an ordinary message. */
export function parseReaction(text: string): ReactionText | null {
  const s = /^r:([0-9a-f]{4}):([0-9a-f]{2})$/.exec(text);
  if (s) {
    const emoji = REACTION_EMOJIS[parseInt(s[2], 16)];
    return emoji ? { emoji, kind: "short", hash: s[1] } : null;
  }
  // The name may come before the emoji or (older senders) after it
  const l = /^(?:@\[[^\]\n]*\])?([^\n]+?)(?:@\[[^\]\n]*\])?\n([a-tv-z0-9]{8})$/i.exec(text);
  if (!l) return null;
  const emoji = l[1].trim();
  return isOneEmoji(emoji) ? { emoji, kind: "long", hash: l[2].toLowerCase() } : null;
}

/** A reaction to send, in the long form both phone apps read: `name` is the message's sender (channels only). */
export function reactionText(emoji: string, hash: string, name?: string): string {
  return `${name != null ? `@[${name}]` : ""}${emoji}\n${hash}`;
}
