// Types for mesh-paths.js (a plain browser script that sets globalThis.MeshPaths).
export {};

interface PathNode { num: number; lat?: number; lon?: number; lastHeard: number }
interface HeardPacket { from: number; to?: number; hops: number | null; relay?: number | null; /** MeshCore: every repeater, oldest first (0: unknown) */ route?: number[] }
interface NeighborReport { time: number; neighbors: { num: number; snr?: number | null }[] }
type IsNeighbor = (a: number, b: number) => boolean;
interface Segment { a: [number, number]; b: [number, number]; dashed: boolean; from: number; to: number; /** a leg before the one into this radio */ relayed?: boolean }

declare global {
  // eslint-disable-next-line no-var
  var MeshPaths: {
    BROADCAST: number;
    NEIGHBOR_MAX_AGE_MS: number;
    SNR_GOOD: number;
    SNR_FAIR: number;
    snrQuality(snr: number | null | undefined): "good" | "fair" | "poor" | "unknown";
    bestSnr(list: (number | null | undefined)[] | null | undefined): number | null;
    pos(nodes: Map<number, PathNode>, n: number): [number, number] | null;
    relayNode(p: HeardPacket, nodes: Map<number, PathNode>, me: number | undefined, isNeighbor?: IsNeighbor): number | null;
    pathFor(p: HeardPacket, nodes: Map<number, PathNode>, me: number | undefined, isNeighbor?: IsNeighbor): Segment[];
    routeSegments(path: number[], nodes: Map<number, PathNode>): Segment[];
    neighborCheck(reports: Map<number, NeighborReport>, now: number, maxAge?: number): IsNeighbor;
    neighborLinks(reports: Map<number, NeighborReport>, now: number, maxAge?: number):
      { a: number; b: number; snrAB: number | null; snrBA: number | null; last: number }[];
  };
}
