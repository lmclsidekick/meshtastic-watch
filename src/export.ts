// Downloads: nodes (CSV, GPX for map apps), messages and packets (CSV). Pure functions; the routes are in web.ts.
import type { NodeState } from "./state.js";
import type { MessageRow, PacketRow } from "./db.js";

const BROADCAST = 0xffffffff;
export const nodeId = (n: number) => "!" + (n >>> 0).toString(16).padStart(8, "0");
const iso = (t: number | null | undefined) => (t ? new Date(t).toISOString() : "");

/**
 * One CSV cell. Text that a spreadsheet would treat as a formula (= + - @, or a leading tab/return) gets a leading
 * apostrophe, so a node named "=HYPERLINK(...)" stays text. Plain numbers (including negative ones) are left alone.
 */
export function csvCell(v: unknown): string {
  if (v == null) return "";
  if (typeof v === "number") return Number.isFinite(v) ? String(v) : "";
  if (typeof v === "boolean") return v ? "yes" : "no";
  let s = String(v);
  if (/^[=+\-@\t\r]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s)) s = "'" + s;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** A CSV file: a byte-order mark (so Excel reads UTF-8 names and emoji correctly), a header row, Windows line ends. */
export function toCsv(header: string[], rows: unknown[][]) {
  return "﻿" + [header, ...rows].map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n";
}

type Names = (num: number) => string;
export const namesFrom = (nodes: Map<number, NodeState>): Names => (num) => {
  if (num >>> 0 === BROADCAST) return "everyone";
  const n = nodes.get(num >>> 0);
  return n?.name || n?.short || "";
};

export function nodesCsv(nodes: Iterable<NodeState>) {
  const list = [...nodes].sort((a, b) => (b.lastHeard || 0) - (a.lastHeard || 0));
  return toCsv(
    ["id", "number", "name", "short name", "latitude", "longitude", "last heard (UTC)", "battery %", "voltage", "SNR dB", "hops away", "favorite"],
    list.map((n) => [nodeId(n.num), n.num >>> 0, n.name ?? "", n.short ?? "", n.lat ?? null, n.lon ?? null, iso(n.lastHeard),
      n.battery ?? null, n.voltage ?? null, n.snr ?? null, n.hopsAway ?? null, !!n.fav]));
}

export function messagesCsv(messages: MessageRow[], name: Names) {
  return toCsv(
    ["time (UTC)", "from id", "from", "to id", "to", "channel", "direct", "text", "reaction", "reply to"],
    messages.map((m) => [iso(m.time), nodeId(m.from), name(m.from), m.to >>> 0 === BROADCAST ? "" : nodeId(m.to), name(m.to),
      m.channel, m.to >>> 0 !== BROADCAST, m.text, !!m.reaction, m.quote?.text ?? ""]));
}

export function packetsCsv(packets: PacketRow[], name: Names) {
  return toCsv(
    ["time (UTC)", "from id", "from", "to id", "to", "type", "hops", "relay", "SNR dB", "RSSI dBm", "via MQTT"],
    packets.map((p) => [iso(p.time), nodeId(p.from), name(p.from), p.to >>> 0 === BROADCAST ? "" : nodeId(p.to), name(p.to),
      p.media === "piece" ? "photo piece" : p.media === "ask" ? "piece request" : p.port.replace(/_APP$/, "").toLowerCase(), p.hops, p.relay == null ? null : p.relay > 0xff ? nodeId(p.relay) : "0x" + p.relay.toString(16).padStart(2, "0"),
      p.snr ?? null, p.rssi ?? null, p.mqtt]));
}

const xml = (s: string) => s.replace(/[<>&"']/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&apos;" }[c]!))
  // characters XML 1.0 does not allow at all
  .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f￾￿]/g, "");

/** GPX waypoints for every node with a position (opens in Google Earth, OsmAnd, Gaia GPS, QGIS...). */
export function nodesGpx(nodes: Iterable<NodeState>, creator = "Meshtastic Watch") {
  const pts = [...nodes].filter((n) => Number.isFinite(n.lat) && Number.isFinite(n.lon) && !(n.lat === 0 && n.lon === 0));
  const wpt = (n: NodeState) => {
    const label = n.name || n.short || nodeId(n.num);
    const desc = [nodeId(n.num), n.short && n.name ? n.short : "", n.battery != null ? `battery ${Math.round(n.battery)}%` : "",
      n.hopsAway != null ? `${n.hopsAway} hop${n.hopsAway === 1 ? "" : "s"} away` : "", n.fav ? "favorite" : ""].filter(Boolean).join(", ");
    return `  <wpt lat="${n.lat!.toFixed(7)}" lon="${n.lon!.toFixed(7)}">\n` +
      (n.lastHeard ? `    <time>${iso(n.lastHeard)}</time>\n` : "") +
      `    <name>${xml(label)}</name>\n    <desc>${xml(desc)}</desc>\n    <sym>${n.fav ? "Flag, Blue" : "Radio Beacon"}</sym>\n  </wpt>`;
  };
  return `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="${xml(creator)}" xmlns="http://www.topografix.com/GPX/1/1">\n` +
    pts.map(wpt).join("\n") + (pts.length ? "\n" : "") + "</gpx>\n";
}

/** "meshtastic-watch-7574036c-nodes-2026-11-30.csv" */
export function exportName(what: string, ext: string, radio: number | undefined, now = Date.now()) {
  const day = new Date(now).toISOString().slice(0, 10);
  return `meshtastic-watch-${radio == null ? "" : (radio >>> 0).toString(16).padStart(8, "0") + "-"}${what}-${day}.${ext}`;
}
