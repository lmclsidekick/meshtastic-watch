// Path logic shared by the map page and the unit tests (no DOM, no Leaflet).
// Loaded in the page as a classic <script>, which defines window.MeshPaths.
// `nodes` is a Map<num, {num, lat?, lon?, lastHeard}>, `me` is this radio's node number.
(function (root) {
  const BROADCAST = 0xffffffff;

  /** [lat, lon] of a node, or null when it has no position. */
  function pos(nodes, n) {
    const x = nodes.get(n);
    return x && x.lat != null ? [x.lat, x.lon] : null;
  }

  /**
   * The node that handed packet `p` to our radio, or null if unknown.
   * p.relay is only the LAST BYTE of that node's number (firmware 2.5+), so several nodes can match:
   * prefer one with a position, then the most recently heard.
   */
  function relayNode(p, nodes, me) {
    if (p.relay == null || p.hops === 0) return null;
    if (p.relay === (p.from & 0xff)) return p.from;
    const c = [...nodes.values()].filter((n) => (n.num & 0xff) === p.relay && n.num !== me);
    c.sort((a, b) => (b.lat != null) - (a.lat != null) || b.lastHeard - a.lastHeard);
    return c.length ? c[0].num : null;
  }

  /**
   * Map segments for one heard packet: [{a, b, dashed, from, to}].
   * Solid = a hop our radio actually heard; dashed = inferred.
   */
  function pathFor(p, nodes, me) {
    const segs = [];
    const add = (x, y, dashed) => {
      const a = pos(nodes, x), b = pos(nodes, y);
      if (a && b && x !== y) segs.push({ a, b, dashed, from: x, to: y });
    };
    if (p.from === me) { if (p.to !== BROADCAST) add(me, p.to, true); return segs; }
    if (me == null) return segs;
    if (p.hops === 0) { add(p.from, me, false); return segs; }
    const r = relayNode(p, nodes, me);
    if (r != null && r !== p.from) { add(p.from, r, true); add(r, me, false); }
    else add(p.from, me, true);
    return segs;
  }

  /**
   * Segments along a known route (e.g. a traceroute): consecutive nodes that have positions are joined;
   * a segment is dashed when nodes without a position (or unknown relays) were skipped between them.
   */
  function routeSegments(path, nodes) {
    const known = path.map((n, i) => ({ n, i, p: n === BROADCAST ? null : pos(nodes, n) })).filter((x) => x.p);
    const out = [];
    for (let k = 1; k < known.length; k++) {
      const prev = known[k - 1], cur = known[k];
      if (prev.n === cur.n) continue;
      out.push({ a: prev.p, b: cur.p, dashed: cur.i - prev.i > 1, from: prev.n, to: cur.n });
    }
    return out;
  }

  root.MeshPaths = { BROADCAST, pos, relayNode, pathFor, routeSegments };
})(typeof window !== "undefined" ? window : globalThis);
