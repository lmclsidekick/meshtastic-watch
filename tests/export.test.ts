// Downloads: CSV and GPX formatting (including spreadsheet-formula safety) and the download routes, including the backup.
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync, writeFileSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { csvCell, toCsv, nodesCsv, messagesCsv, packetsCsv, nodesGpx, namesFrom, exportName, nodeId } from "../src/export.js";
import { createWeb, type Web } from "../src/web.js";
import { MeshDb } from "../src/db.js";
import { MeshState, type NodeState } from "../src/state.js";

const ME = 0x7574036c, RIDGE = 0xfedcba98, T = Date.UTC(2026, 10, 30, 12, 0, 0);
const nodes = (): NodeState[] => [
  { num: ME, name: "Motomesh HomeBase", short: "MHB", lat: 47.6, lon: -122.3, lastHeard: T - 60_000, battery: 101, voltage: 4.2, fav: false },
  { num: RIDGE, name: "Ridge, \"Top\" 🏔", short: "RDG", lat: 47.66, lon: -122.2, lastHeard: T, battery: 81, snr: -7.5, hopsAway: 1, fav: true },
  { num: 7, lastHeard: 0 },                                         // nothing known
  { num: 8, name: "=HYPERLINK(\"http://x\")", lat: 0, lon: 0, lastHeard: 5 },   // 0,0: no real position
];

