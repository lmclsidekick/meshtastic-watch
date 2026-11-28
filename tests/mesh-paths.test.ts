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
