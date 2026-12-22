// Mesh health report: problems worth a look, found in what Watch already knows (nodes, heard links, neighbor
// reports, pings). Pure: no I/O, so it is easy to test; the page turns the issues into sentences with node names.
import type { NodeState, NeighborReport } from "./state.js";
import type { LinkRow, PingRow } from "./db.js";

const HOUR = 3_600_000, DAY = 24 * HOUR;
export const HEALTH = {
  /** Battery at or below this (%) counts as low (over 100 means plugged in). */
  lowBattery: 20,
  /** A repeater not heard for this long (while other nodes were) counts as gone quiet, until it is stale. */
  quietMs: DAY,
  /** Repeaters sharing a path ID count when both were heard before going stale and are this close (km). */
  pathIdKm: 20,
  /** A link heard with a signal-to-noise ratio below this (dB) counts as weak. */
  weakSnr: -10,
  /** Links, direct nodes and failed pings older than these are left out. */
  linkWindowMs: DAY, pingWindowMs: 7 * DAY,
  /** Neighbor reports older than this are left out (as on the map). */
  neighborMaxAgeMs: 48 * HOUR,
  /** Meshtastic neighbor reports list at most this many nodes, so a full list can't show a one-way link. */
  neighborListMax: 10,
  /** Channel use and transmit air time (%) above these count as busy. */
  busyChannel: 25, busyAir: 10,
};
const RELAY_ROLES = new Set(["REPEATER", "ROOM", "ROUTER", "ROUTER_LATE", "ROUTER_CLIENT"]);

export type HealthIssue =
  | { kind: "battery"; nums: [number]; battery: number }
  | { kind: "quiet"; nums: [number]; lastHeard: number; quietMs: number }
  | { kind: "weak"; nums: [number, number]; snr: number; last: number }
  | { kind: "oneway"; nums: [number, number] }
  | { kind: "name"; nums: number[]; name: string }
  | { kind: "pathid"; nums: [number, number]; id: string; km: number }
  | { kind: "busy"; nums: [number]; channelUtil?: number; airUtilTx?: number }
  | { kind: "ping"; nums: [number]; time: number; error?: string };
export type HealthKind = HealthIssue["kind"];
/** The order the report lists them in: what most needs doing first. */
export const HEALTH_KINDS: HealthKind[] = ["battery", "quiet", "pathid", "oneway", "weak", "busy", "ping", "name"];

export interface HealthInput {
  nodes: Iterable<NodeState>; myNode?: number; now: number;
  /** MeshCore names repeaters in paths by the first byte of their key, so two sharing one can't be told apart. */
  meshcore: boolean;
  links?: LinkRow[]; neighbors?: Map<number, NeighborReport>; pings?: PingRow[];
  /** Days without being heard before a node counts as stale (it is cleared at the next node-list refresh). */
  staleDays?: number;
}
export interface HealthReport { time: number; nodes: number; issues: HealthIssue[] }