describe("CSV", () => {
  it("quotes commas, quotes and line breaks, and writes empty cells for missing values", () => {
    expect(csvCell('say "hi", ok')).toBe('"say ""hi"", ok"');
    expect(csvCell("two\nlines")).toBe('"two\nlines"');
    expect([csvCell(null), csvCell(undefined), csvCell(NaN), csvCell(3.5), csvCell(-7), csvCell(true), csvCell(false)])
      .toEqual(["", "", "", "3.5", "-7", "yes", "no"]);
  });

  it("keeps text a spreadsheet would run as a formula as plain text", () => {
    for (const s of ["=1+1", "+cmd", "-cmd|' /C calc'!A0", "@SUM(A1)", "\t=x"]) expect(csvCell(s).replace(/^"/, "")).toMatch(/^'/);
    expect(csvCell("-12.5")).toBe("-12.5");                         // a negative number written as text stays a number
    expect(csvCell("Ridge")).toBe("Ridge");
  });

  it("starts with a byte-order mark for Excel and uses Windows line ends", () => {
    const csv = toCsv(["a", "b"], [[1, "x"]]);
    expect(csv).toBe("﻿a,b\r\n1,x\r\n");
  });

  it("nodes: one row each, most recently heard first, with ids and names", () => {
    const rows = nodesCsv(nodes()).slice(1).trim().split("\r\n");
    expect(rows[0]).toBe("id,number,name,short name,latitude,longitude,last heard (UTC),battery %,voltage,SNR dB,hops away,favorite");
    expect(rows[1]).toBe(`!fedcba98,4275878552,"Ridge, ""Top"" 🏔",RDG,47.66,-122.2,2026-11-30T12:00:00.000Z,81,,-7.5,1,yes`);
    expect(rows[2]).toContain("!7574036c,1970537324,Motomesh HomeBase,MHB,47.6,-122.3,2026-11-30T11:59:00.000Z,101,4.2,,,no");
    expect(rows).toContainEqual("!00000007,7,,,,,,,,,,no");
    expect(rows.some((r) => r.includes(`'=HYPERLINK`))).toBe(true); // the formula-looking name is defused
  });

  it("messages: who to whom with names, channel, whether it was direct, and the text", () => {
    const name = namesFrom(new Map(nodes().map((n) => [n.num, n])));
    const csv = messagesCsv([
      { time: T, from: RIDGE, to: 0xffffffff, channel: 1, text: "Storm, coming" },
      { time: T + 1000, from: ME, to: RIDGE, channel: 0, text: "thanks" },
      { time: T + 2000, from: 0x99, to: ME, channel: 0, text: "from an unknown node" },
    ], name).slice(1).trim().split("\r\n");
    expect(csv[0]).toBe("time (UTC),from id,from,to id,to,channel,direct,text,reaction,reply to");
    expect(csv[1]).toBe(`2026-11-30T12:00:00.000Z,!fedcba98,"Ridge, ""Top"" 🏔",,everyone,1,no,"Storm, coming",no,`);
    expect(csv[2]).toBe(`2026-11-30T12:00:01.000Z,!7574036c,Motomesh HomeBase,!fedcba98,"Ridge, ""Top"" 🏔",0,yes,thanks,no,`);
    expect(csv[3]).toBe("2026-11-30T12:00:02.000Z,!00000099,,!7574036c,Motomesh HomeBase,0,yes,from an unknown node,no,");
  });

  it("packets: type, hops, relay byte, signal, MQTT", () => {
    const csv = packetsCsv([{ time: T, from: RIDGE, to: 0xffffffff, relay: 0x2c, hops: 2, port: "TELEMETRY_APP", snr: -11.25, rssi: -118, mqtt: false },
      { time: T, from: 7, to: ME, relay: null, hops: null, port: "ENCRYPTED", mqtt: true }], () => "").slice(1).trim().split("\r\n");
    expect(csv[1]).toBe("2026-11-30T12:00:00.000Z,!fedcba98,,,,telemetry,2,0x2c,-11.25,-118,no");
    expect(csv[2]).toBe("2026-11-30T12:00:00.000Z,!00000007,,!7574036c,,encrypted,,,,,yes");
  });

  it("packets: photo pieces and requests for pieces are named as such", () => {
    const row = (media?: "piece" | "ask") => ({ time: T, from: RIDGE, to: 0xffffffff, relay: null, hops: 0, port: "GRP_DATA", mqtt: false, ...(media ? { media } : {}) });
    const csv = packetsCsv([row("piece"), row("ask"), row()], () => "").slice(1).trim().split("\r\n");
    expect(csv.slice(1).map((l) => l.split(",")[5])).toEqual(["photo piece", "piece request", "grp_data"]);
  });
});

describe("GPX", () => {
  it("one waypoint per node with a real position, with escaped names and a description", () => {
    const gpx = nodesGpx(nodes());
    expect(gpx).toMatch(/^<\?xml version="1.0" encoding="UTF-8"\?>\n<gpx version="1.1"/);
    expect(gpx.match(/<wpt /g)).toHaveLength(2);                    // no position and 0,0 are left out
    expect(gpx).toContain('<wpt lat="47.6600000" lon="-122.2000000">');
    expect(gpx).toContain("<name>Ridge, &quot;Top&quot; 🏔</name>");
    expect(gpx).toContain("<desc>!fedcba98, RDG, battery 81%, 1 hop away, favorite</desc>");
    expect(gpx).toContain("<time>2026-11-30T12:00:00.000Z</time>");
    expect(gpx).toContain("<sym>Flag, Blue</sym>");
    expect(gpx.trim().endsWith("</gpx>")).toBe(true);
  });

  it("is still a valid empty file with no positions, and drops characters XML can't hold", () => {
    expect(nodesGpx([])).toContain("<gpx version=\"1.1\" creator=\"Meshtastic Watch\" xmlns=\"http://www.topografix.com/GPX/1/1\">\n</gpx>");
    expect(nodesGpx([{ num: 1, name: "bell\u0007<b>", lat: 1, lon: 2, lastHeard: 0 }])).toContain("<name>bell&lt;b&gt;</name>");
  });
});

it("names files after the radio and the day", () => {
  expect(exportName("nodes", "csv", ME, T)).toBe("meshtastic-watch-7574036c-nodes-2026-11-30.csv");
  expect(exportName("nodes", "gpx", undefined, T)).toBe("meshtastic-watch-nodes-2026-11-30.gpx");
  expect(nodeId(5)).toBe("!00000005");
});

describe("download routes", () => {
  let web: Web, base: string, db: MeshDb, state: MeshState, dir: string;
  beforeEach(async () => {
    dir = mkdtempSync(join(tmpdir(), "export-"));
    db = new MeshDb(join(dir, "radio.db"));
    db.myNode = ME;
    db.saveNodes(nodes());
    db.addMessage({ time: T, from: RIDGE, to: 0xffffffff, channel: 0, text: "hello" });
    db.addPacket({ time: T, from: RIDGE, to: 0xffffffff, relay: null, hops: 0, port: "TEXT_MESSAGE_APP", snr: 3, mqtt: false });
    state = new MeshState(() => {}, () => undefined, () => T, db);
    web = createWeb({ port: 0, state: () => state, link: () => ({ state: "connected", label: "t", attempt: 0, since: 0 }), db: () => db, now: () => T });
    await web.listen();
    base = `http://127.0.0.1:${web.port()}`;
  });
  afterEach(async () => { await web.close(); db.close(); rmSync(dir, { recursive: true, force: true }); });

  it("serves nodes, messages and packets as named attachments", async () => {
    for (const [path, type, file, has] of [
      ["nodes.csv", "text/csv", "meshtastic-watch-7574036c-nodes-2026-11-30.csv", "!fedcba98"],
      ["nodes.gpx", "application/gpx+xml", "meshtastic-watch-7574036c-nodes-2026-11-30.gpx", "<wpt"],
      ["messages.csv", "text/csv", "meshtastic-watch-7574036c-messages-2026-11-30.csv", ",hello"],
      ["packets.csv", "text/csv", "meshtastic-watch-7574036c-packets-2026-11-30.csv", ",text_message,"],
    ]) {
      const r = await fetch(`${base}/api/export/${path}`);
      expect(r.status).toBe(200);
      expect(r.headers.get("content-type")).toContain(type);
      expect(r.headers.get("content-disposition")).toBe(`attachment; filename="${file}"`);
      expect(await r.text()).toContain(has);
    }
  });

  it("downloads a backup that opens as a complete history", async () => {
    const r = await fetch(`${base}/api/export/history.db`);
    expect(r.status).toBe(200);
    expect(r.headers.get("content-disposition")).toContain('filename="meshtastic-watch-7574036c-history-2026-11-30.db"');
    const bytes = Buffer.from(await r.arrayBuffer());
    expect(bytes.subarray(0, 15).toString()).toBe("SQLite format 3");
    const copy = join(dir, "copy.db");
    writeFileSync(copy, bytes);
    const restored = new MeshDb(copy);
    expect(restored.myNode).toBe(ME);
    expect(restored.stats()).toMatchObject({ nodes: 4, messages: 1, packets: 1 });
    restored.close();
  });

  it("cleans up the temporary backup file, and two backups in a row both work", async () => {
    const tmpFiles = () => readdirSync(tmpdir()).filter((f) => f.startsWith(`meshtastic-watch-backup-${process.pid}-`));
    expect((await fetch(`${base}/api/export/history.db`)).status).toBe(200);
    expect((await fetch(`${base}/api/export/history.db`)).status).toBe(200);
    await new Promise((r) => setTimeout(r, 100));
    expect(tmpFiles()).toEqual([]);
  });

  it("nodes still download without a history database; the rest answer 503", async () => {
    const s = new MeshState(() => {}, () => undefined);
    s.touch(5, { name: "Solo" });
    const w = createWeb({ port: 0, state: () => s, link: () => ({ state: "none", label: "", attempt: 0, since: 0 }) });
    await w.listen();
    const b = `http://127.0.0.1:${w.port()}/api/export/`;
    expect(await (await fetch(b + "nodes.csv")).text()).toContain(",Solo,");
    for (const f of ["messages.csv", "packets.csv", "history.db"]) expect((await fetch(b + f)).status).toBe(503);
    await w.close();
  });
});
