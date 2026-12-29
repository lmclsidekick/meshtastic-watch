import { describe, it, expect, vi } from "vitest";
import { mediaPiece, mediaRequest, mediaRequestOf, photoAnnouncement } from "../src/media.js";
import { MediaSender, MEDIA_PUSH_LEAD_MS, MEDIA_ANSWERS_MAX, floodGapMs, loraAirMs, pieceAirBytes, relayMs, type MediaSendStatus } from "../src/media-send.js";

/** A sender on a fake clock, with a stand-in for the photo store and the radio. */
function rig(route: { airMs: number } | string = { airMs: 100 }) {
  const kept = new Map<string, { channel: number; pieces: Uint8Array[] }>();
  const sent: { at: number; channel: number; data: Uint8Array }[] = [], announced: { channel: number; text: string }[] = [];
  const events: MediaSendStatus[] = [];
  let now = 0, nextTimer = 1, lastChannel = -1, failAt = -1;
  const timers = new Map<number, { at: number; fn: () => void }>();
  const s = new MediaSender({
    route: async () => route,
    channelName: (ch) => ({ 0: "Public", 1: "#mediamesh", 2: "Family" } as Record<number, string>)[ch],
    announce: async (channel, text) => { lastChannel = channel; announced.push({ channel, text }); },
    keep: (sid, pieces) => { kept.set(sid, { channel: lastChannel, pieces }); },
    own: (sid) => kept.get(sid) ?? null,
    sendPiece: async (channel, data) => { if (sent.length === failAt) throw new Error("the radio is busy"); sent.push({ at: now, channel, data }); },
    emit: (e) => events.push(e),
    setTimer: (fn, ms) => { const id = nextTimer++; timers.set(id, { at: now + ms, fn }); return id; },
    clearTimer: (id) => { timers.delete(id as number); },
    random: () => 0.5,
    now: () => now,
  });
  /** Let time pass, running timers that come due (and the async work they start). */
  const advance = async (ms: number) => {
    const end = now + ms;
    for (;;) {
      await new Promise((ok) => setImmediate(ok));
      const due = [...timers.entries()].filter(([, t]) => t.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
      if (!due) break;
      timers.delete(due[0]); now = due[1].at; due[1].fn();
    }
    now = end;
    await new Promise((ok) => setImmediate(ok));
  };
  return { s, kept, sent, announced, events, advance, failAt: (n: number) => { failAt = n; } };
}

const KEY = Uint8Array.of(1, 2, 3, 4, 5, 6);
/** A photo of `n` pieces: piece i full of i. */
const photo = (n: number) => Uint8Array.from({ length: (n - 1) * 156 + 20 }, (_, i) => Math.floor(i / 156));
const text = (sid: string, pieces: number) => photoAnnouncement(sid, pieces, 1.5, "Trail");
const GAP = floodGapMs(100); // 550

describe("sending a photo", () => {
  it("announces it on the channel, keeps its pieces, then pushes every piece salted, a flood's gap apart", async () => {
    const r = rig();
    const sid = await r.s.send(1, photo(4), text);
    expect(sid).toBe("80000000");                                                    // random 0.5
    expect(r.announced).toEqual([{ channel: 1, text: "VI1:" + (0x80000000).toString(36) + ":14:4:46 IMAGE Trail" }]);
    expect(r.kept.get(sid)?.pieces.map((p) => p.length)).toEqual([156, 156, 156, 20]);
    expect(r.sent).toEqual([]);                                                      // not before the announcement is heard
    await r.advance(MEDIA_PUSH_LEAD_MS + 3 * GAP);
    expect(r.sent.map((x) => x.at)).toEqual([0, 1, 2, 3].map((i) => MEDIA_PUSH_LEAD_MS + i * GAP));
    expect(r.sent.map((x) => [x.channel, x.data[0], mediaPiece(x.data)?.index])).toEqual([[1, 0x57, 0], [1, 0x57, 1], [1, 0x57, 2], [1, 0x57, 3]]);
    expect(mediaPiece(r.sent[3]!.data)?.data).toEqual(Uint8Array.from({ length: 20 }, () => 3));
    expect(r.events.map((e) => `${e.state} ${e.sent}/${e.pieces}`)).toEqual(
      ["announcing 0/4", "pushing 0/4", "pushing 1/4", "pushing 2/4", "pushing 3/4", "pushing 4/4", "sent 4/4"]);
  });

  it("answers a request for missing pieces with them, marked with how many are still to come", async () => {
    const r = rig();
    const sid = await r.s.send(1, photo(6), text);
    await r.advance(MEDIA_PUSH_LEAD_MS + 6 * GAP);
    r.sent.length = 0; r.events.length = 0;
    r.s.request(mediaRequestOf(mediaRequest(sid, KEY, [4, 1], 0))!, 0);              // missing only, salted and marked read
    await r.advance(400 + 2 * GAP);                                                  // after a moment for others asking
    expect(r.sent.map((x) => mediaPiece(x.data)!.index)).toEqual([1, 4]);
    expect(r.sent.map((x) => [x.data[0], x.data[x.data.length - 1]])).toEqual([[0x58, (1 << 6) | 1], [0x58, (1 << 6) | 0]]); // second send, 1 then 0 left
    expect(r.events.at(-1)).toEqual({ type: "mediaSend", sid, state: "sent", sent: 2, pieces: 2 });
  });

  it("joins requests that come together, and sends plain pieces to a listener that reads only those", async () => {
    const r = rig();
    const sid = await r.s.send(2, photo(6), text);
    await r.advance(MEDIA_PUSH_LEAD_MS + 6 * GAP);
    r.sent.length = 0;
    const req = (missing: number[], flags: number) => ({ ...mediaRequestOf(mediaRequest(sid, KEY, missing, 0))!, flags });
    r.s.request(req([2], 0x0b), 1);
    r.s.request(req([0, 2, 5], 0x01), 0);                                            // before the first is answered: joins it
    await r.advance(2000 + 3 * GAP);
    expect(r.sent.map((x) => [x.channel, x.data[0], mediaPiece(x.data)!.index])).toEqual([[2, 0x56, 0], [2, 0x56, 2], [2, 0x56, 5]]);
    // Two hops away: it waits for the request's flood to pass the repeaters around first
    r.sent.length = 0;
    r.s.request(req([3], 0x03), 2);
    await r.advance(150 + 125 + 2 * relayMs(100) - 1);
    expect(r.sent).toEqual([]);
    await r.advance(1);
    expect(r.sent.map((x) => [x.data[0], mediaPiece(x.data)!.index])).toEqual([[0x57, 3]]);
  });

  it("leaves a request for everything to the push it crossed, and answers a few requests per photo at most", async () => {
    const r = rig();
    const sid = await r.s.send(1, photo(3), text);
    const all = mediaRequestOf(mediaRequest(sid, KEY, [], 0))!;
    await r.advance(MEDIA_PUSH_LEAD_MS + GAP);                                       // during the push
    r.s.request(all, 0);
    await r.advance(2 * GAP + 2000);                                                 // and just after it
    r.s.request(all, 0);
    await r.advance(3000);
    expect(r.sent).toHaveLength(3);                                                  // the push only
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    try {
      for (let i = 0; i < MEDIA_ANSWERS_MAX + 1; i++) { r.s.request(mediaRequestOf(mediaRequest(sid, KEY, [i % 3], 0))!, 0); await r.advance(2000); }
      expect(r.sent).toHaveLength(3 + MEDIA_ANSWERS_MAX);                            // the last not answered
      expect(log.mock.calls.some((c) => /not answering another request/.test(String(c[0])))).toBe(true);
    } finally { log.mockRestore(); }
    r.s.request(mediaRequestOf(mediaRequest("deadbeef", KEY, [0], 0))!, 0);          // not a photo sent from here
    await r.advance(2000);
    expect(r.sent).toHaveLength(3 + MEDIA_ANSWERS_MAX);
  });

  it("refuses the Public channel, an unknown channel, a photo too big, and a radio that would send it on the main mesh", async () => {
    await expect(rig().s.send(0, photo(2), text)).rejects.toThrow(/^Photos aren't sent on the Public channel/);
    await expect(rig().s.send(5, photo(2), text)).rejects.toThrow("The radio has no such channel");
    await expect(rig().s.send(1, new Uint8Array(38_501), text)).rejects.toThrow("A photo is at most 38,500 bytes: this one is 38,501");
    const r = rig("Photos would go out on the main mesh");
    await expect(r.s.send(1, photo(2), text)).rejects.toThrow("Photos would go out on the main mesh");
    expect(r.announced).toEqual([]);
  });

  it("stops when the radio goes away, or the radio refuses a piece", async () => {
    const r = rig();
    const sid = await r.s.send(1, photo(5), text);
    await r.advance(MEDIA_PUSH_LEAD_MS + GAP);
    expect(r.s.list()).toEqual([{ type: "mediaSend", sid, state: "pushing", sent: 2, pieces: 5 }]);
    r.s.stopAll("Radio disconnected");
    await r.advance(10 * GAP);
    expect(r.sent).toHaveLength(2);
    expect(r.events.at(-1)).toMatchObject({ state: "failed", sent: 2, error: "Radio disconnected" });
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      const q = rig(); q.failAt(1);
      await q.s.send(1, photo(3), text);
      await q.advance(MEDIA_PUSH_LEAD_MS + 3 * GAP);
      expect(q.events.at(-1)).toMatchObject({ state: "failed", sent: 1, pieces: 3, error: "the radio is busy" });
    } finally { warn.mockRestore(); }
  });

  it("spaces pieces by their airtime on MediaMesh", () => {
    const air = loraAirMs(pieceAirBytes(163), 7, 250, 5, 72);                       // the user's radio2: SF7, 250 kHz, preamble 72
    expect(pieceAirBytes(163)).toBe(181);
    expect(air).toBeGreaterThan(170); expect(air).toBeLessThan(190);
    expect(floodGapMs(air)).toBeGreaterThan(800);
    expect(floodGapMs(20)).toBe(400);                                                // never closer than 400 ms
  });
});
