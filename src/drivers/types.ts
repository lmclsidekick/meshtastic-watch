// What every kind of radio (Meshtastic, later MeshCore) offers the app. MeshState keeps the protocol-neutral
// state (nodes, history, alerts, channels) and hands radio actions to the active driver.
import type { ReactionHashes } from "../reactions.js";

import type { MediaRoute } from "../media.js";

/** What this kind of radio can do; the page hides what it can't. */
export type Caps = {
  /** every packet the radio hears (the Traffic feed and map links) */
  traffic: boolean;
  /** neighbor reports from other nodes */
  neighbors: boolean;
  /** round-trip ping with the route there and back */
  ping: boolean;
  /** favorites kept on the radio */
  favorites: boolean;
  /** refresh one node (re-reading the node list works on every radio) */
  refresh: boolean;
  /** the Scan button: Meshtastic asks nearby nodes to announce themselves, MeshCore sends this radio's advert */
  scan: boolean;
  /** log in to repeaters and room servers, and ask them for their status (MeshCore) */
  login?: boolean;
  /** view and change the radio's own settings (name, radio, ...) */
  settings?: boolean;
  /** add, rename and remove the radio's channels (MeshCore) */
  channels?: boolean;
  /** run commands on the radio's own command line, as its phone apps' command screen does (MeshCore) */
  radioCommand?: boolean;
  /** send photos the way the phone apps do on MediaMesh, and answer requests for their pieces (MeshCore) */
  photos?: boolean;
  /**
   * The longest message the radio sends, in UTF-8 bytes. prefix: MeshCore counts "<radio name>: " before channel text,
   * and "@[<name>] " before a reply, inside the same limit.
   */
  text?: { maxBytes: number; prefix?: boolean };
};

/** "Too long: 12 bytes over MeshCore's 160-byte limit" (or undefined when it fits). */
export function tooLong(radio: string, bytes: number, max: number, note = "") {
  const over = bytes - max;
  return over > 0 ? `Too long: ${over} byte${over === 1 ? "" : "s"} over ${radio}'s ${max}-byte limit${note}` : undefined;
}

export interface RadioDriver {
  readonly kind: "meshtastic" | "meshcore";
  readonly caps: Caps;
  /** Extra fields for the page's snapshot. */
  snapshot?(): Record<string, unknown>;
  /** The radio went away: anything waiting on it fails now. */
  detach(): void;
  /** These nodes were removed from the list: forget anything pending for them. */
  forget?(nums: number[]): void;
  /** A node the list didn't have yet arrived. */
  nodeAdded?(): void;
  /** @param reply answering a saved message: the reply goes where it was (the state has already set `to` and `channel`) */
  sendText(text: string, to: number | undefined, channel: number, reply?: Reply): Promise<void>;
  /** A MeshCore Open picture (MCOimg app payload: 0x13 | body) sent as channel data on `channel` (src/mcoimg.ts). */
  sendPicture?(app: Uint8Array, channel: number): Promise<void>;
  /** Flood a request for some pieces of an announced photo or video on `channel` (src/media.ts mediaRequest). */
  sendMediaRequest?(channel: number, sid: string, missing: number[], salt: number): Promise<void>;
  /** Send one piece of a photo (channel data of the media type) on a channel, flooded or along a route; resolves once the radio took it. */
  sendMediaPiece?(channel: number, data: Uint8Array, route?: MediaRoute): Promise<void>;
  /** The path set for photo and voice pieces to a contact or on a channel; null: none set. */
  mediaPath?(target: { channel: number } | { to: number }): MediaRoute | null;
  /** Set the path photo pieces take to a contact; null: the way each request came. */
  setMediaRoute?(num: number, path: string | null): void;
  /** Send one piece of a photo along a route (raw data), as answers to a direct-message photo go; resolves once the radio took it. */
  sendMediaDirect?(route: MediaRoute, data: Uint8Array): Promise<void>;
  /** The radio's route to a contact, waiting up to `waitMs` for it to learn one; null when it has none. */
  mediaRouteTo?(num: number, waitMs: number): Promise<MediaRoute | null>;
  /** A contact's public key (hex), when the radio has told it. */
  contactKey?(num: number): string | undefined;
  ping?(num: number): void;
  setFavorite?(num: number, fav: boolean): Promise<void>;
  refreshNodes?(clearStale: boolean): void;
  scanNodes?(): void;
  refreshNode?(num: number): void;
  /** Add a node to the radio's own contact list, or remove it from there (it stays in the app). */
  setInRadio?(num: number, on: boolean): Promise<void>;
  /** Log in to a repeater or room server (blank password: as a guest). Resolves with whether it made us an admin. */
  login?(num: number, password: string): Promise<{ admin: boolean; via?: "flood" | "direct" }>;
  /** How logins, status requests and commands go to a repeater: its saved path ("direct"), "flood", or a "path" set here. */
  setRepeaterRoute?(num: number, mode: string, path?: string): unknown;
  /** Ask a repeater or room server (logged in to) for its status. */
  status?(num: number): Promise<NodeStatus>;
  /** Send a text command to a repeater or room server logged in to as admin; its reply. */
  repeaterCommand?(num: number, text: string): Promise<string>;
  /** Run a command on the radio's own command line; its reply. */
  radioCommand?(text: string): Promise<string>;
  /** Do one of settings().actions; progress(done, total) for the long ones. Resolves with what happened, in words. */
  radioAction?(action: string, progress: (done: number, total: number) => void): Promise<string>;
  /** The radio's own settings as form fields; null until the radio has sent them. */
  settings?(): RadioSettings | null;
  /** Change some of them: keys from settings(), checked with checkPatch. Resolves once the radio took them. */
  saveSettings?(patch: Record<string, unknown>): Promise<void>;
  /** The radio's channel slots: how many it has, and the ones in use with their keys (hex). */
  channelSlots?(): { slots: number; used: { index: number; name?: string; key: string }[] };
  /** Put a channel in a slot (null key: empty the slot). Resolves once the radio took it and it was read back. */
  writeChannel?(index: number, name: string, key: Uint8Array | null): Promise<void>;
}

