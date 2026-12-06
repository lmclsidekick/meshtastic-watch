// What every kind of radio (Meshtastic, later MeshCore) offers the app. MeshState keeps the protocol-neutral
// state (nodes, history, alerts, channels) and hands radio actions to the active driver.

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
};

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
  ping?(num: number): void;
  setFavorite?(num: number, fav: boolean): Promise<void>;
  refreshNodes?(clearStale: boolean): void;
  scanNodes?(): void;
  refreshNode?(num: number): void;
  /** Add a node to the radio's own contact list, or remove it from there (it stays in the app). */
  setInRadio?(num: number, on: boolean): Promise<void>;
  /** Log in to a repeater or room server (blank password: as a guest). Resolves with whether it made us an admin. */
  login?(num: number, password: string): Promise<{ admin: boolean }>;
  /** Ask a repeater or room server (logged in to) for its status. */
  status?(num: number): Promise<NodeStatus>;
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

/** A reply to a saved message: its mid, the radio's packet id for it (Meshtastic), who sent it, and whether this is a reaction. */
export type Reply = { mid: number; pktId?: number; name: string; reaction: boolean };

const graphemes = new Intl.Segmenter(undefined, { granularity: "grapheme" });
/** One emoji (with its skin tone or joined parts), nothing else: what a reaction is. */
export function isOneEmoji(text: string): boolean {
  const g = [...graphemes.segment(text.trim())];
  return g.length === 1 && /\p{Extended_Pictographic}|\p{Regional_Indicator}/u.test(g[0].segment);
}
