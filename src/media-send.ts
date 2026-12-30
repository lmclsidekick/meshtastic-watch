// Sending a photo the way the phone apps do on MeshCore channels (MediaMesh).
//
// The page encodes the photo (AV1, public/av1-photo.js); Watch announces it in a chat message on the channel
// (src/media.ts: photoAnnouncement), keeps its pieces with its own messages, and about a second later pushes every
// piece to the channel as salted channel data, so the radios in range get it without asking. Listeners who miss
// some ask for them (a request, src/media.ts); Watch answers those for the photos it sent, on the same channel:
// marked pieces (counting down the answer) where the request says it reads them.
//
// The pieces go out one at a time, spaced as the phone apps space a flood: the packet's own airtime, a repeater's
// longest wait and its relay, and a little (at least 400 ms).

import { MEDIA_PHOTO_MAX_BYTES, pieceData, splitPieces, type MediaRequest } from "./media.js";

/** What is being sent, for its messages and size limit: a photo (the default) or a voice clip. */
export interface MediaSendKind { what: string; maxBytes: number }
const PHOTO: MediaSendKind = { what: "photo", maxBytes: MEDIA_PHOTO_MAX_BYTES };

/** A send's or answer's progress, as sent to the page. */
export interface MediaSendStatus {
  type: "mediaSend";
  sid: string;
  state: "announcing" | "pushing" | "sent" | "answering" | "failed";
  /** Pieces sent of this push or answer, of `pieces`. */
  sent: number;
  pieces: number;
  error?: string;
}

export interface MediaSendDeps {
  /** Why photos and voice clips can't go out now (the radio would send them on the main mesh...), or a piece's airtime (ms). */
  route(): Promise<{ airMs: number } | string>;
  /** The channel's name; undefined when the radio has no such channel. */
  channelName(channel: number): string | undefined;
  /** Send the announcement as this radio's chat message on the channel. */
  announce(channel: number, text: string): Promise<void>;
  /** Keep the photo's pieces with this radio's history (and show it). */
  keep(sid: string, pieces: Uint8Array[]): void;
  /** A photo or voice clip this radio sent, as kept: its channel and every piece; null when it isn't one (or isn't all here). */
  own(sid: string): { channel: number; pieces: Uint8Array[] } | null;
  /** Send one piece on the channel (channel data); resolves once the radio took it. */
  sendPiece(channel: number, data: Uint8Array): Promise<void>;
  emit(status: MediaSendStatus): void;
  setTimer?(fn: () => void, ms: number): unknown;
  clearTimer?(t: unknown): void;
  random?(): number;
  now?(): number;
}

/** How long after the announcement the push starts: long enough for it to have been heard (the apps': 0.7-1.5 s). */
export const MEDIA_PUSH_LEAD_MS = 1_000;
/** The most answers for one photo in MEDIA_ANSWER_WINDOW_MS, so one far listener can't keep the channel busy. */
export const MEDIA_ANSWERS_MAX = 3;
export const MEDIA_ANSWER_WINDOW_MS = 10 * 60_000;
/** After a push, a request for everything that comes this soon crossed it on the air: the push is bringing it. */
export const MEDIA_PUSH_COVER_MS = 3_000;

/** The gap between flooded pieces (the phone apps' base flood gap). */
export const floodGapMs = (airMs: number) => Math.max(400, Math.round(airMs * 4 + 150));
/** A repeater's relay of a flood: its random wait (up to 2.5 airtimes, at maybe a slower coding rate) and the airtime. */
export const relayMs = (airMs: number) => Math.round(airMs + 2.5 * airMs * 1.15);

/**
 * LoRa time on air (ms) of a packet of `bytes`: explicit header, CRC on, low-data-rate optimisation at SF11+ on
 * 125 kHz or less. `cr` 5-8 (4/5 to 4/8).
 */
export function loraAirMs(bytes: number, sf: number, bwKhz: number, cr: number, preamble = 16): number {
  const tSym = 2 ** sf / bwKhz; // ms
  const de = sf >= 11 && bwKhz <= 125 ? 1 : 0;
  const n = 8 + Math.max(Math.ceil((8 * bytes - 4 * sf + 28 + 16) / (4 * (sf - 2 * de))) * (cr - 4 + 4), 0);
  return (preamble + 4.25) * tSym + n * tSym;
}
/**
 * Bytes on air of a piece flooded as channel data: MeshCore's header and path length, channel hash and MAC, and the
 * data (with its type) encrypted in 16-byte blocks.
 */
