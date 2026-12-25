import { beforeAll, describe, expect, it } from "vitest";

// public/mesh-paths.js is a browser script that defines globalThis.MeshPaths
let P: typeof globalThis.MeshPaths;
beforeAll(async () => { await import("../public/mesh-paths.js"); P = globalThis.MeshPaths; });

const ME = 0x11111111, A = 0x222222aa, B = 0x333333bb, B2 = 0x444444bb, NOGPS = 0x555555cc;
const BCAST = 0xffffffff;
function mesh(extra: any[] = []) {
  const list = [
    { num: ME, lat: 47.0, lon: -122.0, lastHeard: 100 },
    { num: A, lat: 47.1, lon: -122.1, lastHeard: 100 },
    { num: B, lat: 47.2, lon: -122.2, lastHeard: 100 },
    { num: NOGPS, lastHeard: 100 },
    ...extra,
  ];
  return new Map(list.map((n) => [n.num, n]));
}
const seg = (from: number, to: number, dashed: boolean) => expect.objectContaining({ from, to, dashed });

describe("relayNode", () => {
  it("is unknown for direct packets or when the firmware sends no relay", () => {
    expect(P.relayNode({ from: A, relay: 0xbb, hops: 0 }, mesh(), ME)).toBeNull();
    expect(P.relayNode({ from: A, relay: null, hops: 2 }, mesh(), ME)).toBeNull();
  });
  it("is the sender itself when the relay byte matches the sender", () => {
    expect(P.relayNode({ from: A, relay: 0xaa, hops: 1 }, mesh(), ME)).toBe(A);
  });
  it("matches a node by the last byte of its number", () => {
    expect(P.relayNode({ from: A, relay: 0xbb, hops: 2 }, mesh(), ME)).toBe(B);
  });
  it("prefers a candidate with GPS, then the most recently heard", () => {
    const noGpsTwin = { num: B2, lastHeard: 999 };              // same last byte 0xbb, newer but no position
    expect(P.relayNode({ from: A, relay: 0xbb, hops: 2 }, mesh([noGpsTwin]), ME)).toBe(B);
    const gpsTwin = { num: B2, lat: 48, lon: -121, lastHeard: 999 };
    expect(P.relayNode({ from: A, relay: 0xbb, hops: 2 }, mesh([gpsTwin]), ME)).toBe(B2);
  });
  it("never picks this radio as the relay", () => {
    expect(P.relayNode({ from: A, relay: 0x11, hops: 2 }, mesh(), ME)).toBeNull();
  });
});

describe("pathFor", () => {
  it("draws a direct packet as one solid hop into this radio", () => {
    expect(P.pathFor({ from: A, to: BCAST, hops: 0 }, mesh(), ME)).toEqual([seg(A, ME, false)]);
  });
  it("draws sender → relay (guessed) → this radio (heard) for a relayed packet", () => {
    expect(P.pathFor({ from: A, to: BCAST, hops: 2, relay: 0xbb }, mesh(), ME)).toEqual([seg(A, B, true), seg(B, ME, false)]);
  });
  it("falls back to one dashed line when the relay is unknown", () => {
    expect(P.pathFor({ from: A, to: BCAST, hops: 3, relay: 0x99 }, mesh(), ME)).toEqual([seg(A, ME, true)]);
    expect(P.pathFor({ from: A, to: BCAST, hops: null, relay: null }, mesh(), ME)).toEqual([seg(A, ME, true)]);
  });
  it("draws our own DM out to its destination, and nothing for our broadcasts", () => {
    expect(P.pathFor({ from: ME, to: A, hops: 0 }, mesh(), ME)).toEqual([seg(ME, A, true)]);
    expect(P.pathFor({ from: ME, to: BCAST, hops: 0 }, mesh(), ME)).toEqual([]);
  });
  it("skips legs whose ends have no position, and everything before this radio is known", () => {
    expect(P.pathFor({ from: NOGPS, to: BCAST, hops: 0 }, mesh(), ME)).toEqual([]);
    expect(P.pathFor({ from: A, to: BCAST, hops: 0 }, mesh(), undefined)).toEqual([]);
  });
  it("draws a MeshCore packet's whole route: sender, each repeater, this radio", () => {
    const C = 0x666666dd, m = mesh([{ num: C, lat: 47.3, lon: -122.3, lastHeard: 100 }]);
    const segs = P.pathFor({ from: A, to: BCAST, hops: 2, relay: B, route: [C, B] }, m, ME);
    expect(segs).toEqual([seg(A, C, false), seg(C, B, false), seg(B, ME, false)]);
    expect(segs.map((s: any) => !!s.relayed)).toEqual([true, true, false]); // only the last leg reached this radio
  });
  it("dashes over repeaters it can't place, and starts at the first repeater when the sender isn't known", () => {
    expect(P.pathFor({ from: A, to: BCAST, hops: 3, relay: B, route: [0, NOGPS, B] }, mesh(), ME)).toEqual([seg(A, B, true), seg(B, ME, false)]);
    expect(P.pathFor({ from: 0, to: BCAST, hops: 2, relay: B, route: [A, B] }, mesh(), ME)).toEqual([seg(A, B, false), seg(B, ME, false)]);
    expect(P.pathFor({ from: 0, to: BCAST, hops: 1, relay: null, route: [0] }, mesh(), ME)).toEqual([]);
  });
  it("uses [lat, lon] coordinates", () => {
    const [s] = P.pathFor({ from: A, to: BCAST, hops: 0 }, mesh(), ME);
    expect(s.a).toEqual([47.1, -122.1]);
    expect(s.b).toEqual([47.0, -122.0]);
  });
});

