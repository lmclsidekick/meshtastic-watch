// Asking for the pieces of an announced photo or video that Watch hasn't heard (MeshCore channels).
//
// Started from the page ("Get photo"). Watch floods a request on the channel the clip was announced in, listing the
// pieces it lacks (src/media.ts); whoever holds the clip answers with them on that channel, where they're kept like
// any piece heard. It asks again for what is still missing while asking keeps bringing pieces, and gives up when an
// ask brings none.

import { MEDIA_REQUEST_MAX } from "./media.js";

/** One fetch's progress, as sent to the page. */
export interface MediaFetchStatus {
  type: "mediaFetch";
  sid: string;
  state: "asking" | "done" | "failed";
  /** Requests sent so far. */
  asks: number;
  /** Pieces held, of `pieces`. */
  have: number;
  pieces: number;
  /** Pieces the latest request asked for. */
  asked: number;
  error?: string;
}

export interface MediaFetchDeps {
  /** The clip announced with this session id: how many pieces, and the channel it was announced on; an error text otherwise. */
  clip(sid: string): { pieces: number; channel: number } | string;
  /** The pieces of it held now. */
  held(sid: string): Set<number>;
  /** Flood a request for these pieces on the channel. */
  send(channel: number, sid: string, missing: number[], salt: number): Promise<void>;
  emit(status: MediaFetchStatus): void;
  setTimer?(fn: () => void, ms: number): unknown;
  clearTimer?(t: unknown): void;
  random?(): number;
}

/** Requests sent for one clip at most. */
export const MEDIA_MAX_ASKS = 6;
/** How long to wait for an answer: a base, plus some per piece asked for, at most a cap (ms). */
export const MEDIA_WAIT = { baseMs: 10_000, perPieceMs: 1_500, maxMs: 90_000 };

interface Fetch {
  sid: string; channel: number; pieces: number; asks: number; asked: number; salt: number;
  /** Pieces held when the latest request went out. */
  before: number;
  timer?: unknown;
}

export class MediaFetcher {
  private fetches = new Map<string, Fetch>();
  private setTimer: (fn: () => void, ms: number) => unknown;
  private clearTimer: (t: unknown) => void;

  constructor(private deps: MediaFetchDeps) {
    this.setTimer = deps.setTimer ?? ((fn, ms) => { const t = setTimeout(fn, ms); t.unref?.(); return t; });
    this.clearTimer = deps.clearTimer ?? ((t) => clearTimeout(t as NodeJS.Timeout));
  }

  /** Fetches running now, for a page that has just loaded. */
  list(): MediaFetchStatus[] { return [...this.fetches.values()].map((f) => this.status(f, "asking")); }

  /** Start asking for a clip's missing pieces. Throws when it can't be asked for; does nothing while already asking. */
  async fetch(sid: string): Promise<void> {
    if (this.fetches.has(sid)) return;
    const clip = this.deps.clip(sid);
    if (typeof clip === "string") throw new Error(clip);
    if (this.deps.held(sid).size >= clip.pieces) throw new Error("All of it is here already");
    const f: Fetch = { sid, channel: clip.channel, pieces: clip.pieces, asks: 0, asked: 0, before: 0,
      salt: Math.floor((this.deps.random ?? Math.random)() * 256) };
    this.fetches.set(sid, f);
    try { await this.ask(f); } catch (e) { this.end(f, "failed", (e as Error).message); throw e; }
  }

  /** A piece of a clip was kept: a fetch for it waits on (or is over when the answer said it was the last). */
  piece(sid: string, left?: number) {
    const f = this.fetches.get(sid);
    if (!f) return;
    const have = this.deps.held(sid).size;
    if (have >= f.pieces) return this.end(f, "done");
    this.deps.emit(this.status(f, "asking", have));
    this.wait(f, left === 0 ? 0 : undefined);
  }

  /** The radio went away: every fetch fails. */
  stopAll(why: string) { for (const f of [...this.fetches.values()]) this.end(f, "failed", why); }

  private async ask(f: Fetch) {
    const held = this.deps.held(f.sid), missing: number[] = [];
    for (let i = 0; i < f.pieces; i++) if (!held.has(i)) missing.push(i);
    missing.splice(MEDIA_REQUEST_MAX);             // one request lists so many; the next ask gets the rest
    f.asks++; f.asked = missing.length; f.before = held.size;
    const salt = f.salt; f.salt = (f.salt + 1) & 0xff;
    this.deps.emit(this.status(f, "asking", held.size));
    await this.deps.send(f.channel, f.sid, missing, salt);
    if (this.fetches.get(f.sid) === f) this.wait(f);
  }

  /** (Re)start the wait for the answer; `ms` 0: the answer is over now. */
  private wait(f: Fetch, ms?: number) {
    if (f.timer !== undefined) this.clearTimer(f.timer);
    const asked = Math.min(f.asked, f.pieces);
    const t = ms ?? Math.min(MEDIA_WAIT.maxMs, MEDIA_WAIT.baseMs + MEDIA_WAIT.perPieceMs * asked);
    f.timer = this.setTimer(() => { f.timer = undefined; void this.waited(f); }, t);
  }

  private async waited(f: Fetch) {
    if (this.fetches.get(f.sid) !== f) return;
    const have = this.deps.held(f.sid).size;
    if (have >= f.pieces) return this.end(f, "done");
    if (have <= f.before) return this.end(f, "failed", have ? `No one answered: ${have} of ${f.pieces} pieces here` : "No one answered");
    if (f.asks >= MEDIA_MAX_ASKS) return this.end(f, "failed", `Stopped after ${f.asks} asks: ${have} of ${f.pieces} pieces here`);
    try { await this.ask(f); } catch (e) { this.end(f, "failed", (e as Error).message); }
  }

  private end(f: Fetch, state: "done" | "failed", error?: string) {
    if (this.fetches.get(f.sid) !== f) return;
    if (f.timer !== undefined) this.clearTimer(f.timer);
    this.fetches.delete(f.sid);
    this.deps.emit({ ...this.status(f, state), ...(error ? { error } : {}) });
  }

  private status(f: Fetch, state: MediaFetchStatus["state"], have = this.deps.held(f.sid).size): MediaFetchStatus {
    return { type: "mediaFetch", sid: f.sid, state, asks: f.asks, have, pieces: f.pieces, asked: f.asked };
  }
}