const hasPos = (n: NodeState): n is NodeState & { lat: number; lon: number } => n.lat != null && n.lon != null && !(n.lat === 0 && n.lon === 0);
/** Great-circle distance in km. */
function distanceKm(a: { lat: number; lon: number }, b: { lat: number; lon: number }) {
  const r = Math.PI / 180, dLat = (b.lat - a.lat) * r, dLon = (b.lon - a.lon) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function meshHealth(i: HealthInput): HealthReport {
  const nodes = [...i.nodes], byNum = new Map(nodes.map((n) => [n.num, n])), issues: HealthIssue[] = [];
  const known = (num: number) => byNum.has(num);
  const staleMs = (i.staleDays ?? 7) * DAY;

  // Low batteries
  for (const n of nodes) if (n.battery != null && n.battery > 0 && n.battery <= HEALTH.lowBattery) issues.push({ kind: "battery", nums: [n.num], battery: n.battery });

  // Repeaters gone quiet (not yet stale). Measured against the newest node heard, so time the radio was away doesn't count.
  const newest = Math.min(i.now, Math.max(0, ...nodes.filter((n) => n.num !== i.myNode).map((n) => n.lastHeard || 0)));
  for (const n of nodes) {
    if (n.num === i.myNode || !n.role || !RELAY_ROLES.has(n.role) || !n.lastHeard) continue;
    const quiet = newest - n.lastHeard;
    if (quiet >= HEALTH.quietMs && quiet < staleMs) issues.push({ kind: "quiet", nums: [n.num], lastHeard: n.lastHeard, quietMs: quiet });
  }

  // Repeaters sharing a path ID (MeshCore): the first byte of their key, which is the top byte of the node number.
  // With 256 IDs some always clash across a big mesh; it matters when both are near enough to hear the same packets.
  if (i.meshcore) {
    const groups = new Map<number, (NodeState & { lat: number; lon: number })[]>();
    for (const n of nodes) if ((n.role === "REPEATER" || n.role === "ROOM") && hasPos(n) && newest - n.lastHeard < staleMs) {
      const id = n.num >>> 24; groups.set(id, [...(groups.get(id) ?? []), n]);
    }
    for (const [id, g] of groups) for (let x = 0; x < g.length; x++) for (let y = x + 1; y < g.length; y++) {
      const km = distanceKm(g[x], g[y]);
      if (km <= HEALTH.pathIdKm) issues.push({ kind: "pathid", nums: [g[x].num, g[y].num], id: id.toString(16).padStart(2, "0").toUpperCase(), km: Math.round(km * 10) / 10 });
    }
  }

  // One-way links: A's neighbor report lists B, B's fresh report (not full) doesn't list A
  const reports = [...(i.neighbors ?? [])].filter(([, r]) => i.now - r.time <= HEALTH.neighborMaxAgeMs);
  const fresh = new Map(reports), seenPair = new Set<string>();
  for (const [a, r] of reports) for (const { num: b } of r.neighbors) {
    const rb = fresh.get(b);
    if (b === a || !rb || rb.neighbors.length >= HEALTH.neighborListMax || rb.neighbors.some((x) => x.num === a)) continue;
    const key = `${a}>${b}`;
    if (!seenPair.has(key) && known(a) && known(b)) { seenPair.add(key); issues.push({ kind: "oneway", nums: [a, b] }); }
  }

  // Weak links: hops our radio heard lately, and nodes it hears directly, with a low signal
  const weak = new Map<string, HealthIssue & { kind: "weak" }>();
  const addWeak = (a: number, b: number, snr: number | null | undefined, last: number) => {
    if (snr == null || snr >= HEALTH.weakSnr || i.now - last > HEALTH.linkWindowMs || a === b || !known(a) || !known(b)) return;
    const key = a < b ? `${a}-${b}` : `${b}-${a}`, had = weak.get(key);
    if (!had || last > had.last) weak.set(key, { kind: "weak", nums: [a, b], snr, last });
  };
  for (const l of i.links ?? []) addWeak(l.a, l.b, l.snr, l.last);
  if (i.myNode != null) for (const n of nodes) if (n.hopsAway === 0 && n.num !== i.myNode) addWeak(i.myNode, n.num, n.snr, n.lastHeard);
  issues.push(...[...weak.values()].sort((x, y) => x.snr - y.snr));

  // Busy channel or too much transmitting, as nodes report it
  for (const n of nodes) {
    const util = n.channelUtil != null && n.channelUtil > HEALTH.busyChannel, air = n.airUtilTx != null && n.airUtilTx > HEALTH.busyAir;
    if (util || air) issues.push({ kind: "busy", nums: [n.num], ...(util ? { channelUtil: n.channelUtil } : {}), ...(air ? { airUtilTx: n.airUtilTx } : {}) });
  }

  // The latest ping failed (lately, and the node hasn't been heard since)
  for (const p of i.pings ?? []) {
    const n = byNum.get(p.num);
    if (!p.ok && n && i.now - p.time <= HEALTH.pingWindowMs && (n.lastHeard || 0) <= p.time)
      issues.push({ kind: "ping", nums: [p.num], time: p.time, ...(p.error ? { error: p.error } : {}) });
  }

  // Nodes with the same name
  const names = new Map<string, { name: string; nums: number[] }>();
  for (const n of nodes) {
    const name = n.name?.trim(); if (!name) continue;
    const g = names.get(name.toLowerCase()) ?? { name, nums: [] }; g.nums.push(n.num); names.set(name.toLowerCase(), g);
  }
  for (const g of names.values()) if (g.nums.length > 1) issues.push({ kind: "name", nums: g.nums, name: g.name });

  const rank = (k: HealthKind) => HEALTH_KINDS.indexOf(k);
  issues.sort((x, y) => rank(x.kind) - rank(y.kind)); // stable: keeps each kind's own order
  return { time: i.now, nodes: nodes.length, issues };
}