describe("routeSegments (traceroute)", () => {
  it("joins every hop with a position as solid", () => {
    expect(P.routeSegments([ME, A, B], mesh())).toEqual([seg(ME, A, false), seg(A, B, false)]);
  });
  it("dashes over nodes without GPS and unknown relays", () => {
    expect(P.routeSegments([ME, NOGPS, B], mesh())).toEqual([seg(ME, B, true)]);
    expect(P.routeSegments([ME, BCAST, A], mesh())).toEqual([seg(ME, A, true)]);
  });
  it("handles a node appearing twice and too-short routes", () => {
    expect(P.routeSegments([ME, A, A, B], mesh())).toEqual([seg(ME, A, false), seg(A, B, false)]);
    expect(P.routeSegments([A], mesh())).toEqual([]);
    expect(P.routeSegments([], mesh())).toEqual([]);
  });
});

describe("neighbor reports", () => {
  const NOW = 1_000_000_000;
  const H = 3600_000;
  // A hears B (4 dB); B hears A (-2 dB) and ME; NOGPS's report is 3 days old
  const reports = new Map([
    [A, { time: NOW - 1 * H, neighbors: [{ num: B, snr: 4 }] }],
    [B, { time: NOW - 2 * H, neighbors: [{ num: A, snr: -2 }, { num: ME, snr: 7.5 }] }],
    [NOGPS, { time: NOW - 72 * H, neighbors: [{ num: A, snr: 1 }] }],
  ]);

  it("neighborCheck is symmetric and ignores stale reports", () => {
    const isN = P.neighborCheck(reports, NOW);
    expect(isN(A, B)).toBe(true);
    expect(isN(B, A)).toBe(true);
    expect(isN(ME, B)).toBe(true);   // only B reported it; either direction counts
    expect(isN(A, ME)).toBe(false);
    expect(isN(NOGPS, A)).toBe(false); // 72h old
    expect(P.neighborCheck(reports, NOW, 100 * H)(NOGPS, A)).toBe(true);
  });

  it("neighborLinks merges both directions into one link", () => {
    const links = P.neighborLinks(reports, NOW);
    const ab = links.find((l) => (l.a === A && l.b === B) || (l.a === B && l.b === A))!;
    const aIsA = ab.a === A;
    expect(aIsA ? ab.snrAB : ab.snrBA).toBe(4);   // A hears B
    expect(aIsA ? ab.snrBA : ab.snrAB).toBe(-2);  // B hears A
    expect(ab.last).toBe(NOW - 1 * H);
    expect(links).toHaveLength(2);                // A-B and B-ME; the stale one is dropped
  });

  it("relay choice prefers a known neighbor of the sender over GPS / recency", () => {
    // Two nodes end in 0xbb: B (GPS) and B2 (GPS, heard more recently). Only B2 is a neighbor of A.
    const nodes = mesh([{ num: B2, lat: 48, lon: -121, lastHeard: 999 }]);
    const noReports = P.neighborCheck(new Map(), NOW);
    expect(P.relayNode({ from: A, relay: 0xbb, hops: 2 }, nodes, ME, noReports)).toBe(B2); // recency wins
    const bOnly = P.neighborCheck(new Map([[B, { time: NOW, neighbors: [{ num: A }] }]]), NOW);
    expect(P.relayNode({ from: A, relay: 0xbb, hops: 2 }, nodes, ME, bOnly)).toBe(B);       // neighbor wins
  });

  it("a one-hop sender → relay leg turns solid when a report confirms the pair", () => {
    const isN = P.neighborCheck(reports, NOW);
    expect(P.pathFor({ from: A, to: BCAST, hops: 1, relay: 0xbb }, mesh(), ME, isN)).toEqual([seg(A, B, false), seg(B, ME, false)]);
    // more than one hop: other relays came first, so the leg stays a guess even for neighbors
    expect(P.pathFor({ from: A, to: BCAST, hops: 2, relay: 0xbb }, mesh(), ME, isN)).toEqual([seg(A, B, true), seg(B, ME, false)]);
    // no report for the pair: still a guess
    const none = P.neighborCheck(new Map(), NOW);
    expect(P.pathFor({ from: A, to: BCAST, hops: 1, relay: 0xbb }, mesh(), ME, none)).toEqual([seg(A, B, true), seg(B, ME, false)]);
  });
});

describe("signal quality", () => {
  it("grades SNR: good >= -7, fair >= -15, poor below, unknown without a reading", () => {
    expect([10, 0, -7, -7.25, -15, -15.5, -20].map(P.snrQuality)).toEqual(["good", "good", "good", "fair", "fair", "poor", "poor"]);
    expect([null, undefined, NaN, Infinity].map(P.snrQuality)).toEqual(["unknown", "unknown", "unknown", "unknown"]);
    expect([P.SNR_GOOD, P.SNR_FAIR]).toEqual([-7, -15]);
  });
  it("picks the best reading, ignoring gaps", () => {
    expect(P.bestSnr([-12, null, 3.5, -1])).toBe(3.5);
    expect(P.bestSnr([-20, -9])).toBe(-9);
    expect(P.bestSnr([null, undefined])).toBeNull();
    expect(P.bestSnr([])).toBeNull();
    expect(P.bestSnr(undefined)).toBeNull();
  });
});