/** One of the radio's settings, described for the page's form (so the page knows nothing about either radio kind). */
export type SettingField = {
  key: string; label: string;
  /** heading it is listed under, in order of first appearance */
  section: string;
  type: "text" | "number" | "select" | "bool";
  value: string | number | boolean | null;
  /** sets: picking this choice also fills in these fields (a preset fills in the radio's frequency, bandwidth...) */
  options?: { value: string | number; label: string; sets?: Record<string, string | number | boolean> }[];
  min?: number; max?: number; step?: number;
  /** longest text the radio takes, in UTF-8 bytes */
  maxBytes?: number;
  /** text that may be left blank (meaning none) */
  optional?: boolean;
  unit?: string; help?: string;
  /** changing it restarts the radio (or retunes it) */
  restart?: boolean;
};
/** A button in the settings (sync the clock, reboot...). confirm: asked first; danger: it can't be undone. */
export type SettingAction = { key: string; label: string; help?: string; confirm?: string; danger?: boolean };
export type RadioSettings = { fields: SettingField[]; actions?: SettingAction[] };

/**
 * Check a change against the fields it names: each key must be one of them, with a value of the right kind and within
 * its limits. Returns the patch with numbers as numbers. Throws a readable error ("Short name: at most 4 bytes").
 */
export function checkPatch(fields: SettingField[], patch: Record<string, unknown>): Record<string, string | number | boolean> {
  const out: Record<string, string | number | boolean> = {};
  const keys = Object.keys(patch);
  if (!keys.length) throw new Error("Nothing to change");
  for (const key of keys) {
    const f = fields.find((x) => x.key === key);
    if (!f) throw new Error(`Unknown setting: ${key}`);
    let v = patch[key];
    if (f.type === "bool") {
      if (typeof v !== "boolean") throw new Error(`${f.label}: on or off`);
    } else if (f.type === "text") {
      if (typeof v !== "string") throw new Error(`${f.label}: text expected`);
      v = v.trim();
      if (!v && !f.optional) throw new Error(`${f.label}: can't be empty`);
      if (f.maxBytes && Buffer.byteLength(v as string, "utf8") > f.maxBytes) throw new Error(`${f.label}: at most ${f.maxBytes} bytes`);
    } else {
      const n = typeof v === "string" && v.trim() !== "" ? Number(v) : v;
      if (f.type === "select") {
        const opt = f.options?.find((o) => o.value === v || o.value === n);
        if (!opt) throw new Error(`${f.label}: not one of the choices`);
        v = opt.value;
      } else {
        if (typeof n !== "number" || !Number.isFinite(n)) throw new Error(`${f.label}: a number expected`);
        if (f.min != null && n < f.min) throw new Error(`${f.label}: at least ${f.min}`);
        if (f.max != null && n > f.max) throw new Error(`${f.label}: at most ${f.max}`);
        if ((f.step ?? 1) === 1 && !Number.isInteger(n)) throw new Error(`${f.label}: a whole number expected`);
        v = n;
      }
    }
    out[key] = v as string | number | boolean;
  }
  return out;
}

/** A MeshCore repeater's or room server's status. */
export type NodeStatus = {
  /** battery (V); its estimated charge (%) */
  voltage: number; battery: number;
  /** seconds since it started; seconds it has spent sending (and receiving, newer firmware) */
  uptime: number; airTx: number; airRx?: number;
  /** noise floor (dBm), and the signal of the last packet it heard (dBm, dB) */
  noise: number; rssi: number; snr: number;
  /** packets heard and sent (flooded and along set routes), and how many waiting to go out */
  received: number; sent: number; receivedFlood: number; receivedDirect: number; sentFlood: number; sentDirect: number; queue: number;
};

export class NotConnectedError extends Error { constructor() { super("Radio is not connected right now"); } }
export class NotSupportedError extends Error { constructor(what: string) { super(`${what} isn't available on this kind of radio`); } }
/** Highest channel index (Meshtastic has 8 channels). */
export const MAX_CHANNEL = 7;

/**
 * A reply to a saved message: its mid, the radio's packet id for it (Meshtastic), who sent it, whether this is a
 * reaction, and the hashes the phone apps' reactions name that message by (MeshCore), when known.
 */
export type Reply = { mid: number; pktId?: number; name: string; reaction: boolean; react?: ReactionHashes };

const graphemes = new Intl.Segmenter(undefined, { granularity: "grapheme" });
/** One emoji (with its skin tone or joined parts), nothing else: what a reaction is. */
export function isOneEmoji(text: string): boolean {
  const g = [...graphemes.segment(text.trim())];
  return g.length === 1 && /\p{Extended_Pictographic}|\p{Regional_Indicator}/u.test(g[0].segment);
}
