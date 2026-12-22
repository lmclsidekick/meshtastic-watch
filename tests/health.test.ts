// Mesh health report: each check, and what it leaves out.
import { describe, expect, it } from "vitest";
import { meshHealth, HEALTH_KINDS, type HealthInput } from "../src/health.js";
import type { NodeState, NeighborReport } from "../src/state.js";

const HOUR = 3_600_000, NOW = 1_800_000_000_000, ME = 0x01000001;
const node = (num: number, more: Partial<NodeState> = {}): NodeState => ({ num, lastHeard: NOW - 60_000, ...more });
const run = (nodes: NodeState[], more: Partial<HealthInput> = {}) =>
  meshHealth({ nodes, myNode: ME, now: NOW, meshcore: false, ...more }).issues;
const kinds = (nodes: NodeState[], more: Partial<HealthInput> = {}) => run(nodes, more).map((i) => i.kind);

describe("mesh health", () => {
  it("finds low batteries, but not plugged-in or unknown ones", () => {
    expect(run([node(ME, { battery: 12 }), node(2, { battery: 20 }), node(3, { battery: 21 }), node(4, { battery: 101 }), node(5, { battery: 0 })]))
      .toEqual([{ kind: "battery", nums: [ME], battery: 12 }, { kind: "battery", nums: [2], battery: 20 }]);
  });

  it("finds repeaters gone quiet, measured against the newest node heard", () => {
    const nodes = [node(ME, { lastHeard: NOW }), node(2, { lastHeard: NOW - 10 * 60_000 }),
      node(3, { role: "REPEATER", lastHeard: NOW - 30 * HOUR }), node(4, { role: "ROUTER", lastHeard: NOW - 2 * HOUR }),
      node(5, { role: "COMPANION", lastHeard: NOW - 50 * HOUR }), node(6, { role: "ROOM", lastHeard: 0 })];
    expect(run(nodes)).toEqual([{ kind: "quiet", nums: [3], lastHeard: NOW - 30 * HOUR, quietMs: 30 * HOUR - 10 * 60_000 }]);
    // The radio was away for two days: nothing else was heard either, so no repeater counts as quiet
    const away = nodes.map((n) => (n.num === ME ? n : { ...n, lastHeard: n.lastHeard && n.lastHeard - 48 * HOUR }));
    expect(kinds(away)).toEqual(["quiet"]);                                          // only the one quiet before that
    // Quiet for longer than the stale days: it goes at the next refresh, so it isn't reported
    expect(kinds(nodes, { staleDays: 1 })).toEqual([]);
  });

  it("finds MeshCore repeaters sharing a path ID near each other", () => {
    const at = (lat: number, more: Partial<NodeState> = {}) => ({ lat, lon: -122.3, ...more });
    const nodes = [node(0x3a000001, at(47.6, { role: "REPEATER" })), node(0x3a00ff02, at(47.7, { role: "ROOM" })), // 11 km apart
      node(0x3a123456, at(47.6, { role: "COMPANION" })),                                 // not a repeater
      node(0x3a000003, at(48.0, { role: "REPEATER" })),                                  // 34 km and more away
      node(0x3a000004, at(47.65, { role: "REPEATER", lastHeard: NOW - 8 * 24 * HOUR })), // stale
      node(0x3a000005, { role: "REPEATER" }),                                            // no position
      node(0x3b000001, at(47.6, { role: "REPEATER" }))];
    expect(run(nodes, { meshcore: true })).toEqual([{ kind: "pathid", nums: [0x3a000001, 0x3a00ff02], id: "3A", km: 11.1 }]);
    expect(run(nodes)).toEqual([]);                                                  // Meshtastic doesn't route by key bytes
  });

  it("finds one-way links in fresh neighbor reports, but not when the other's list is full", () => {
    const rep = (time: number, ...nums: number[]): NeighborReport => ({ time, interval: null, neighbors: nums.map((num) => ({ num, snr: 5 })) });
    const nodes = [node(ME), node(2), node(3), node(4), node(5)];
    const neighbors = new Map<number, NeighborReport>([
      [2, rep(NOW - HOUR, 3, 4, 5)],                  // 2 hears 3, 4 and 5
      [3, rep(NOW - HOUR, 2)],                        // 3 hears 2 back: fine
      [4, rep(NOW - HOUR, 900, 901, 902, 903, 904, 905, 906, 907, 908, 909)], // full list: can't tell
      [5, rep(NOW - 50 * HOUR)],                      // too old to count
    ]);
    expect(run(nodes, { neighbors })).toEqual([]);
    neighbors.set(5, rep(NOW - HOUR, 3));
    expect(run(nodes, { neighbors })).toEqual([{ kind: "oneway", nums: [2, 5] }, { kind: "oneway", nums: [5, 3] }]);
  });

  it("finds weak links heard lately, weakest first, once per pair", () => {
    const nodes = [node(ME), node(2, { hopsAway: 0, snr: -12 }), node(3, { hopsAway: 0, snr: 4 }), node(4), node(5)];
    const links = [
      { a: 4, b: 5, count: 3, last: NOW - HOUR, snr: -14.5 },
      { a: 3, b: 4, count: 1, last: NOW - 30 * HOUR, snr: -15 },   // too long ago
      { a: 3, b: 5, count: 1, last: NOW - HOUR, snr: -9 },         // strong enough
      { a: ME, b: 2, count: 1, last: NOW - 2 * HOUR, snr: -11 },   // same pair as node 2's direct signal: newest wins
    ];
    expect(run(nodes, { links })).toEqual([
      { kind: "weak", nums: [4, 5], snr: -14.5, last: NOW - HOUR }, { kind: "weak", nums: [ME, 2], snr: -12, last: NOW - 60_000 }]);
  });

  it("finds busy nodes, failed pings not followed by news, and duplicate names", () => {
    const nodes = [node(ME, { channelUtil: 31.5, airUtilTx: 4 }), node(2, { airUtilTx: 12 }), node(3, { name: "Hilltop", lastHeard: NOW - 5 * HOUR }),
      node(4, { name: " hilltop ", lastHeard: NOW - 5 * HOUR }), node(5, { name: "Valley" })];
    const pings = [
      { time: NOW - 2 * HOUR, num: 3, ok: false, error: "No answer" },
      { time: NOW - 2 * HOUR, num: 5, ok: false },                  // heard since
      { time: NOW - 8 * 24 * HOUR, num: 4, ok: false },             // too long ago
      { time: NOW - HOUR, num: 2, ok: true },
    ];
    expect(run(nodes, { pings })).toEqual([
      { kind: "busy", nums: [ME], channelUtil: 31.5 }, { kind: "busy", nums: [2], airUtilTx: 12 },
      { kind: "ping", nums: [3], time: NOW - 2 * HOUR, error: "No answer" },
      { kind: "name", nums: [3, 4], name: "Hilltop" }]);
  });

  it("lists issues in a fixed order and counts the nodes checked", () => {
    const r = meshHealth({ nodes: [node(ME, { name: "A" }), node(2, { name: "a", battery: 5 })], myNode: ME, now: NOW, meshcore: false });
    expect(r).toMatchObject({ time: NOW, nodes: 2 });
    expect(r.issues.map((i) => i.kind)).toEqual(["battery", "name"]);
    expect(new Set(HEALTH_KINDS).size).toBe(8);
  });
});