export const pieceAirBytes = (dataBytes: number) => 2 + 3 + Math.ceil((dataBytes + 2) / 16) * 16;

interface Job {
  sid: string; channel: number; pieces: Uint8Array[];
  /** Pieces still to send, in order. */
  pending: number[];
  push: boolean;
  /** Every listener asked reads salted (0x57) / marked (0x58) pieces. */
  salt: boolean; mark: boolean;
  sent: number; size: number;
  /** Waiting for its turn (an answer's settle time): requests for the same photo join it. */
  timer?: unknown;
  started?: boolean;
}

export class MediaSender {
  private queue: Job[] = [];
  private running?: Job;
  private answers = new Map<string, number[]>();
  private pushEnded = new Map<string, number>();
  /** How many times each piece has gone out, for the marked byte's resend count. */
  private sends = new Map<string, number>();
  private airMs = 180;
  private generation = 0;
  private setTimer: (fn: () => void, ms: number) => unknown;
  private clearTimer: (t: unknown) => void;
  private random: () => number;
  private now: () => number;

  constructor(private deps: MediaSendDeps) {
    this.setTimer = deps.setTimer ?? ((fn, ms) => { const t = setTimeout(fn, ms); t.unref?.(); return t; });
    this.clearTimer = deps.clearTimer ?? ((t) => clearTimeout(t as NodeJS.Timeout));
    this.random = deps.random ?? Math.random;
    this.now = deps.now ?? Date.now;
  }

