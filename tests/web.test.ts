// HTTP history API against a real server on a random port with an in-memory database.
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createWeb, API_LIMITS, type Web } from "../src/web.js";
import { MeshDb } from "../src/db.js";
import { MeshState } from "../src/state.js";

const HOUR = 3_600_000, NOW = 1_800_000_000_000, BIG = 0xfedcba98;
let db: MeshDb, web: Web, base: string;
const get = async (path: string) => { const r = await fetch(base + path); return { status: r.status, body: await r.json() as any }; };

beforeEach(async () => {
  db = new MeshDb(":memory:");
  const state = new MeshState(() => {}, () => undefined, () => NOW, db);
  web = createWeb({ port: 0, state: () => state, link: () => ({ state: "connected", label: "t", attempt: 0, since: 0 }), db: () => db, now: () => NOW });
  await web.listen();
  base = `http://127.0.0.1:${web.port()}`;
  // 3 packets from BIG in the last 2 hours (two direct with SNR), 1 from node 5 a day and a half ago
  db.addPacket({ time: NOW - 90 * 60_000, from: BIG, to: 0xffffffff, relay: null, hops: 0, port: "POSITION_APP", snr: 4, mqtt: false });
  db.addPacket({ time: NOW - 80 * 60_000, from: BIG, to: 0xffffffff, relay: null, hops: 0, port: "TELEMETRY_APP", snr: -2, mqtt: false });
  db.addPacket({ time: NOW - 10 * 60_000, from: BIG, to: 0xffffffff, relay: 0x2c, hops: 2, port: "TEXT_MESSAGE_APP", snr: -11, mqtt: false });
  db.addPacket({ time: NOW - 36 * HOUR, from: 5, to: 0xffffffff, relay: null, hops: 0, port: "NODEINFO_APP", snr: 1, mqtt: false });
  db.addTelemetry({ time: NOW - 30 * 60_000, num: BIG, battery: 81, voltage: 3.95, channelUtil: 7.5, airUtilTx: 0.4, uptime: 1000 });
});
afterEach(async () => { await web.close(); db.close(); });

describe("GET /api/packets", () => {
  it("defaults to the last 24 hours, oldest first", async () => {
    const { status, body } = await get("/api/packets");
    expect(status).toBe(200);
    expect(body).toMatchObject({ from: NOW - 24 * HOUR, to: NOW, truncated: false });
    expect(body.packets.map((p: any) => p.port)).toEqual(["POSITION_APP", "TELEMETRY_APP", "TEXT_MESSAGE_APP"]);
    expect(body.packets[0].from).toBe(BIG);
  });
  it("honours from/to and reports truncation", async () => {
    expect((await get(`/api/packets?from=${NOW - 48 * HOUR}&to=${NOW}`)).body.packets).toHaveLength(4);
    const { body } = await get("/api/packets?limit=2");
    expect(body.packets).toHaveLength(2);
    expect(body.truncated).toBe(true);
  });
  it("rejects bad input", async () => {
    expect((await get("/api/packets?from=abc")).status).toBe(400);
    expect((await get(`/api/packets?from=${NOW}&to=${NOW - 1}`)).body.error).toMatch(/before/);
    expect((await get(`/api/packets?from=0&to=${NOW}`)).body.error).toMatch(/31 days/);
    expect((await get("/api/packets?limit=0")).status).toBe(400);
  });
});

describe("GET /api/histogram", () => {
  it("counts packets per bucket", async () => {
    const { body } = await get(`/api/histogram?bucket=${HOUR}`);
    expect(body.bucket).toBe(HOUR);
    expect(body.buckets.reduce((s: number, b: any) => s + b.count, 0)).toBe(3);
    expect(body.buckets).toEqual([{ t: NOW - 2 * HOUR, count: 2 }, { t: NOW - HOUR, count: 1 }]);
  });
  it("rejects tiny buckets and too many buckets", async () => {
    expect((await get("/api/histogram?bucket=1000")).status).toBe(400);
    expect((await get(`/api/histogram?from=${NOW - 30 * 24 * HOUR}&bucket=60000`)).body.error).toMatch(/too many buckets/);
    expect(API_LIMITS.maxBuckets).toBeGreaterThan(96); // a day at 15 min fits
  });
});

describe("GET /api/nodes/:num/history", () => {
  it("returns telemetry and hourly activity with direct-hop SNR", async () => {
    const { status, body } = await get(`/api/nodes/${BIG}/history`);
    expect(status).toBe(200);
    expect(body).toMatchObject({ num: BIG, hours: 24, since: NOW - 24 * HOUR });
    expect(body.telemetry).toEqual([expect.objectContaining({ battery: 81, voltage: 3.95, channelUtil: 7.5 })]);
    // NOW is on the hour: -90 and -80 min share the bucket two hours back (SNR 4 and -2 average to 1);
    // the -10 min packet was relayed, so its bucket has no direct SNR
    expect(body.activity).toEqual([{ t: NOW - 2 * HOUR, count: 2, snr: 1 }, { t: NOW - HOUR, count: 1, snr: null }]);
  });
  it("respects hours and validates input", async () => {
    expect((await get(`/api/nodes/5/history?hours=48`)).body.activity).toHaveLength(1);
    expect((await get(`/api/nodes/5/history`)).body.activity).toHaveLength(0);
    expect((await get("/api/nodes/abc/history")).status).toBe(400);
    expect((await get("/api/nodes/5/history?hours=0")).status).toBe(400);
    expect((await get("/api/nodes/99999999999/history")).status).toBe(400);
  });
});

describe("without a database", () => {
  it("answers 503", async () => {
    const w = createWeb({ port: 0, state: () => new MeshState(() => {}, () => undefined), link: () => ({ state: "connected", label: "t", attempt: 0, since: 0 }) });
    await w.listen();
    const r = await fetch(`http://127.0.0.1:${w.port()}/api/packets`);
    expect(r.status).toBe(503);
    await w.close();
  });
});
