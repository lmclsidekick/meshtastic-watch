import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { MeshDb, SCHEMA_VERSION } from "../src/db.js";
import { MeshState, environmentReading, altitude } from "../src/state.js";

const DAY = 86_400_000;
const BIG = 0xfedcba98; // node numbers above 2^31 must survive the round trip as unsigned
let db: MeshDb;
beforeEach(() => { db = new MeshDb(":memory:"); });
afterEach(() => db.close());

describe("MeshDb", () => {
  it("creates the schema", () => {
    expect(Number((db.db.prepare("PRAGMA user_version").get() as any).user_version)).toBe(SCHEMA_VERSION);
    expect(db.stats()).toMatchObject({ nodes: 0, packets: 0, messages: 0, retentionDays: 7 });
  });

  it("deletes nodes with everything saved about them, leaving other nodes alone", () => {
    db.saveNodes([{ num: BIG, lastHeard: 1 }, { num: 7, lastHeard: 1 }]);
    for (const n of [BIG, 7]) {
      db.addTelemetry({ time: 1, num: n, battery: 50 });
      db.addEnvironment({ time: 1, num: n, temperature: 20 });
      db.addPing({ time: 1, num: n, ok: true, rtt: 5 });
      db.addPacket({ time: 1, from: n, to: 0xffffffff, relay: null, hops: 0, port: "TEXT_MESSAGE_APP", mqtt: false });
      db.addMessage({ time: 1, from: n, to: 0xffffffff, channel: 0, text: "from " + n });
      db.saveAlertSettings(n, { quiet: true, quietMin: 60, back: true, battery: true, batteryPct: 20, message: true });
      db.addAlert({ time: 1, num: n, kind: "quiet", text: "q", seen: false });
    }
    db.addMessage({ time: 2, from: 7, to: BIG, channel: 0, text: "dm to big" });
    db.noteLink(BIG, 7, 1); db.noteLink(7, 9, 1);
    db.saveNeighborReport({ reporter: BIG, time: 1, interval: null, neighbors: [{ num: 7, snr: 1 }] });
    db.saveNeighborReport({ reporter: 7, time: 1, interval: null, neighbors: [{ num: BIG, snr: 1 }, { num: 9, snr: 2 }] });

    const counts = db.deleteNodes([BIG]);
    expect(counts).toMatchObject({ nodes: 1, telemetry: 1, environment: 1, pings: 1, packets: 1, messages: 2, alert_settings: 1, alerts: 1, links: 1, neighbor_reports: 1 });
    expect(db.loadNodes().map((n) => n.num)).toEqual([7]);
    expect(db.telemetryFor(BIG)).toEqual([]);
    expect(db.telemetryFor(7)).toHaveLength(1);
    expect(db.allMessages().map((m) => m.text)).toEqual(["from 7"]);
    expect(db.recentLinks(0).map((l) => [l.a, l.b])).toEqual([[7, 9]]);
    expect(db.neighborReports()).toEqual([{ reporter: 7, time: 1, interval: null, neighbors: [{ num: 9, snr: 2 }] }]);
    expect([...db.alertSettings().keys()]).toEqual([7]);
    expect(db.latestPings().map((p) => p.num)).toEqual([7]);
  });

  it("saves and loads nodes, including unsigned node numbers and favorites", () => {
    db.saveNodes([
      { num: BIG, name: "Ridge", short: "RG", lat: 47.5, lon: -122.1, snr: 4.25, lastHeard: 1000, battery: 88, voltage: 4.01, fav: true, hopsAway: 1 },
      { num: 7, lastHeard: 5 },
    ]);
    db.saveNodes([{ num: 7, name: "Valley", lastHeard: 9 }]); // update in place
    const byNum = new Map(db.loadNodes().map((n) => [n.num, n]));
    expect(byNum.get(BIG)).toEqual({ num: BIG, name: "Ridge", short: "RG", lat: 47.5, lon: -122.1, snr: 4.25, lastHeard: 1000, battery: 88, voltage: 4.01, fav: true, hopsAway: 1 });
    expect(byNum.get(7)).toEqual({ num: 7, name: "Valley", lastHeard: 9 });
  });

  it("saves and loads a node's role, hardware, channel use and air time", () => {
    db.saveNodes([{ num: 9, name: "Hill", lastHeard: 1, role: "ROUTER", hw: "HELTEC V3", channelUtil: 12.5, airUtilTx: 0.4 }]);
    expect(db.loadNodes()).toEqual([{ num: 9, name: "Hill", lastHeard: 1, role: "ROUTER", hw: "HELTEC V3", channelUtil: 12.5, airUtilTx: 0.4 }]);
  });

  it("keeps the fewest and most hops a packet's copies came through, when they differ", () => {
    const p = (pid: string, hops: number | null) => db.addPacket({ time: 100, from: 1, to: 2, relay: null, hops, port: "ADVERT", mqtt: false, pid });
    p("near", 0); db.countCopy("near", 50, 3); db.countCopy("near", 50, 1); db.countCopy("near", 50, null);
    p("far", 4); db.countCopy("far", 50, 2);
    p("same", 2); db.countCopy("same", 50, 2);
    p("nohops", null); db.countCopy("nohops", 50, null);
    p("later", null); db.countCopy("later", 50, 2);
    expect(Object.fromEntries(db.recentPackets().map((r) => [r.pid, [r.hops, r.hopsMin, r.hopsMax, r.heard]]))).toEqual({
      near: [0, 0, 3, 4], far: [4, 2, 4, 2], same: [2, undefined, undefined, 2], nohops: [null, undefined, undefined, 2], later: [null, 2, 2, 2] });
  });

  it("adds the packet hop range to a schema-18 history file, keeping its packets", () => {
    const dir = mkdtempSync(join(tmpdir(), "mw-")), file = join(dir, "old.db");
    try {
      const old = new MeshDb(file, { retentionDays: 0 });
      old.addPacket({ time: 100, from: 1, to: 2, relay: null, hops: 1, port: "ADVERT", mqtt: false, pid: "x" });
      old.db.exec("ALTER TABLE packets DROP COLUMN hops_min; ALTER TABLE packets DROP COLUMN hops_max; PRAGMA user_version = 18");
      old.close();
      const upgraded = new MeshDb(file, { retentionDays: 0 });
      upgraded.countCopy("x", 50, 3);
      expect(upgraded.recentPackets()[0]).toMatchObject({ hops: 1, hopsMin: 1, hopsMax: 3, heard: 2 });
      upgraded.close();
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });

  it("adds the new node columns to a history file from before them (schema 4), keeping its nodes", () => {
    const dir = mkdtempSync(join(tmpdir(), "nodes-v4-"));
    const file = join(dir, "old.db");
    try {
      const old = new MeshDb(file);
      old.saveNodes([{ num: 9, name: "Hill", lastHeard: 1 }]);
      for (const c of ["role", "hw", "channel_util", "air_util_tx"]) old.db.exec(`ALTER TABLE nodes DROP COLUMN ${c}`);
      old.db.exec("PRAGMA user_version = 4");
      old.close();
      const upgraded = new MeshDb(file);
      expect(Number((upgraded.db.prepare("PRAGMA user_version").get() as any).user_version)).toBe(SCHEMA_VERSION);
      expect(upgraded.loadNodes()).toEqual([{ num: 9, name: "Hill", lastHeard: 1 }]);
      upgraded.saveNodes([{ num: 9, name: "Hill", lastHeard: 2, hw: "RAK4631" }]);
      expect(upgraded.loadNodes()[0]).toMatchObject({ hw: "RAK4631" });
      upgraded.close();
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });

  it("saves and loads a node's altitude, and adds the column to a schema-5 history file", () => {
    db.saveNodes([{ num: 9, name: "Hill", lastHeard: 1, alt: 141 }]);
    expect(db.loadNodes()[0]).toMatchObject({ alt: 141 });
    const dir = mkdtempSync(join(tmpdir(), "nodes-v5-"));
    const file = join(dir, "v5.db");
    try {
      const old = new MeshDb(file);
      old.saveNodes([{ num: 9, name: "Hill", lastHeard: 1, hw: "RAK4631" }]);
      old.db.exec("ALTER TABLE nodes DROP COLUMN alt; PRAGMA user_version = 5");
      old.close();
      const upgraded = new MeshDb(file);
      expect(Number((upgraded.db.prepare("PRAGMA user_version").get() as any).user_version)).toBe(SCHEMA_VERSION);
      expect(upgraded.loadNodes()).toEqual([{ num: 9, name: "Hill", lastHeard: 1, hw: "RAK4631" }]);
      upgraded.saveNodes([{ num: 9, name: "Hill", lastHeard: 2, alt: -12 }]);
      expect(upgraded.loadNodes()[0]).toMatchObject({ alt: -12 });
      upgraded.close();
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });

  it("keeps node keys and message sender names, and upgrades a schema-6 history file", () => {
    db.setNodeKey(BIG, "ab".repeat(32));
    db.addMessage({ time: 1, from: 0, to: 0xffffffff, channel: 0, text: "hi", fromName: "Stranger" });
    expect(db.nodeKeys()).toEqual(new Map([[BIG, "ab".repeat(32)]]));
    expect(db.recentMessages()).toEqual([{ mid: 1, time: 1, from: 0, to: 0xffffffff, channel: 0, text: "hi", fromName: "Stranger" }]);
    db.deleteNodes([BIG]);
    expect(db.nodeKeys().size).toBe(0);
    const dir = mkdtempSync(join(tmpdir(), "nodes-v6-"));
    const file = join(dir, "v6.db");
    try {
      const old = new MeshDb(file);
      old.addMessage({ time: 5, from: 7, to: 8, channel: 1, text: "old" });
      old.db.exec("DROP TABLE node_keys; ALTER TABLE messages DROP COLUMN from_name; PRAGMA user_version = 6");
      old.close();
      const upgraded = new MeshDb(file);
      expect(Number((upgraded.db.prepare("PRAGMA user_version").get() as any).user_version)).toBe(SCHEMA_VERSION);
      expect(upgraded.recentMessages()).toEqual([{ mid: 1, time: 5, from: 7, to: 8, channel: 1, text: "old" }]);
      upgraded.setNodeKey(7, "cd".repeat(32));
      expect(upgraded.nodeKeys().get(7)).toBe("cd".repeat(32));
      upgraded.close();
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });

  it("keeps a MeshCore packet's sender name and counts its copies; upgrades a version 7 file", () => {
    db.addPacket({ time: 100, from: 0, to: 0xffffffff, relay: null, hops: 1, port: "GRP_TXT", mqtt: false, fromName: "Stranger", pid: "abc" });
    db.addPacket({ time: 110, from: 7, to: 0xffffffff, relay: null, hops: 0, port: "POSITION_APP", mqtt: false });
    db.countCopy("abc", 50); db.countCopy("abc", 50);
    db.countCopy("abc", 200);                                   // too long ago: not this packet
    expect(db.recentPackets()).toEqual([
      expect.objectContaining({ from: 0, port: "GRP_TXT", fromName: "Stranger", pid: "abc", heard: 3 }),
      { id: expect.any(Number), time: 110, from: 7, to: 0xffffffff, relay: null, hops: 0, port: "POSITION_APP", snr: null, rssi: null, mqtt: false },
    ]);
    const dir = mkdtempSync(join(tmpdir(), "nodes-v7-"));
    const file = join(dir, "v7.db");
    try {
      const old = new MeshDb(file);
      old.addPacket({ time: 5, from: 7, to: 8, relay: null, hops: 0, port: "ADVERT", mqtt: false });
      old.db.exec("ALTER TABLE packets DROP COLUMN from_name; ALTER TABLE packets DROP COLUMN pid; ALTER TABLE packets DROP COLUMN heard; PRAGMA user_version = 7");
      old.close();
      const upgraded = new MeshDb(file);
      expect(Number((upgraded.db.prepare("PRAGMA user_version").get() as any).user_version)).toBe(SCHEMA_VERSION);
      expect(upgraded.recentPackets()).toEqual([expect.objectContaining({ from: 7, port: "ADVERT" })]);
      expect(upgraded.recentPackets()[0]).not.toHaveProperty("heard");
      upgraded.addPacket({ time: 6, from: 0, to: 8, relay: null, hops: 0, port: "ADVERT", mqtt: false, fromName: "Car", pid: "p" });
      expect(upgraded.recentPackets()[1]).toMatchObject({ fromName: "Car", heard: 1 });
      upgraded.close();
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });

  it("keeps a MeshCore packet's route and region; upgrades a version 10 file", () => {
    db.addPacket({ time: 100, from: 7, to: 0xffffffff, relay: 0x7f000001, hops: 3, port: "GRP_TXT", mqtt: false, route: [0x9a000001, 0, 0x7f000001] });
    db.addPacket({ time: 110, from: 7, to: 0xffffffff, relay: null, hops: 0, port: "ADVERT", mqtt: false, route: [] });
    db.db.exec("INSERT INTO packets(time, from_num, to_num, hops, port, route) VALUES(120, 7, 8, 1, 'ADVERT', 'not json'), (130, 7, 8, 1, 'ADVERT', '[-1]')");
    const [a, b, bad, neg] = db.recentPackets();
    expect(a.route).toEqual([0x9a000001, 0, 0x7f000001]);
    expect(b).not.toHaveProperty("route");                      // no repeaters: nothing saved
    expect(bad).not.toHaveProperty("route");                    // unreadable: ignored
    expect(neg).not.toHaveProperty("route");
    expect(db.packetsBetween(0, 1000)[0].route).toEqual([0x9a000001, 0, 0x7f000001]); // the timeline gets it too
    const dir = mkdtempSync(join(tmpdir(), "nodes-v10-"));
    const file = join(dir, "v10.db");
    try {
      const old = new MeshDb(file);
      old.addPacket({ time: 5, from: 7, to: 8, relay: null, hops: 0, port: "ADVERT", mqtt: false });
      old.db.exec("ALTER TABLE packets DROP COLUMN route; ALTER TABLE packets DROP COLUMN region; ALTER TABLE packets DROP COLUMN radio2; PRAGMA user_version = 10");
      old.close();
      const upgraded = new MeshDb(file);
      expect(Number((upgraded.db.prepare("PRAGMA user_version").get() as any).user_version)).toBe(SCHEMA_VERSION);
      upgraded.addPacket({ time: 6, from: 7, to: 8, relay: null, hops: 1, port: "ADVERT", mqtt: false, route: [9], region: "sea" });
      upgraded.addPacket({ time: 7, from: 7, to: 8, relay: null, hops: 1, port: "ADVERT", mqtt: false, region: "", radio2: true });
      expect(upgraded.recentPackets().map((p) => p.route)).toEqual([undefined, [9], undefined]);
      expect(upgraded.recentPackets().map((p) => p.region)).toEqual([undefined, "sea", ""]);  // "": a region not known here
      expect(upgraded.recentPackets().map((p) => p.radio2)).toEqual([undefined, undefined, true]); // MediaMesh: heard on radio2
      upgraded.close();
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });

  it("counts how often each radio heard a link, and upgrades a schema-14 file whose links don't say", () => {
    const dir = mkdtempSync(join(tmpdir(), "nodes-v14-"));
    const file = join(dir, "v14.db");
    try {
      const old = new MeshDb(file);
      old.noteLink(1, 2, 10);
      old.db.exec("ALTER TABLE links DROP COLUMN heard1; ALTER TABLE links DROP COLUMN heard2; ALTER TABLE nodes DROP COLUMN mm; PRAGMA user_version = 14");
      old.close();
      const upgraded = new MeshDb(file);
      expect(Number((upgraded.db.prepare("PRAGMA user_version").get() as any).user_version)).toBe(SCHEMA_VERSION);
      expect(upgraded.recentLinks(0)).toEqual([{ a: 1, b: 2, count: 1, last: 10, snr: null }]);   // not known which radio
      upgraded.noteLink(2, 1, 11, null, true);
      upgraded.noteLink(3, 1, 12, null, false);
      expect(upgraded.recentLinks(0)).toEqual([{ a: 1, b: 2, count: 2, last: 11, snr: null, heard2: 1 },
        { a: 1, b: 3, count: 1, last: 12, snr: null, heard1: 1 }]);
      upgraded.saveNodes([{ num: 5, lastHeard: 1, mm: 99 }, { num: 6, lastHeard: 1 }]);
      expect(upgraded.loadNodes().map((n) => n.mm)).toEqual([99, undefined]);
      upgraded.close();
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });

  it("keeps replies and reactions with the message they answer, and upgrades a schema-8 history file", () => {
    const B = 0xffffffff;
    const a = db.addMessage({ time: 1, from: 7, to: B, channel: 2, text: "Trail is muddy", pktId: 0xfeedbeef });
    const b = db.addMessage({ time: 2, from: 0, to: B, channel: 2, text: "how muddy?", fromName: "Stranger", replyTo: a });
    db.addMessage({ time: 3, from: 9, to: B, channel: 2, text: "👍", replyTo: a, reaction: true });
    db.addMessage({ time: 4, from: 7, to: 42, text: "boots", channel: 0, replyTo: b });
    expect(db.recentMessages().slice(1)).toEqual([
      { mid: b, time: 2, from: 0, to: B, channel: 2, text: "how muddy?", fromName: "Stranger", replyTo: a, quote: { from: 7, text: "Trail is muddy" } },
      { mid: 3, time: 3, from: 9, to: B, channel: 2, text: "👍", replyTo: a, reaction: true, quote: { from: 7, text: "Trail is muddy" } },
      { mid: 4, time: 4, from: 7, to: 42, channel: 0, text: "boots", replyTo: b, quote: { from: 0, fromName: "Stranger", text: "how muddy?" } },
    ]);
    expect(db.searchMessages("boots")[0].quote).toEqual({ from: 0, fromName: "Stranger", text: "how muddy?" });
    expect(db.messageByPktId(0xfeedbeef)).toMatchObject({ mid: a, pktId: 0xfeedbeef });
    expect(db.messageByPktId(1)).toBeUndefined();
    // the newest message (not a reaction) by someone in a conversation
    expect(db.lastMessageBy({ from: 7 }, { channel: 2 }, 0)?.mid).toBe(a);
    expect(db.lastMessageBy({ fromName: "Stranger" }, { channel: 2 }, 0)?.mid).toBe(b);
    expect(db.lastMessageBy({ from: 9 }, { channel: 2 }, 0)).toBeUndefined();          // only reacted
    expect(db.lastMessageBy({ from: 7 }, { peer: 7, me: 42 }, 0)?.text).toBe("boots");
    expect(db.lastMessageBy({ from: 7 }, { channel: 2 }, 2)).toBeUndefined();           // too old
    const dir = mkdtempSync(join(tmpdir(), "nodes-v8-"));
    const file = join(dir, "v8.db");
    try {
      const old = new MeshDb(file);
      old.addMessage({ time: 5, from: 7, to: 8, channel: 1, text: "old" });
      old.db.exec("DROP INDEX messages_pkt; ALTER TABLE messages DROP COLUMN pkt_id; ALTER TABLE messages DROP COLUMN reply_to; ALTER TABLE messages DROP COLUMN reaction; PRAGMA user_version = 8");
      old.close();
      const upgraded = new MeshDb(file);
      expect(Number((upgraded.db.prepare("PRAGMA user_version").get() as any).user_version)).toBe(SCHEMA_VERSION);
      const reply = upgraded.addMessage({ time: 6, from: 8, to: 7, channel: 0, text: "new", replyTo: 1 });
      expect(upgraded.message(reply)).toMatchObject({ replyTo: 1, quote: { from: 7, text: "old" } });
      upgraded.close();
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });

  it("remembers this radio's node number", () => {
    expect(db.myNode).toBeUndefined();
    db.myNode = BIG;
    expect(db.myNode).toBe(BIG);
  });

  it("returns the newest packets and messages, oldest first", () => {
    for (let i = 1; i <= 5; i++) {
      db.addPacket({ time: i * 10, from: BIG, to: 0xffffffff, relay: i === 3 ? 0x2c : null, hops: i % 2, port: "POSITION_APP", snr: i, mqtt: i === 4 });
      db.addMessage({ time: i * 10, from: 1, to: 0xffffffff, channel: 0, text: `m${i}` });
    }
    const pk = db.recentPackets(3);
    expect(pk.map((p) => p.time)).toEqual([30, 40, 50]);
    expect(pk[0]).toMatchObject({ from: BIG, to: 0xffffffff, relay: 0x2c, hops: 1, port: "POSITION_APP", snr: 3, mqtt: false });
    expect(pk[1].mqtt).toBe(true);
    expect(db.recentMessages(2).map((m) => m.text)).toEqual(["m4", "m5"]);
    expect(db.packetsBetween(20, 40).map((p) => p.time)).toEqual([20, 30, 40]);
  });

  it("returns the newest messages of each conversation, and the ones before a given message", () => {
    const B = 0xffffffff;
    for (let i = 1; i <= 5; i++) db.addMessage({ time: i * 10, from: 1, to: B, channel: 0, text: `a${i}` });
    db.addMessage({ time: 5, from: 1, to: B, channel: 3, text: "quiet" });
    db.addMessage({ time: 6, from: 1, to: 2, channel: 0, text: "dm1" });
    db.addMessage({ time: 7, from: 2, to: 1, channel: 0, text: "dm2" });
    db.addMessage({ time: 8, from: 3, to: 1, channel: 2, text: "dm3" });
    expect(db.recentByConversation(2).map((m) => m.text)).toEqual(["quiet", "dm2", "dm3", "a4", "a5"]);   // the busy channel doesn't crowd out the rest
    const a4 = db.recentByConversation(2).find((m) => m.text === "a4")!;
    expect(db.messagesBefore(0, { time: a4.time, id: a4.mid! }, 2).map((m) => m.text)).toEqual(["a2", "a3"]);
    expect(db.messagesBefore("direct", { time: 8, id: 0 }, 9).map((m) => m.text)).toEqual(["dm1", "dm2"]);
    db.addMessage({ time: 40, from: 1, to: B, channel: 0, text: "same time" });                           // told apart by id
    const same = db.recentByConversation(9).find((m) => m.text === "same time")!;
    expect(db.messagesBefore(0, { time: 40, id: same.mid! }, 1).map((m) => m.text)).toEqual(["a4"]);
  });

  it("counts heard links regardless of direction and keeps the latest time", () => {
    db.noteLink(5, 9, 100, 3.5);
    db.noteLink(9, 5, 300, null);   // same link, other direction, no SNR: keeps the old SNR
    db.noteLink(9, 5, 200, -2);
    db.noteLink(4, 4, 100);         // self-links are ignored
    expect(db.recentLinks(0)).toEqual([{ a: 5, b: 9, count: 3, last: 300, snr: -2, heard1: 3 }]);
    expect(db.recentLinks(301)).toEqual([]);
  });

  it("keeps the latest ping result per node", () => {
    db.addPing({ time: 1, num: 9, ok: false, error: "No response" });
    db.addPing({ time: 2, num: 9, ok: true, rtt: 4200, route: [3], routeBack: [], snrTowards: [6, null], snrBack: [2] });
    db.addPing({ time: 3, num: 8, ok: false, error: "No route to node" });
    expect(db.latestPings()).toEqual([
      { time: 2, num: 9, ok: true, rtt: 4200, error: null, route: [3], routeBack: [], snrTowards: [6, null], snrBack: [2] },
      { time: 3, num: 8, ok: false, rtt: null, error: "No route to node", route: undefined, routeBack: undefined, snrTowards: undefined, snrBack: undefined },
    ]);
  });

  it("stores telemetry per node", () => {
    db.addTelemetry({ time: 10, num: 5, battery: 90, voltage: 4.1, channelUtil: 12.5, airUtilTx: 1.2, uptime: 3600 });
    db.addTelemetry({ time: 20, num: 5, battery: 89 });
    db.addTelemetry({ time: 20, num: 6, battery: 50 });
    expect(db.telemetryFor(5)).toEqual([
      { time: 10, num: 5, battery: 90, voltage: 4.1, channelUtil: 12.5, airUtilTx: 1.2, uptime: 3600 },
      { time: 20, num: 5, battery: 89, voltage: null, channelUtil: null, airUtilTx: null, uptime: null },
    ]);
    expect(db.telemetryFor(5, 15)).toHaveLength(1);
  });

  it("keeps each node's latest neighbor report, replacing the previous one", () => {
    db.saveNeighborReport({ reporter: BIG, time: 100, interval: 10800, neighbors: [{ num: 1, snr: 4.5 }, { num: 2, snr: null }] });
    db.saveNeighborReport({ reporter: 7, time: 150, interval: null, neighbors: [] });
    db.saveNeighborReport({ reporter: BIG, time: 200, interval: 10800, neighbors: [{ num: 3, snr: -1 }] }); // replaces
    expect(db.neighborReports()).toEqual([
      { reporter: 7, time: 150, interval: null, neighbors: [] },
      { reporter: BIG, time: 200, interval: 10800, neighbors: [{ num: 3, snr: -1 }] },
    ]);
    expect(db.neighborReports(160).map((r) => r.reporter)).toEqual([BIG]);
    expect(db.stats().neighborReports).toBe(2);
  });

  it("upgrades a version 1 database in place", () => {
    db.db.exec("DROP TABLE neighbors; DROP TABLE neighbor_reports; PRAGMA user_version = 1;");
    db.saveNodes([{ num: 5, name: "kept", lastHeard: 1 }]);
    const dir = mkdtempSync(join(tmpdir(), "mesh-db-"));
    const path = join(dir, "v1.db");
    try {
      db.db.exec(`VACUUM INTO '${path}'`);
      const upgraded = new MeshDb(path);
      expect(Number((upgraded.db.prepare("PRAGMA user_version").get() as any).user_version)).toBe(SCHEMA_VERSION);
      expect(upgraded.loadNodes()[0].name).toBe("kept");
      upgraded.saveNeighborReport({ reporter: 5, time: 1, interval: null, neighbors: [{ num: 6, snr: 2 }] });
      expect(upgraded.neighborReports()).toHaveLength(1);
      upgraded.close();
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });

  it("prunes packets and telemetry past the retention window, keeps everything else", () => {
    const now = 100 * DAY;
    db.addPacket({ time: now - 8 * DAY, from: 1, to: 2, relay: null, hops: 0, port: "X", mqtt: false });
    db.addPacket({ time: now - 1 * DAY, from: 1, to: 2, relay: null, hops: 0, port: "X", mqtt: false });
    db.addTelemetry({ time: now - 8 * DAY, num: 1, battery: 1 });
    db.addMessage({ time: now - 30 * DAY, from: 1, to: 2, channel: 0, text: "old but kept" });
    db.saveNodes([{ num: 1, lastHeard: now - 30 * DAY }]);
    expect(db.prune(now)).toBe(2);
    expect(db.stats()).toMatchObject({ packets: 1, telemetry: 0, messages: 1, nodes: 1 });
  });

  it("persists to a file across reopen", () => {
    const dir = mkdtempSync(join(tmpdir(), "mesh-db-"));
    const path = join(dir, "sub", "mesh.db"); // the folder is created on demand
    try {
      const a = new MeshDb(path);
      a.saveNodes([{ num: BIG, name: "Ridge", lastHeard: 1 }]); a.myNode = BIG; a.close();
      const b = new MeshDb(path, { retentionDays: 3 });
      expect(b.loadNodes()[0].name).toBe("Ridge");
      expect(b.myNode).toBe(BIG);
      expect(b.retentionDays).toBe(3);
      b.close();
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
});

// ---- MeshState + MeshDb: what survives a restart ----

function fakeDevice() {
  const handlers = new Map<string, ((x: any) => void)[]>();
  const events = new Proxy({}, { get: (_t, name: string) => ({ subscribe: (fn: any) => { handlers.set(name, [...(handlers.get(name) ?? []), fn]); } }) });
  return {
    events, traceRoute: vi.fn(() => new Promise<number>(() => {})), sendPacket: vi.fn(async () => 1), sendText: vi.fn(async () => 1),
    emit: (name: string, payload: any) => (handlers.get(name) ?? []).forEach((fn) => fn(payload)),
  };
}

describe("searchMessages", () => {
  const msg = (time: number, from: number, text: string, to = 0xffffffff, channel = 0) => db.addMessage({ time, from, to, channel, text });
  beforeEach(() => {
    db.saveNodes([{ num: BIG, name: "Ridge Top", short: "RDG", lastHeard: 1 }, { num: 7, name: "Valley", lastHeard: 1 }]);
    msg(1, 7, "Storm coming in from the west");
    msg(2, BIG, "all quiet up here");
    msg(3, 7, "STORM passed, 100% sure", 99, 2);
    msg(4, 7, "1000 sure?");
  });

  it("finds text anywhere in a message, ignoring case, newest first, from every channel and DMs", () => {
    expect(db.searchMessages("storm").map((m) => m.time)).toEqual([3, 1]);
    expect(db.searchMessages("storm")[0]).toEqual({ mid: 3, time: 3, from: 7, to: 99, channel: 2, text: "STORM passed, 100% sure" });
  });

  it("finds messages by the name of the node that sent them", () => {
    expect(db.searchMessages("ridge").map((m) => m.text)).toEqual(["all quiet up here"]);
    expect(db.searchMessages("RDG").map((m) => m.time)).toEqual([2]);       // short name
    expect(db.searchMessages("valley").map((m) => m.time)).toEqual([4, 3, 1]);
  });

  it("matches % and _ literally, not as wildcards", () => {
    expect(db.searchMessages("100%").map((m) => m.time)).toEqual([3]);      // not "1000 sure?"
    expect(db.searchMessages("%").map((m) => m.time)).toEqual([3]);
    expect(db.searchMessages("_")).toEqual([]);
    expect(db.searchMessages("a\\b")).toEqual([]);
    expect(db.searchMessages("it's \"x\"")).toEqual([]);                    // quotes are just text
  });

  it("limits the number of results and returns none for no match", () => {
    expect(db.searchMessages("valley", 2).map((m) => m.time)).toEqual([4, 3]);
    expect(db.searchMessages("nothing like this")).toEqual([]);
  });
});

describe("environment (sensor) telemetry", () => {
  it("stores readings per node, returns them oldest first from a start time, and keeps missing values as null", () => {
    db.addEnvironment({ time: 300, num: BIG, temperature: 21.5, humidity: 40, pressure: 1012.5, gasResistance: 12.3 });
    db.addEnvironment({ time: 100, num: BIG, temperature: -3.25 });
    db.addEnvironment({ time: 200, num: 7, humidity: 55 });
    expect(db.environmentFor(BIG).map((r) => r.time)).toEqual([100, 300]);
    expect(db.environmentFor(BIG)[0]).toEqual({ time: 100, num: BIG, temperature: -3.25, humidity: null, pressure: null, gasResistance: null });
    expect(db.environmentFor(BIG, 200).map((r) => r.time)).toEqual([300]);
    expect(db.environmentFor(7)).toEqual([{ time: 200, num: 7, temperature: null, humidity: 55, pressure: null, gasResistance: null }]);
    expect(db.stats().environment).toBe(3);
  });

  it("is pruned with the other telemetry after the retention window", () => {
    db.addEnvironment({ time: 1 * DAY, num: 7, temperature: 10 });
    db.addEnvironment({ time: 9 * DAY, num: 7, temperature: 11 });
    db.prune(10 * DAY);                                  // 7-day window: the day-1 reading goes
    expect(db.environmentFor(7).map((r) => r.temperature)).toEqual([11]);
  });

  it("adds the table when opening a database from before it existed (schema 3)", () => {
    const dir = mkdtempSync(join(tmpdir(), "env-"));
    const file = join(dir, "old.db");
    try {
      const old = new MeshDb(file);
      old.setMeta("keep", "me");
      old.db.exec("DROP TABLE environment; PRAGMA user_version = 3;");
      old.close();
      const upgraded = new MeshDb(file);
      expect(Number((upgraded.db.prepare("PRAGMA user_version").get() as any).user_version)).toBe(SCHEMA_VERSION);
      expect(upgraded.getMeta("keep")).toBe("me");       // existing data untouched
      upgraded.addEnvironment({ time: 1, num: 7, temperature: 5 });
      expect(upgraded.environmentFor(7)).toHaveLength(1);
      upgraded.close();
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
});

describe("environmentReading", () => {
  it("keeps real readings, rounded", () => {
    expect(environmentReading({ temperature: 21.456, relativeHumidity: 40.004, barometricPressure: 1013.249, gasResistance: 12.346 }))
      .toEqual({ temperature: 21.46, humidity: 40, pressure: 1013.25, gasResistance: 12.35 });
  });
  it("treats 0 as 'no sensor' for humidity, pressure and gas, so a temperature-only node is just a temperature", () => {
    expect(environmentReading({ temperature: 18.5, relativeHumidity: 0, barometricPressure: 0, gasResistance: 0 }))
      .toEqual({ temperature: 18.5, humidity: null, pressure: null, gasResistance: null });
  });
  it("only accepts exactly 0 °C when another sensor reported with it", () => {
    expect(environmentReading({ temperature: 0 })).toBeNull();                              // an empty packet
    expect(environmentReading({ temperature: 0, relativeHumidity: 80 })).toMatchObject({ temperature: 0, humidity: 80 });
  });
  it("drops impossible values from a faulty sensor, and a packet with nothing usable", () => {
    expect(environmentReading({ temperature: 999, relativeHumidity: 250, barometricPressure: 5, gasResistance: -1 })).toBeNull();
    expect(environmentReading({ temperature: NaN, relativeHumidity: Infinity })).toBeNull();
    expect(environmentReading({ temperature: 20, relativeHumidity: 250 })).toMatchObject({ temperature: 20, humidity: null });
    expect(environmentReading({})).toBeNull();
  });
});

describe("MeshState with history", () => {
  const ME = 0x11111111, A = 0x222222aa, R = 0x333333bb;
  let now: number;
  let dev: ReturnType<typeof fakeDevice>;
  let state: MeshState;
  beforeEach(() => {
    now = 50 * DAY;
    dev = fakeDevice();
    state = new MeshState(() => {}, () => dev as any, () => now, db);
    state.attach(dev as any);
    dev.emit("onMyNodeInfo", { myNodeNum: ME });
    for (const [num, lat] of [[ME, 47], [A, 47.1], [R, 47.2]]) {
      dev.emit("onNodeInfoPacket", { num, user: { longName: `n${num}` }, position: { latitudeI: lat * 1e7, longitudeI: -122 * 1e7 } });
    }
  });

  it("restores nodes and this radio after a restart", () => {
    state.flush();
    const restarted = new MeshState(() => {}, () => undefined, () => now, db);
    expect(restarted.myNode).toBe(ME);
    expect([...restarted.nodes.keys()].sort()).toEqual([ME, A, R].sort());
    expect(restarted.nodes.get(A)).toMatchObject({ name: `n${A}`, lat: 47.1 });
  });

  it("writes node changes in batches, not per packet", () => {
    expect(db.stats().nodes).toBe(0); // not flushed yet
    state.flush();
    expect(db.stats().nodes).toBe(3);
  });

  it("stores packets and the hop our radio heard", () => {
    const pkt = (extra: any) => ({ from: A, to: 0xffffffff, rxSnr: 5.5, payloadVariant: { case: "encrypted" }, ...extra });
    dev.emit("onMeshPacket", pkt({ hopStart: 3, hopLimit: 3 }));                   // direct: A -> me
    dev.emit("onMeshPacket", pkt({ hopStart: 3, hopLimit: 2, relayNode: 0xbb }));  // relayed via R: R -> me
    dev.emit("onMeshPacket", pkt({ hopStart: 3, hopLimit: 1, relayNode: 0x99 }));  // unknown relay: no link
    dev.emit("onMeshPacket", pkt({ hopStart: 3, hopLimit: 3, viaMqtt: true }));    // MQTT: not a radio hop
    expect(db.stats().packets).toBe(4);
    const links = db.recentLinks(0).map((l) => [l.a, l.b, l.count, l.snr]);
    expect(links).toEqual(expect.arrayContaining([[ME, A, 1, 5.5], [ME, R, 1, 5.5]]));
    expect(links).toHaveLength(2);
  });

  it("stores messages, telemetry and ping results, and serves them in the snapshot", () => {
    dev.emit("onMessagePacket", { from: A, to: 0xffffffff, channel: 0, data: "hello" });
    dev.emit("onTelemetryPacket", { from: A, data: { variant: { case: "deviceMetrics", value: { batteryLevel: 77, voltage: 3.987, channelUtilization: 9.5 } } } });
    dev.emit("onTelemetryPacket", { from: A, data: { variant: { case: "environmentMetrics", value: { temperature: 20, relativeHumidity: 41.256, barometricPressure: 1013.2 } } } }); // sensor table, not device telemetry
    state.ping(A);
    now += 3000;
    dev.emit("onTraceRoutePacket", { from: A, data: { route: [], routeBack: [], snrTowards: [24], snrBack: [8] } });

    expect(state.nodes.get(A)).toMatchObject({ battery: 77, voltage: 3.99 });
    expect(db.telemetryFor(A)).toHaveLength(1);
    expect(db.environmentFor(A)).toEqual([{ time: now - 3000, num: A, temperature: 20, humidity: 41.26, pressure: 1013.2, gasResistance: null }]);
    const snap: any = state.snapshot();
    expect(snap.messages).toEqual([{ type: "text", mid: 1, time: now - 3000, from: A, to: 0xffffffff, channel: 0, text: "hello" }]);
    expect(snap.pings).toEqual([expect.objectContaining({ num: A, ok: true, rtt: 3000, snrTowards: [6] })]);
    expect(snap).toHaveProperty("packets");
    expect(snap).toHaveProperty("links");
  });

  it("keeps a node's altitude from its node info and position packets (0 means not set)", () => {
    const s = new MeshState(() => {}, () => dev as any, () => now, db);
    s.attach(dev as any);
    dev.emit("onNodeInfoPacket", { num: A, user: { longName: "Alpha" }, position: { latitudeI: 47.1e7, longitudeI: -122.1e7, altitude: 141 } });
    expect(s.nodes.get(A)!.alt).toBe(141);
    dev.emit("onPositionPacket", { from: A, data: { latitudeI: 47.11e7, longitudeI: -122.1e7, altitude: 0 } });       // not set: keep 141
    expect(s.nodes.get(A)).toMatchObject({ lat: 47.11, alt: 141 });
    dev.emit("onPositionPacket", { from: A, data: { latitudeI: 47.12e7, longitudeI: -122.1e7, altitude: 88.6 } });
    expect(s.nodes.get(A)!.alt).toBe(89);
    dev.emit("onPositionPacket", { from: A, data: { latitudeI: 47.12e7, longitudeI: -122.1e7, altitude: 99999 } });  // impossible: ignored
    expect(s.nodes.get(A)!.alt).toBe(89);
    expect(altitude(-30)).toBe(-30);                                                                                 // below sea level is fine
    expect([altitude(0), altitude(undefined), altitude(NaN), altitude(-600)]).toEqual([undefined, undefined, undefined, undefined]);
  });

  it("keeps each node's role and hardware, channel use and air time, and this radio's firmware", () => {
    const out: any[] = [];
    const s = new MeshState((m) => out.push(m), () => dev as any, () => now, db);
    s.attach(dev as any);
    dev.emit("onMyNodeInfo", { myNodeNum: ME });
    dev.emit("onNodeInfoPacket", { num: A, user: { longName: "Alpha", shortName: "ALP", hwModel: 43, role: 2 } });    // HELTEC_V3, ROUTER
    dev.emit("onNodeInfoPacket", { num: R, user: { longName: "Relay", shortName: "RLY", hwModel: 0, role: 0 } });     // model unset
    dev.emit("onNodeInfoPacket", { num: 0x77, snr: 3 });                                                              // no user at all
    dev.emit("onTelemetryPacket", { from: A, data: { variant: { case: "deviceMetrics", value: { channelUtilization: 12.345, airUtilTx: 0.42 } } } });
    dev.emit("onTelemetryPacket", { from: R, data: { variant: { case: "deviceMetrics", value: { channelUtilization: 250, airUtilTx: NaN } } } }); // nonsense: ignored
    expect(s.nodes.get(A)).toMatchObject({ role: "ROUTER", hw: "HELTEC V3", channelUtil: 12.3, airUtilTx: 0.4 });
    expect(s.nodes.get(R)).toMatchObject({ role: "CLIENT" });
    expect(s.nodes.get(R)!.hw).toBeUndefined();
    expect(s.nodes.get(R)!.channelUtil).toBeUndefined();
    expect(s.nodes.get(0x77)!.role).toBeUndefined();

    dev.emit("onNodeInfoPacket", { num: ME, user: { longName: "Home", shortName: "HOME" } });
    dev.emit("onDeviceMetadataPacket", { data: { firmwareVersion: "2.7.26.54e0d8d", hwModel: 9, role: 0 } });          // RAK4631
    expect(s.firmware).toBe("2.7.26.54e0d8d");
    expect(out).toContainEqual({ type: "firmware", firmware: "2.7.26.54e0d8d" });
    expect(s.nodes.get(ME)).toMatchObject({ hw: "RAK4631", role: "CLIENT" });
    expect((s.snapshot() as any).firmware).toBe("2.7.26.54e0d8d");
    s.flush();
    const restarted = new MeshState(() => {}, () => undefined, () => now, db);
    expect(restarted.firmware).toBe("2.7.26.54e0d8d");                                                                // kept in history
    expect(restarted.nodes.get(A)).toMatchObject({ role: "ROUTER", hw: "HELTEC V3", channelUtil: 12.3 });
  });

  it("feeds this radio's channel use and every message to the alerts", async () => {
    const { AlertMonitor } = await import("../src/alerts.js");
    const out: any[] = [];
    state.alerts = new AlertMonitor({ emit: (m) => out.push(m), now: () => now, db, myNode: () => state.myNode,
      nodes: () => state.nodes.values(), node: (n) => state.nodes.get(n), listeningSince: () => now });
    state.alerts.setRadioAlerts({ keywords: ["storm"] });
    dev.emit("onTelemetryPacket", { from: ME, data: { variant: { case: "deviceMetrics", value: { channelUtilization: 33.3 } } } });
    dev.emit("onTelemetryPacket", { from: A, data: { variant: { case: "deviceMetrics", value: { channelUtilization: 80 } } } }); // not this radio
    dev.emit("onMessagePacket", { from: A, to: 0xffffffff, channel: 2, data: "storm coming" });
    expect(out.filter((m) => m.type === "alert").map((m) => `${m.alert.kind}: ${m.alert.text}`)).toEqual([
      "channel: The mesh is busy: channel use on your radio is 33% (above 25%), so messages may be delayed or lost",
      `keyword: “storm” on channel 2 from n${A}: storm coming`]);
  });

  it("stores neighbor reports, sends them to the page and restores them after a restart", () => {
    const out: any[] = [];
    const s2 = new MeshState((m) => out.push(m), () => dev as any, () => now, db);
    s2.attach(dev as any);
    dev.emit("onNeighborInfoPacket", { from: A, data: { nodeId: A, nodeBroadcastIntervalSecs: 10800,
      neighbors: [{ nodeId: R, snr: 6.25 }, { nodeId: A, snr: 1 }, { nodeId: 0, snr: 1 }] } }); // self and 0 are dropped
    expect(out.find((m) => m.type === "neighbors")).toEqual({ type: "neighbors", reporter: A, time: now, interval: 10800, neighbors: [{ num: R, snr: 6.25 }] });
    expect(s2.isNeighbor(R, A)).toBe(true);
    const restarted = new MeshState(() => {}, () => undefined, () => now, db);
    expect(restarted.isNeighbor(A, R)).toBe(true);
    expect((restarted.snapshot() as any).neighbors).toEqual([{ reporter: A, time: now, interval: 10800, neighbors: [{ num: R, snr: 6.25 }] }]);
  });

  it("uses neighbor reports to pick the relay for the heard-hop link", () => {
    const R2 = 0x444444bb; // also ends in 0xbb, heard more recently than R
    dev.emit("onNodeInfoPacket", { num: R2, user: { longName: "twin" }, position: { latitudeI: 48 * 1e7, longitudeI: -121 * 1e7 } });
    now += 1000;
    dev.emit("onMeshPacket", { from: R2, to: 0xffffffff, rxSnr: 1, hopStart: 3, hopLimit: 3, payloadVariant: { case: "encrypted" } }); // R2 most recent
    dev.emit("onNeighborInfoPacket", { from: R, data: { nodeId: R, neighbors: [{ nodeId: A, snr: 3 }] } });                       // R hears A
    dev.emit("onMeshPacket", { from: A, to: 0xffffffff, rxSnr: 2, hopStart: 3, hopLimit: 2, relayNode: 0xbb, payloadVariant: { case: "encrypted" } });
    const pairs = db.recentLinks(0).map((l) => [l.a, l.b].sort().join("-"));
    expect(pairs).toContain([ME, R].sort().join("-"));      // relayed by R (the neighbor), not R2
  });

  it("remembers channel names across a restart (so tabs have names while the radio is offline)", () => {
    dev.emit("onChannelPacket", { index: 0, role: 1, settings: {} });
    dev.emit("onChannelPacket", { index: 1, role: 2, settings: { name: "Family" } });
    dev.emit("onConfigPacket", { payloadVariant: { case: "lora", value: { usePreset: true, modemPreset: 0 } } });
    const restarted = new MeshState(() => {}, () => undefined, () => now, db);
    expect(restarted.channels().map((c) => c.name)).toEqual(["LongFast", "Family"]);
  });

  it("does not record refused pings (cooldown) as results", () => {
    state.ping(A);
    state.ping(R); // refused: cooldown
    expect(db.stats().pings).toBe(0);
  });
});