  /**
   * Announce a photo (`payload`: [2][preview length][preview][photo], as the page encodes it) on a channel and push
   * its pieces. `announcement` makes the chat message for its session id and piece count. Resolves with the session
   * id once it is announced; throws when it can't go out.
   */
  async send(channel: number, payload: Uint8Array, announcement: (sid: string, pieces: number) => string, kind: MediaSendKind = PHOTO): Promise<string> {
    const w = kind.what, W = w[0]!.toUpperCase() + w.slice(1);
    if (!payload.length) throw new Error(`That ${w} is empty`);
    if (payload.length > kind.maxBytes) throw new Error(`A ${w} is at most ${kind.maxBytes.toLocaleString("en-US")} bytes: this one is ${payload.length.toLocaleString("en-US")}`);
    const name = this.deps.channelName(channel);
    if (name === undefined) throw new Error("The radio has no such channel");
    if (/^#?public$/i.test(name.trim())) throw new Error(`${W}s aren't sent on the Public channel: everyone's radio would carry them. Use a channel for media, such as #mediamesh`);
    const route = await this.deps.route();
    if (typeof route === "string") throw new Error(route);
    this.airMs = route.airMs;
    let sid = "";
    for (let i = 0; i < 20 && (!sid || this.deps.own(sid)); i++) sid = Math.floor(this.random() * 2 ** 32).toString(16).padStart(8, "0");
    const pieces = splitPieces(payload);
    this.deps.emit({ type: "mediaSend", sid, state: "announcing", sent: 0, pieces: pieces.length });
    try {
      await this.deps.announce(channel, announcement(sid, pieces.length));
    } catch (e) {
      this.deps.emit({ type: "mediaSend", sid, state: "failed", sent: 0, pieces: pieces.length, error: (e as Error).message });
      throw e;
    }
    this.deps.keep(sid, pieces);
    const gen = this.generation;
    this.setTimer(() => {
      if (gen !== this.generation) return;
      this.enqueue({ sid, channel, pieces, pending: pieces.map((_, i) => i), push: true, salt: true, mark: false, sent: 0, size: pieces.length });
    }, MEDIA_PUSH_LEAD_MS);
    return sid;
  }

  /** Someone asked for pieces (`hops`: how many repeaters the request came through): answered when it's ours. */
  request(req: MediaRequest, hops = 0) {
    const own = this.deps.own(req.sid);
    if (!own) return;
    const total = own.pieces.length;
    const listed = req.flags & 0x01 && req.indices.length ? req.indices.filter((i) => i < total) : own.pieces.map((_, i) => i);
    if (!listed.length) return;
    const all = listed.length >= total, salt = !!(req.flags & 0x02), mark = salt && !!(req.flags & 0x08);
    // Already going out: add what this one lacks
    const joined = [this.running, ...this.queue].find((j) => j?.sid === req.sid && (!j.push || all));
    if (joined) {
      if (joined.push) return; // asked for everything while it is being pushed: the push brings it
      const add = listed.filter((i) => !joined.pending.includes(i));
      joined.pending.push(...add); joined.pending.sort((a, b) => a - b); joined.size += add.length;
      joined.salt &&= salt; joined.mark &&= mark;
      return;
    }
    if (all && hops === 0 && this.now() - (this.pushEnded.get(req.sid) ?? -Infinity) < MEDIA_PUSH_COVER_MS) return;
    const recent = (this.answers.get(req.sid) ?? []).filter((t) => this.now() - t < MEDIA_ANSWER_WINDOW_MS);
    if (recent.length >= MEDIA_ANSWERS_MAX) {
      console.log(`[media] ${req.sid}: not answering another request (${MEDIA_ANSWERS_MAX} in the last ${MEDIA_ANSWER_WINDOW_MS / 60_000} min)`);
      return;
    }
    this.answers.set(req.sid, [...recent, this.now()]);
    const job: Job = { sid: req.sid, channel: own.channel, pieces: own.pieces, pending: listed, push: false, salt, mark, sent: 0, size: listed.length };
    // A moment for others asking at the same time to join, and for the request's own flood to die down around us
    const settle = 150 + Math.floor(this.random() * 250) + Math.min(hops, 2) * relayMs(this.airMs);
    this.queue.push(job);
    const gen = this.generation;
    job.timer = this.setTimer(() => { job.timer = undefined; if (gen === this.generation) this.pump(); }, settle);
  }

  /** Sends and answers waiting or running now, for a page that has just loaded. */
  list(): MediaSendStatus[] {
    const j = this.running;
    return j ? [{ type: "mediaSend", sid: j.sid, state: j.push ? "pushing" : "answering", sent: j.sent, pieces: j.size }] : [];
  }

  /** The radio went away: everything waiting or going out stops. */
  stopAll(why: string) {
    this.generation++;
    for (const j of [this.running, ...this.queue]) {
      if (!j) continue;
      if (j.timer !== undefined) this.clearTimer(j.timer);
      if (j.push) this.deps.emit({ type: "mediaSend", sid: j.sid, state: "failed", sent: j.sent, pieces: j.size, error: why });
    }
    this.queue = []; this.running = undefined;
  }

  private enqueue(job: Job) { this.queue.push(job); this.pump(); }

  /** Start the next job that is ready, when none is going out (one at a time: they share the channel). */
  private pump() {
    if (this.running) return;
    const i = this.queue.findIndex((j) => j.timer === undefined);
    if (i < 0) return;
    const job = this.queue.splice(i, 1)[0]!;
    this.running = job;
    void this.run(job, this.generation);
  }

  private async run(job: Job, gen: number) {
    const gap = floodGapMs(this.airMs);
    const status = (state: MediaSendStatus["state"], error?: string) =>
      this.deps.emit({ type: "mediaSend", sid: job.sid, state, sent: job.sent, pieces: job.size, ...(error ? { error } : {}) });
    status(job.push ? "pushing" : "answering");
    try {
      while (job.pending.length) {
        if (gen !== this.generation) return;
        const index = job.pending.shift()!, key = `${job.sid}/${index}`, resend = this.sends.get(key) ?? 0;
        const left = job.pending.length;
        const extra = job.mark ? { mark: ((resend & 3) << 6) | Math.min(left, 63) } : job.salt ? { salt: Math.floor(this.random() * 256) } : undefined;
        const started = this.now();
        await this.deps.sendPiece(job.channel, pieceData(job.sid, index, job.pieces[index]!, extra));
        this.sends.set(key, resend + 1);
        job.sent++;
        if (gen !== this.generation) return;
        status(job.push ? "pushing" : "answering");
        if (job.pending.length) await this.sleep(Math.max(0, gap - (this.now() - started)));
      }
      if (gen !== this.generation) return;
      if (job.push) this.pushEnded.set(job.sid, this.now());
      console.log(`[media] ${job.sid}: ${job.push ? "pushed" : "answered with"} ${job.sent} piece${job.sent === 1 ? "" : "s"}, ${gap} ms apart`);
      status("sent");
    } catch (e) {
      if (gen !== this.generation) return;
      console.warn(`[media] ${job.sid}: stopped after ${job.sent} of ${job.size} pieces: ${(e as Error).message}`);
      status("failed", (e as Error).message);
    } finally {
      if (this.running === job) this.running = undefined;
      if (gen === this.generation) this.pump();
    }
  }

  private sleep(ms: number) { return new Promise<void>((resolve) => this.setTimer(resolve, ms)); }
}
