import { describe, it, expect, beforeEach } from "vitest";
import { mediaRequest, MEDIA_REQUEST_MAX } from "../src/media.js";
import { MediaFetcher, MEDIA_MAX_ASKS, MEDIA_WAIT, type MediaFetchStatus } from "../src/media-fetch.js";

/** A fetcher on a fake clock, with a stand-in for the clip store and the radio. */
function rig(pieces = 5, channel = 1) {
  const held = new Map<string, Set<number>>();
  const sent: { channel: number; sid: string; missing: number[]; salt: number }[] = [];
  const events: MediaFetchStatus[] = [];
  let now = 0, failSend: Error | null = null;
  const timers = new Map<number, { at: number; fn: () => void }>();
  let nextTimer = 1;
  const f = new MediaFetcher({
    clip: (sid) => (sid === "dm000000" ? "Only photos announced on a channel can be asked for" : sid.startsWith("0") ? "No message announced that photo" : { pieces, channel }),
    held: (sid) => new Set(held.get(sid) ?? []),
    send: async (ch, sid, missing, salt) => { if (failSend) throw failSend; sent.push({ channel: ch, sid, missing, salt }); },
    emit: (s) => events.push(s),
    setTimer: (fn, ms) => { const id = nextTimer++; timers.set(id, { at: now + ms, fn }); return id; },
    clearTimer: (id) => { timers.delete(id as number); },
    random: () => 0.5,
  });
  /** Let time pass, running timers that come due (and the async work they start). */
  const advance = async (ms: number) => {
    const end = now + ms;
    for (;;) {
      const due = [...timers.entries()].filter(([, t]) => t.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
      if (!due) break;
      timers.delete(due[0]); now = due[1].at; due[1].fn();
      await new Promise((ok) => setImmediate(ok));  // the async work the timer started
    }
    now = end;
  };
  const give = (sid: string, ...idx: number[]) => { const s = held.get(sid) ?? new Set(); idx.forEach((i) => s.add(i)); held.set(sid, s); };
  return { f, held, sent, events, advance, give, timers, failWith: (e: Error | null) => { failSend = e; } };
}

const SID = "abcd1234";
const waitFor = (asked: number) => Math.min(MEDIA_WAIT.maxMs, MEDIA_WAIT.baseMs + MEDIA_WAIT.perPieceMs * asked);

describe("asking for a photo's missing pieces", () => {
  let r: ReturnType<typeof rig>;
  beforeEach(() => { r = rig(); });

  it("asks on the photo's channel for exactly the pieces not here", async () => {
    r.give(SID, 0, 3);
    await r.f.fetch(SID);
    expect(r.sent).toEqual([{ channel: 1, sid: SID, missing: [1, 2, 4], salt: 128 }]);
    expect(r.events.at(-1)).toMatchObject({ type: "mediaFetch", sid: SID, state: "asking", asks: 1, asked: 3, have: 2, pieces: 5 });
  });

  it("asks again for what is still missing, with a new salt, while asking brings pieces", async () => {
    await r.f.fetch(SID);
    r.give(SID, 0, 1); r.f.piece(SID);
    await r.advance(waitFor(5));
    expect(r.sent.map((s) => s.missing)).toEqual([[0, 1, 2, 3, 4], [2, 3, 4]]);
    expect(r.sent[1]!.salt).toBe((r.sent[0]!.salt + 1) & 0xff);
    r.give(SID, 2, 3, 4); r.f.piece(SID);
    expect(r.events.at(-1)).toMatchObject({ state: "done", have: 5, asks: 2 });
    expect(r.timers.size).toBe(0);
  });

  it("waits on while pieces keep coming, and asks at once when an answer says it was the last", async () => {
    await r.f.fetch(SID);
    await r.advance(waitFor(5) - 1000);
    r.give(SID, 0); r.f.piece(SID, 3);          // the wait starts again
    await r.advance(waitFor(5) - 1000);
    expect(r.sent).toHaveLength(1);
    r.give(SID, 1); r.f.piece(SID, 0);          // that answer is over
    await r.advance(0);
    expect(r.sent).toHaveLength(2);
    expect(r.sent[1]!.missing).toEqual([2, 3, 4]);
  });

  it("gives up when an ask brings nothing", async () => {
    await r.f.fetch(SID);
    await r.advance(waitFor(5));
    expect(r.sent).toHaveLength(1);
    expect(r.events.at(-1)).toMatchObject({ state: "failed", error: "No one answered" });
    r.give(SID, 0); await r.f.fetch(SID);       // can be asked for again
    r.give(SID, 1); r.f.piece(SID);
    await r.advance(waitFor(4));
    await r.advance(waitFor(3));
    expect(r.events.at(-1)).toMatchObject({ state: "failed", error: "No one answered: 2 of 5 pieces here" });
  });

  it(`stops after ${MEDIA_MAX_ASKS} asks`, async () => {
    r = rig(20);
    await r.f.fetch(SID);
    for (let i = 0; i < MEDIA_MAX_ASKS; i++) { r.give(SID, i); r.f.piece(SID); await r.advance(waitFor(20)); }
    expect(r.sent).toHaveLength(MEDIA_MAX_ASKS);
    expect(r.events.at(-1)).toMatchObject({ state: "failed", error: `Stopped after ${MEDIA_MAX_ASKS} asks: ${MEDIA_MAX_ASKS} of 20 pieces here` });
  });

  it("asks for a 38,500-byte photo (247 pieces) in two asks, as one request lists 124 at most", async () => {
    r = rig(247);
    const range = (a: number, b: number) => Array.from({ length: b - a }, (_, i) => a + i);
    await r.f.fetch(SID);
    expect(r.sent[0]!.missing).toEqual(range(0, MEDIA_REQUEST_MAX));
    expect(r.events.at(-1)).toMatchObject({ state: "asking", asks: 1, asked: 124, have: 0, pieces: 247 });
    r.give(SID, ...range(0, 124)); r.f.piece(SID, 0);     // the first answer is over
    await r.advance(0);
    expect(r.sent[1]!.missing).toEqual(range(124, 247));
    expect(r.events.at(-1)).toMatchObject({ state: "asking", asks: 2, asked: 123, have: 124 });
    for (const s of r.sent) {                             // each request fits in one channel packet
      const bytes = mediaRequest(SID, new Uint8Array(6), s.missing, s.salt);
      expect(bytes[12]).toBe(s.missing.length + (s.salt & 15) + 1);
      expect(bytes.length).toBeLessThanOrEqual(163);
    }
    r.give(SID, ...range(124, 247)); r.f.piece(SID);
    expect(r.events.at(-1)).toMatchObject({ state: "done", have: 247, asks: 2 });
    expect(r.timers.size).toBe(0);
  });

  it("refuses photos it can't ask for, and one that is all here", async () => {
    await expect(r.f.fetch("dm000000")).rejects.toThrow(/on a channel/);
    await expect(r.f.fetch("00000001")).rejects.toThrow(/No message/);
    r.give(SID, 0, 1, 2, 3, 4);
    await expect(r.f.fetch(SID)).rejects.toThrow(/already/);
    expect(r.sent).toEqual([]);
  });

  it("doesn't start twice on a second click", async () => {
    await r.f.fetch(SID); await r.f.fetch(SID);
    expect(r.sent).toHaveLength(1);
    expect(r.f.list()).toEqual([expect.objectContaining({ sid: SID, state: "asking" })]);
  });

  it("fails when the radio refuses the request, or goes away", async () => {
    r.failWith(new Error("the radio is busy"));
    await expect(r.f.fetch(SID)).rejects.toThrow(/busy/);
    expect(r.events.at(-1)).toMatchObject({ state: "failed", error: "the radio is busy" });
    expect(r.f.list()).toEqual([]);
    r.failWith(null);
    await r.f.fetch(SID);
    r.f.stopAll("Radio disconnected");
    expect(r.events.at(-1)).toMatchObject({ state: "failed", error: "Radio disconnected" });
    expect(r.timers.size).toBe(0);
    r.give(SID, 0); r.f.piece(SID);             // a late piece starts nothing
    expect(r.events.at(-1)).toMatchObject({ state: "failed" });
  });
});
