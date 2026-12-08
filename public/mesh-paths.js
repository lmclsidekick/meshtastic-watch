// Path logic shared by the map page and the unit tests (no DOM, no Leaflet).
// Loaded in the page as a classic <script>, which defines window.MeshPaths.
// `nodes` is a Map<num, {num, lat?, lon?, lastHeard}>, `me` is this radio's node number.
// `isNeighbor(a, b)` (optional) says whether a neighbor report shows a and b hearing each other directly.
(function (root) {
  const BROADCAST = 0xffffffff;

  /** [lat, lon] of a node, or null when it has no position. */
  function pos(nodes, n) {
    const x = nodes.get(n);
    return x && x.lat != null ? [x.lat, x.lon] : null;
  }

  /**
   * Link quality from SNR (dB). LoRa decodes well below 0 dB (to about -20 dB on LongFast),
   * so: good >= -7, fair >= -15, poor below; unknown when there is no reading.
   */
  const SNR_GOOD = -7, SNR_FAIR = -15;
  function snrQuality(snr) {
    if (snr == null || !Number.isFinite(snr)) return "unknown";
    return snr >= SNR_GOOD ? "good" : snr >= SNR_FAIR ? "fair" : "poor";
  }
  /** Best (highest) finite SNR in a list, or null. */
  function bestSnr(list) {
    let best = null;
    for (const v of list || []) if (v != null && Number.isFinite(v) && (best === null || v > best)) best = v;
    return best;
  }

  /** Max age of a neighbor report that still counts (nodes typically report every few hours). */
  const NEIGHBOR_MAX_AGE_MS = 48 * 3600 * 1000;

  /**
   * Build isNeighbor(a, b) from neighbor reports: Map<reporter, {time, neighbors: [{num}]}>.
   * Either direction counts; reports older than maxAge are ignored.
   */
  function neighborCheck(reports, now, maxAge = NEIGHBOR_MAX_AGE_MS) {
    const pairs = new Set();
    for (const [reporter, r] of reports) {
      if (now - r.time > maxAge) continue;
      for (const n of r.neighbors) pairs.add(pairKey(reporter, n.num));
    }
    return (a, b) => pairs.has(pairKey(a, b));
  }
  const pairKey = (a, b) => ((a >>> 0) < (b >>> 0) ? `${a >>> 0}-${b >>> 0}` : `${b >>> 0}-${a >>> 0}`);

  /**
   * Undirected neighbor links from reports, for drawing: [{a, b, snrAB, snrBA, last}]
   * snrAB = how well a hears b (from a's report), snrBA = how well b hears a.
   */
  function neighborLinks(reports, now, maxAge = NEIGHBOR_MAX_AGE_MS) {
    const out = new Map();
    for (const [reporter, r] of reports) {
      if (now - r.time > maxAge) continue;
      for (const n of r.neighbors) {
        if (n.num === reporter) continue;
        const k = pairKey(reporter, n.num);
        const [a, b] = k.split("-").map(Number);
        const l = out.get(k) ?? { a, b, snrAB: null, snrBA: null, last: 0 };
        if (reporter === a) l.snrAB = n.snr ?? null; else l.snrBA = n.snr ?? null;
        l.last = Math.max(l.last, r.time);
        out.set(k, l);
      }
    }
    return [...out.values()];
  }

  /**
   * The node that handed packet `p` to our radio, or null if unknown.
   * p.relay is only the LAST BYTE of that node's number (firmware 2.5+), so several nodes can match:
   * prefer a known neighbor of the sender, then one with a position, then the most recently heard.
   * MeshCore radios name the relay exactly, so for them p.relay is the whole node number (always above 0xff).
   */
  function relayNode(p, nodes, me, isNeighbor) {
    if (p.relay == null || p.hops === 0) return null;
    if (p.relay > 0xff) return p.relay;
    if (p.relay === (p.from & 0xff)) return p.from;
    const c = [...nodes.values()].filter((n) => (n.num & 0xff) === p.relay && n.num !== me);
    const nb = (n) => (isNeighbor && isNeighbor(p.from, n.num) ? 1 : 0);
    c.sort((a, b) => nb(b) - nb(a) || (b.lat != null) - (a.lat != null) || b.lastHeard - a.lastHeard);
    return c.length ? c[0].num : null;
  }

  /**
   * Map segments for one heard packet: [{a, b, dashed, from, to, relayed?}].
   * Solid = a hop our radio actually heard, or a one-hop sender -> relay leg confirmed by a neighbor report;
   * dashed = inferred.
   * A MeshCore flooded packet lists every repeater it passed (p.route, oldest first; 0 for one that couldn't be told
   * apart), so it is drawn the whole way: sender, each repeater, this radio. Only the last leg reached our radio;
   * the legs before it are marked `relayed` (heard by the repeaters, not by us).
   */
  function pathFor(p, nodes, me, isNeighbor) {
    const segs = [];
    const add = (x, y, dashed) => {
      const a = pos(nodes, x), b = pos(nodes, y);
      if (a && b && x !== y) segs.push({ a, b, dashed, from: x, to: y });
    };
    if (p.from === me) { if (p.to !== BROADCAST) add(me, p.to, true); return segs; }
    if (me == null) return segs;
    if (p.hops === 0) { add(p.from, me, false); return segs; }
    if (Array.isArray(p.route) && p.route.length) {
      const known = (n) => (n ? n : BROADCAST); // a sender or repeater that isn't known has no place on the map
      return routeSegments([known(p.from), ...p.route.map(known), me], nodes).map((s) => (s.to === me ? s : { ...s, relayed: true }));
    }
    const r = relayNode(p, nodes, me, isNeighbor);
    if (r != null && r !== p.from) {
      // With exactly one hop, the relay received it straight from the sender; a neighbor report confirms the pair.
      const confirmed = p.hops === 1 && !!isNeighbor && isNeighbor(p.from, r);
      add(p.from, r, !confirmed); add(r, me, false);
    }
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

  root.MeshPaths = { BROADCAST, NEIGHBOR_MAX_AGE_MS, SNR_GOOD, SNR_FAIR, snrQuality, bestSnr, pos, relayNode, pathFor, routeSegments, neighborCheck, neighborLinks };
})(typeof window !== "undefined" ? window : globalThis);
