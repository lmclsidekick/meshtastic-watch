// MeshCore channels: what a new channel's name and 16-byte key are, from what the user typed or pasted.
//   Public   the well-known key everyone starts with
//   Hashtag  "#name": the key is the first 16 bytes of SHA-256 of the name (with "#", A-Z lowercased), so anyone
//            who types the same name joins the same channel
//   Private  any name with a shared key: one pasted (32 hex digits), or a new random one to pass on
//   Link     meshcore://channel/add?name=...&secret=... (as the MeshCore apps share a channel)
import { createHash, randomBytes } from "node:crypto";

export const PUBLIC_KEY_HEX = "8b3387e9c5cdea6ac9e5edbaa115cd72";
/** The radio keeps a channel name in 32 bytes, ending in a zero. */
export const NAME_MAX_BYTES = 31;

export type ChannelKind = "public" | "hashtag" | "private";
export type ChannelRequest =
  | { kind: "public" }
  | { kind: "hashtag"; name: string }
  | { kind: "private"; name: string; key?: string }
  | { kind: "link"; link: string };

const bytes = (s: string) => Buffer.byteLength(s, "utf8");

/** "#seattle" from "Seattle", "#Seattle" or " #seattle ": throws when it can't be a hashtag channel's name. */
export function hashtagName(input: string): string {
  const word = String(input ?? "").trim().replace(/^#+/, "").replace(/[A-Z]/g, (c) => c.toLowerCase());
  if (!word) throw new Error("Type the channel's name, e.g. #seattle");
  if (!/^[\p{L}\p{N}_-]+$/u.test(word)) throw new Error("A hashtag channel's name has only letters, digits, - and _ (no spaces)");
  if (/^[\p{N}_-]/u.test(word)) throw new Error("A hashtag channel's name starts with a letter");
  const name = "#" + word;
  if (bytes(name) > NAME_MAX_BYTES) throw new Error(`That name is too long: ${NAME_MAX_BYTES} bytes at most, with the #`);
  return name;
}
export const hashtagKey = (name: string) => createHash("sha256").update(name, "utf8").digest().subarray(0, 16);

/** A private channel's name: anything, within the radio's limit. */
export function privateName(input: string): string {
  const name = String(input ?? "").trim();
  if (!name) throw new Error("Give the channel a name");
  if (bytes(name) > NAME_MAX_BYTES) throw new Error(`That name is too long: ${NAME_MAX_BYTES} bytes at most`);
  return name;
}

/** A 16-byte key from 32 hex digits; spaces, dashes and the like are ignored, as when pasted. */
export function parseKey(input: string): Buffer {
  const hex = String(input ?? "").replace(/[^0-9a-f]/gi, "");
  if (hex.length !== 32) throw new Error(`A channel key is 32 hex digits (0-9, a-f); that has ${hex.length}`);
  const key = Buffer.from(hex, "hex");
  if (key.every((b) => b === 0)) throw new Error("A key of all zeros means an empty slot: use another");
  return key;
}

/** A link that adds the channel in the MeshCore apps (and here). */
export const channelLink = (name: string, key: Uint8Array) =>
  `meshcore://channel/add?name=${encodeURIComponent(name)}&secret=${Buffer.from(key).toString("hex")}`;

/** The name and key in a channel link; null when it isn't one. */
export function parseChannelLink(input: string): { name: string; key: Buffer } | null {
  const m = /^meshcore:\/\/channel\/add\?(.*)$/i.exec(String(input ?? "").trim());
  if (!m) return null;
  const q = new URLSearchParams(m[1]);
  const name = q.get("name"), secret = q.get("secret");
  if (!name || !secret) return null;
  return { name, key: parseKey(secret) };
}

/** What kind of channel a slot holds, from its name and key. */
export function channelKind(name: string | undefined, key: Uint8Array): ChannelKind {
  const k = Buffer.from(key);
  if (k.toString("hex") === PUBLIC_KEY_HEX) return "public";
  if (name?.startsWith("#") && (hashtagKey(name).equals(k) || hashtagKey(name.replace(/[A-Z]/g, (c) => c.toLowerCase())).equals(k))) return "hashtag";
  return "private";
}

/** The name and key to put on the radio for a request from the page. Throws with a message for the user. */
export function resolveChannel(req: ChannelRequest, random: () => Buffer = () => randomBytes(16)): { name: string; key: Buffer; kind: ChannelKind } {
  switch (req?.kind) {
    case "public": return { name: "Public", key: Buffer.from(PUBLIC_KEY_HEX, "hex"), kind: "public" };
    case "hashtag": { const name = hashtagName(req.name); return { name, key: hashtagKey(name), kind: "hashtag" }; }
    case "private": {
      const name = privateName(req.name);
      if (name.startsWith("#")) throw new Error("A name starting with # is a hashtag channel: choose Hashtag, or leave out the #");
      return { name, key: req.key?.trim() ? parseKey(req.key) : random(), kind: "private" };
    }
    case "link": {
      const l = parseChannelLink(req.link);
      if (!l) throw new Error("That isn't a channel link (meshcore://channel/add?name=...&secret=...)");
      const name = l.name.startsWith("#") ? l.name : privateName(l.name);
      if (bytes(name) > NAME_MAX_BYTES) throw new Error(`The channel's name is too long: ${NAME_MAX_BYTES} bytes at most`);
      return { name, key: l.key, kind: channelKind(name, l.key) };
    }
  }
  throw new Error("Choose what kind of channel to add");
}
