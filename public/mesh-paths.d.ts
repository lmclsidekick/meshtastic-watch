// Types for mesh-paths.js (a plain browser script that sets globalThis.MeshPaths).
export {};

interface PathNode { num: number; lat?: number; lon?: number; lastHeard: number }
interface HeardPacket { from: number; to?: number; hops: number | null; relay?: number | null }
interface Segment { a: [number, number]; b: [number, number]; dashed: boolean; from: number; to: number }

declare global {
  // eslint-disable-next-line no-var
  var MeshPaths: {
    BROADCAST: number;
    pos(nodes: Map<number, PathNode>, n: number): [number, number] | null;
    relayNode(p: HeardPacket, nodes: Map<number, PathNode>, me: number | undefined): number | null;
    pathFor(p: HeardPacket, nodes: Map<number, PathNode>, me: number | undefined): Segment[];
    routeSegments(path: number[], nodes: Map<number, PathNode>): Segment[];
  };
}
