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
  sendText(text: string, to: number | undefined, channel: number): Promise<void>;
  ping?(num: number): void;
  setFavorite?(num: number, fav: boolean): Promise<void>;
  refreshNodes?(clearStale: boolean): void;
  scanNodes?(): void;
  refreshNode?(num: number): void;
  /** Add a node to the radio's own contact list, or remove it from there (it stays in the app). */
  setInRadio?(num: number, on: boolean): Promise<void>;
}

export class NotConnectedError extends Error { constructor() { super("Radio is not connected right now"); } }
export class NotSupportedError extends Error { constructor(what: string) { super(`${what} isn't available on this kind of radio`); } }
/** Highest channel index (Meshtastic has 8 channels). */
export const MAX_CHANNEL = 7;
