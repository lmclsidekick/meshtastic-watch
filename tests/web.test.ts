// HTTP history API against a real server on a random port with an in-memory database.
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import WebSocket from "ws";
import { createWeb, API_LIMITS, type Web, type RadioControl } from "../src/web.js";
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

describe("GET /api/messages", () => {
  it("returns one conversation's messages before a given one, oldest first, and says if there are more", async () => {
    for (let i = 1; i <= 4; i++) db.addMessage({ time: NOW + i, from: 5, to: 0xffffffff, channel: 1, text: `m${i}` });
    db.addMessage({ time: NOW + 1, from: 5, to: BIG, channel: 1, text: "psst" });
    const texts = async (q: string) => { const { body } = await get("/api/messages?" + q); return [body.messages.map((m: any) => m.text), body.more]; };
    expect(await texts(`channel=1&before=${NOW + 4}&limit=2`)).toEqual([["m2", "m3"], true]);
    expect(await texts(`channel=1&before=${NOW + 2}&limit=2`)).toEqual([["m1"], false]);
    expect(await texts(`direct=1&before=${NOW + 9}`)).toEqual([["psst"], false]);
    expect(await texts(`channel=2&before=${NOW + 9}`)).toEqual([[], false]);
  });
  it("validates what it's asked for", async () => {
    for (const q of ["before=1", "channel=1", "channel=9&before=1", "channel=x&before=1", "channel=-1&before=1", "channel=1&direct=1&before=1", "channel=1&before=x", "channel=1&before=1&id=x", "channel=1&before=1&limit=0"])
      expect((await get("/api/messages?" + q)).status, q).toBe(400);
  });
});

describe("GET /api/messages/search", () => {
  beforeEach(() => {
    db.saveNodes([{ num: BIG, name: "Ridge", lastHeard: 1 }]);
    db.addMessage({ time: NOW - 3 * HOUR, from: 5, to: 0xffffffff, channel: 0, text: "Storm warning" });
    db.addMessage({ time: NOW - 2 * HOUR, from: BIG, to: 0xffffffff, channel: 1, text: "it is calm" });
    db.addMessage({ time: NOW - 1 * HOUR, from: 5, to: BIG, channel: 0, text: "storm is over" });
  });

  it("returns saved messages containing the text, newest first, and echoes the query", async () => {
    const { status, body } = await get("/api/messages/search?q=%20STORM%20");
    expect(status).toBe(200);
    expect(body.q).toBe("STORM");
    expect(body.truncated).toBe(false);
    expect(body.messages.map((m: any) => m.text)).toEqual(["storm is over", "Storm warning"]);
    expect(body.messages[0]).toMatchObject({ time: NOW - HOUR, from: 5, to: BIG, channel: 0, text: "storm is over" });
  });

  it("also matches the name of the sender", async () => {
    expect((await get("/api/messages/search?q=ridge")).body.messages.map((m: any) => m.text)).toEqual(["it is calm"]);
  });

  it("reports when there are more results than the limit", async () => {
    const { body } = await get("/api/messages/search?q=storm&limit=1");
    expect(body.messages).toHaveLength(1);
    expect(body.truncated).toBe(true);
    expect(body.messages[0].text).toBe("storm is over");        // the newest is kept
  });

  it("validates the query and the limit", async () => {
    expect((await get("/api/messages/search")).status).toBe(400);
    expect((await get("/api/messages/search?q=")).status).toBe(400);
    expect((await get("/api/messages/search?q=%20%20")).status).toBe(400);
    expect((await get(`/api/messages/search?q=${"x".repeat(API_LIMITS.maxSearchChars + 1)}`)).status).toBe(400);
    expect((await get("/api/messages/search?q=a&limit=abc")).status).toBe(400);
    expect((await get("/api/messages/search?q=a&limit=0")).status).toBe(400);
    expect((await get(`/api/messages/search?q=${"x".repeat(API_LIMITS.maxSearchChars)}`)).status).toBe(200);
    expect((await get("/api/messages/search?q=a&limit=999999")).status).toBe(200); // capped, not rejected
  });

  it("answers 503 without a database", async () => {
    const state = new MeshState(() => {}, () => undefined);
    const w = createWeb({ port: 0, state: () => state, link: () => ({ state: "none", label: "", attempt: 0, since: 0 }) });
    await w.listen();
    expect((await fetch(`http://127.0.0.1:${w.port()}/api/messages/search?q=a`)).status).toBe(503);
    await w.close();
  });
});

describe("GET /api/media", () => {
  const SID = 0x1a2b3c4d, B36 = SID.toString(36);
  beforeEach(() => {
    db.addMessage({ time: NOW - 5 * HOUR, from: 5, to: 0xffffffff, channel: 0, text: "just words" });
    db.addMessage({ time: NOW - 4 * HOUR, from: 5, to: 0xffffffff, channel: 0, text: "VE3:1ps9wxb:1:5:5 on my way" });
    db.addMessage({ time: NOW - 3 * HOUR, from: BIG, to: 0xffffffff, channel: 4, text: `VI1:${B36}:14:3:64 IMAGE camp` });
    db.addMessage({ time: NOW - 2 * HOUR, from: 5, to: BIG, channel: 0, text: "m:47.6062,-122.3321|Rally point|" });
    db.addMessage({ time: NOW - 1 * HOUR, from: 5, to: 0xffffffff, channel: 0, text: "#TEL:HGr2AbmKcwDsZA" });    // a beacon: not media
    db.addMessage({ time: NOW - 1 * HOUR, from: 5, to: 0xffffffff, channel: 0, text: "VE3: is my callsign prefix" });
    db.addMediaPiece("1a2b3c4d", 0, Uint8Array.of(2, 1, 7), NOW);
    db.addMediaPiece("1a2b3c4d", 2, Uint8Array.of(9), NOW);
  });

  it("lists media messages newest first, with how much of each photo has been heard", async () => {
    const { status, body } = await get("/api/media");
    expect(status).toBe(200);
    expect(body.truncated).toBe(false);
    expect(body.messages.map((m: any) => [m.kind, m.label])).toEqual([
      ["marker", "📍 Map marker: Rally point"], ["photo", "📷 Photo: camp"], ["voice", "🎤 Voice message: on my way"]]);
    expect(body.messages[0]).toMatchObject({ lat: 47.6062, lon: -122.3321, to: BIG });
    expect(body.messages[1]).toMatchObject({ from: BIG, channel: 4, clip: { sid: "1a2b3c4d", pieces: 3, have: 2 } });
    expect(body.messages[2].clip).toEqual({ sid: "deadbeef", pieces: 5, have: 0 });                // voice clips (Codec2) too
    const one = (await get("/api/media?limit=1")).body;
    expect([one.messages.length, one.truncated]).toEqual([1, true]);
    expect((await get("/api/media?limit=0")).status).toBe(400);
  });

  it("gives a clip's leading pieces joined, and whether all of it is here", async () => {
    const half = (await get("/api/media/1a2b3c4d")).body;
    expect(half).toEqual({ sid: "1a2b3c4d", kind: "photo", pieces: 3, have: 2, complete: false, data: Buffer.from([2, 1, 7]).toString("base64") });
    db.addMediaPiece("1a2b3c4d", 1, Uint8Array.of(8), NOW);
    expect((await get("/api/media/1a2b3c4d")).body).toMatchObject({ have: 3, complete: true, data: Buffer.from([2, 1, 7, 8, 9]).toString("base64") });
    expect((await get("/api/media/ffffffff")).status).toBe(404);                      // nothing announced it
    // A voice clip: each piece by itself too (null for one not heard), and its Codec2 mode, so it plays with gaps
    db.addMediaPiece("deadbeef", 0, Uint8Array.of(1, 2, 3, 4, 5, 6), NOW);
    db.addMediaPiece("deadbeef", 2, Uint8Array.of(7, 8, 9, 10, 11, 12), NOW);
    const voice = (await get("/api/media/deadbeef")).body;
    expect(voice).toMatchObject({ kind: "voice", pieces: 5, have: 2, complete: false, mode: 1 });
    expect(voice.parts).toEqual([Buffer.from([1, 2, 3, 4, 5, 6]).toString("base64"), null, Buffer.from([7, 8, 9, 10, 11, 12]).toString("base64"), null, null]);
    expect((await get("/api/media/xyz")).status).toBe(400);
  });
});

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
  it("includes the node's sensor readings for the window, and an empty list for nodes without sensors", async () => {
    db.addEnvironment({ time: NOW - 2 * HOUR, num: BIG, temperature: 19.5, humidity: 48, pressure: 1011.8 });
    db.addEnvironment({ time: NOW - 30 * HOUR, num: BIG, temperature: 5 });          // older than 24 h
    db.addEnvironment({ time: NOW - HOUR, num: 5, humidity: 70 });                   // another node
    expect((await get(`/api/nodes/${BIG}/history`)).body.environment)
      .toEqual([{ time: NOW - 2 * HOUR, num: BIG, temperature: 19.5, humidity: 48, pressure: 1011.8, gasResistance: null }]);
    expect((await get(`/api/nodes/${BIG}/history?hours=48`)).body.environment).toHaveLength(2);
    expect((await get(`/api/nodes/99/history`)).body.environment).toEqual([]);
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
  it("gives each node's latest sensor reading for the readings table", async () => {
    const db = new MeshDb(":memory:");
    db.addEnvironment({ time: 1000, num: 7, temperature: 20, humidity: 40 });
    db.addEnvironment({ time: 3000, num: 7, temperature: 22, humidity: 41, pressure: 1010 });
    db.addEnvironment({ time: 2000, num: 9, temperature: 15 });
    const w = createWeb({ port: 0, state: () => new MeshState(() => {}, () => undefined), link: () => ({ state: "connected", label: "t", attempt: 0, since: 0 }), db: () => db });
    await w.listen();
    try {
      const r = await (await fetch(`http://127.0.0.1:${w.port()}/api/readings`)).json() as any;
      expect(r.environment.sort((a: any, b: any) => a.num - b.num)).toMatchObject([
        { time: 3000, num: 7, temperature: 22, humidity: 41, pressure: 1010 }, { time: 2000, num: 9, temperature: 15 }]);
      expect(r.environment.length).toBe(2);                                         // one per node: its latest
    } finally { await w.close(); db.close(); }
  });

  it("gives the mesh health report, with or without a history", async () => {
    const db = new MeshDb(":memory:"), t = Date.now();
    const s = new MeshState(() => {}, () => undefined, () => t);
    s.touch(1, { name: "Low", battery: 9 });
    s.touch(2, { name: "Far" }); s.touch(3, { name: "Near" });
    db.noteLink(2, 3, t - 60_000, -13);
    let withDb = true;
    const w = createWeb({ port: 0, state: () => s, link: () => ({ state: "connected", label: "t", attempt: 0, since: 0 }), db: () => (withDb ? db : undefined) });
    await w.listen();
    try {
      const r = await (await fetch(`http://127.0.0.1:${w.port()}/api/health`)).json() as any;
      expect(r).toMatchObject({ nodes: 3, issues: [{ kind: "battery", nums: [1], battery: 9 }, { kind: "weak", nums: [2, 3], snr: -13 }] });
      withDb = false;                                                               // no links or pings, the rest still works
      const r2 = await (await fetch(`http://127.0.0.1:${w.port()}/api/health`)).json() as any;
      expect(r2.issues.map((i: any) => i.kind)).toEqual(["battery"]);
    } finally { await w.close(); db.close(); }
  });

  it("answers 503", async () => {
    const w = createWeb({ port: 0, state: () => new MeshState(() => {}, () => undefined), link: () => ({ state: "connected", label: "t", attempt: 0, since: 0 }) });
    await w.listen();
    const r = await fetch(`http://127.0.0.1:${w.port()}/api/packets`);
    expect(r.status).toBe(503);
    await w.close();
  });
});

describe("switching radios", () => {
  let w: Web, url: string;
  const calls: any[] = [];
  const control: RadioControl = {
    info: () => ({ key: "ble:Meshtastic_dd24", label: "Bluetooth Meshtastic_dd24" }),
    recent: () => [{ mode: "ble", target: "Meshtastic_dd24", nodeNum: 0x8fcbdd24, name: "Motomesh dd24", lastUsed: 2 }],
    connect: async (c) => { calls.push(["connect", c]); },
    disconnect: async () => { calls.push(["disconnect"]); },
    forget: async (c, deleteHistory) => { calls.push(["forget", c, deleteHistory]); return { deleted: deleteHistory ? "/data/radios/8fcbdd24.db" : null }; },
    listSerial: async () => [{ path: "/dev/tty.usbmodem1101", manufacturer: "RAKwireless" }],
    scanBle: async (ms) => { calls.push(["scan", ms]); await new Promise((r) => setTimeout(r, 50)); return [{ name: "Meshtastic_036c", id: "abc", rssi: -60 }]; },
  };
  beforeEach(async () => {
    calls.length = 0;
    const state = new MeshState(() => {}, () => undefined);
    w = createWeb({ port: 0, state: () => state, link: () => ({ state: "none", label: "", attempt: 0, since: 0 }), radios: control });
    await w.listen();
    url = `127.0.0.1:${w.port()}`;
  });
  afterEach(() => w.close());
  const j = async (path: string) => { const r = await fetch(`http://${url}${path}`); return { status: r.status, body: await r.json() as any }; };

  it("lists the current and recent radios, USB ports, and Bluetooth radios", async () => {
    expect((await j("/api/radios")).body).toEqual({ current: control.info(), recent: control.recent() });
    expect((await j("/api/radios/serial")).body.ports[0].path).toBe("/dev/tty.usbmodem1101");
    expect((await j("/api/radios/ble?seconds=3")).body.radios).toEqual([{ name: "Meshtastic_036c", id: "abc", rssi: -60 }]);
    expect(calls).toContainEqual(["scan", 3000]);
  });

  it("removes a radio from the list over the WebSocket; deleting its history only from this PC", async () => {
    const talk = async (u: string, msgs: unknown[]) => {
      const ws = new WebSocket(`ws://${u}`), got: any[] = [];
      ws.on("message", (d) => got.push(JSON.parse(String(d))));
      await new Promise((r) => ws.once("open", r));
      for (const m of msgs) ws.send(JSON.stringify(m));
      await new Promise((r) => setTimeout(r, 80));
      ws.close();
      return got;
    };
    let got = await talk(url, [{ type: "forgetRadio", mode: "ble", target: "Meshtastic_dd24", deleteHistory: true }, { type: "forgetRadio", mode: "nope" }]);
    expect(calls).toEqual([["forget", { mode: "ble", target: "Meshtastic_dd24" }, true]]);
    expect(got.find((m) => m.type === "radios")).toEqual({ type: "radios", recent: control.recent(), removed: "ble:Meshtastic_dd24", deleted: true });
    expect(got.find((m) => m.type === "error")?.text).toMatch(/^Could not remove the radio: Connection type must be/);

    // From another device: off the list yes, its history no
    calls.length = 0;
    const state = new MeshState(() => {}, () => undefined);
    const w2 = createWeb({ port: 0, state: () => state, link: () => ({ state: "none", label: "", attempt: 0, since: 0 }), radios: control, thisPc: () => false });
    await w2.listen();
    try {
      got = await talk(`127.0.0.1:${w2.port()}`, [{ type: "forgetRadio", mode: "ble", target: "x", deleteHistory: true }, { type: "forgetRadio", mode: "ble", target: "x" }]);
      expect(calls).toEqual([["forget", { mode: "ble", target: "x" }, false]]);
      expect(got.find((m) => m.type === "error")?.text).toMatch(/history can only be deleted on the PC running/);
    } finally { await w2.close(); }
  });

  it("asks for a photo's missing pieces over the WebSocket, and says why it can't", async () => {
    const asked: string[] = [];
    const state = new MeshState(() => {}, () => undefined);
    (state as any).fetchMedia = async (sid: string) => { asked.push(sid); if (sid === "00000000") throw new Error("No message announced that photo"); };
    const w2 = createWeb({ port: 0, state: () => state, link: () => ({ state: "none", label: "", attempt: 0, since: 0 }), radios: control, thisPc: () => false });
    await w2.listen();
    try {
      const ws = new WebSocket(`ws://127.0.0.1:${w2.port()}`), got: any[] = [];
      ws.on("message", (d) => got.push(JSON.parse(String(d))));
      await new Promise((r) => ws.once("open", r));
      for (const m of [{ type: "fetchMedia", sid: "1a2b3c4d" }, { type: "fetchMedia", sid: "00000000" }, { type: "fetchMedia", sid: 5 }]) ws.send(JSON.stringify(m));
      await new Promise((r) => setTimeout(r, 80));
      ws.close();
      expect(asked).toEqual(["1a2b3c4d", "00000000"]);                     // a sid that isn't text isn't passed on
      expect(got.filter((m) => m.type === "error").map((m) => m.text)).toEqual(["Photo not asked for: No message announced that photo"]);
    } finally { await w2.close(); }
    // on a radio that can't (Meshtastic)
    await expect(new MeshState(() => {}, () => undefined).fetchMedia("1a2b3c4d")).rejects.toThrow(/Asking for photo pieces/);
  });

  it("validates the scan and refuses a second scan while one runs", async () => {
    expect((await j("/api/radios/ble?seconds=99")).status).toBe(400);
    const first = fetch(`http://${url}/api/radios/ble?seconds=1`);
    await new Promise((r) => setTimeout(r, 10));
    expect((await j("/api/radios/ble?seconds=1")).status).toBe(409);
    expect((await first).status).toBe(200);
  });

  it("connects and disconnects on request over the WebSocket, with validation", async () => {
    const ws = new WebSocket(`ws://${url}`);
    const got: any[] = [];
    ws.on("message", (d) => got.push(JSON.parse(String(d))));
    await new Promise((r) => ws.once("open", r));
    await new Promise((r) => setTimeout(r, 30));
    expect(got[0]).toMatchObject({ type: "snapshot", radio: { key: "ble:Meshtastic_dd24" } });

    ws.send(JSON.stringify({ type: "connect", mode: "tcp", target: "10.0.0.5:4403" }));
    ws.send(JSON.stringify({ type: "connect", mode: "tcp", target: "bad host;" }));
    ws.send(JSON.stringify({ type: "disconnect" }));
    await new Promise((r) => setTimeout(r, 80));
    expect(calls).toEqual([["connect", { mode: "tcp", target: "10.0.0.5:4403" }], ["disconnect"]]);
    expect(got.find((m) => m.type === "error")?.text).toMatch(/^Could not switch radio: That WiFi address doesn't look right/);
    ws.close();
  });

  it("changes the radio's settings only for a page on this PC", async () => {
    const state = new MeshState(() => {}, () => undefined);
    const saved: unknown[] = [];
    state.saveSettings = async (p) => { saved.push(p); };
    const open = async (thisPc: boolean) => {
      const w = createWeb({ port: 0, state: () => state, link: () => ({ state: "none", label: "", attempt: 0, since: 0 }), ...(thisPc ? {} : { thisPc: () => false }) });
      await w.listen();
      const ws = new WebSocket(`ws://127.0.0.1:${w.port()}`), got: any[] = [];
      ws.on("message", (d) => got.push(JSON.parse(String(d))));
      await new Promise((r) => ws.once("open", r));
      await new Promise((r) => setTimeout(r, 30));
      return { w, ws, got };
    };
    const here = await open(true);
    expect(here.got[0]).toMatchObject({ type: "snapshot", canEditSettings: true, settings: null });
    here.ws.send(JSON.stringify({ type: "saveSettings", settings: ["not", "an object"] }));
    here.ws.send(JSON.stringify({ type: "saveSettings", settings: { "lora.hopLimit": 4 } }));
    await new Promise((r) => setTimeout(r, 50));
    expect(saved).toEqual([{ "lora.hopLimit": 4 }]);

    const away = await open(false);
    expect(away.got[0]).toMatchObject({ canEditSettings: false });
    away.ws.send(JSON.stringify({ type: "saveSettings", settings: { "lora.hopLimit": 7 } }));
    await new Promise((r) => setTimeout(r, 50));
    expect(saved).toHaveLength(1);
    expect(away.got.find((m) => m.type === "error")?.text).toBe("Settings not saved: Settings can only be changed on the PC running Meshtastic Watch");
    away.ws.send(JSON.stringify({ type: "repeaterCmd", num: 5, text: "reboot", id: 1 }));
    away.ws.send(JSON.stringify({ type: "saveRepeater", num: 5, settings: { tx: 20 } }));
    await new Promise((r) => setTimeout(r, 50));
    expect(away.got.filter((m) => m.type === "error").map((m) => m.text)).toEqual(expect.arrayContaining([
      "Command not sent: A repeater can only be managed on the PC running Meshtastic Watch",
      "Repeater settings not saved: A repeater can only be managed on the PC running Meshtastic Watch"]));
    // The radio's own command line: this PC only, and its reply to the page that asked only (it can hold a password)
    state.radioCommand = async (t) => { if (t === "bad") throw new Error("No answer from the radio within 15s"); return `> ${t} = 1`; };
    away.ws.send(JSON.stringify({ type: "radioCmd", text: "get wifi.pwd", id: 1 }));
    await new Promise((r) => setTimeout(r, 50));
    expect(away.got.find((m) => m.type === "error" && /^Command not sent: The radio's command line/.test(m.text))?.text)
      .toBe("Command not sent: The radio's command line can only be used on the PC running Meshtastic Watch");
    expect(away.got.some((m) => m.type === "radioCmd")).toBe(false);
    here.ws.send(JSON.stringify({ type: "radioCmd", text: "get tx.media", id: 7 }));
    here.ws.send(JSON.stringify({ type: "radioCmd", text: "bad", id: 8 }));
    await new Promise((r) => setTimeout(r, 50));
    expect(here.got.filter((m) => m.type === "radioCmd")).toEqual([
      { type: "radioCmd", id: 7, state: "ok", reply: "> get tx.media = 1" },
      { type: "radioCmd", id: 8, state: "fail", error: "No answer from the radio within 15s" }]);
    expect(away.got.some((m) => m.type === "radioCmd")).toBe(false);
    // The settings' actions (sync the clock, reboot, remove all contacts...): this PC only; progress to the page that asked
    state.radioAction = async (a, progress) => { if (a === "bad") throw new Error("Unknown action: bad"); progress(1, 2); progress(2, 2); return "Done it"; };
    away.ws.send(JSON.stringify({ type: "radioAction", action: "removeContacts" }));
    await new Promise((r) => setTimeout(r, 50));
    expect(away.got.find((m) => m.type === "error" && /^Not done/.test(m.text))?.text)
      .toBe("Not done: The radio's settings can only be changed on the PC running Meshtastic Watch");
    here.ws.send(JSON.stringify({ type: "radioAction", action: "forgetRoutes" }));
    here.ws.send(JSON.stringify({ type: "radioAction", action: "bad" }));
    await new Promise((r) => setTimeout(r, 50));
    expect(here.got.filter((m) => m.type === "radioAction")).toEqual([
      { type: "radioAction", action: "forgetRoutes", state: "running", done: 1, total: 2 },
      { type: "radioAction", action: "forgetRoutes", state: "running", done: 2, total: 2 },
      { type: "radioAction", action: "forgetRoutes", state: "ok", text: "Done it" },
      { type: "radioAction", action: "bad", state: "fail", error: "Unknown action: bad" }]);
    expect(away.got.some((m) => m.type === "radioAction")).toBe(false);
    // A photo takes a channel's air for a while: from this PC only, and no bigger than the phone apps' largest
    const photos: unknown[] = [];
    state.sendPhoto = async (channel, payload, aspect, caption) => { photos.push({ channel, bytes: payload.length, aspect, caption }); return "0000abcd"; };
    away.ws.send(JSON.stringify({ type: "sendPhoto", channel: 1, data: Buffer.alloc(10).toString("base64"), aspect: 1.5 }));
    here.ws.send(JSON.stringify({ type: "sendPhoto", channel: 1, data: Buffer.alloc(38_501).toString("base64"), aspect: 1.5 }));
    here.ws.send(JSON.stringify({ type: "sendPhoto", channel: 1, data: Buffer.alloc(2750).toString("base64"), aspect: 1.5, caption: "camp", id: 4 }));
    here.ws.send(JSON.stringify({ type: "sendPhoto", to: 0x5a110003, data: Buffer.alloc(2750).toString("base64"), aspect: 1 }));   // a direct message
    await new Promise((r) => setTimeout(r, 50));
    expect(photos).toEqual([{ channel: 1, bytes: 2750, aspect: 1.5, caption: "camp" }, { channel: { to: 0x5a110003 }, bytes: 2750, aspect: 1, caption: "" }]);
    expect(away.got.find((m) => m.type === "error" && /^Photo not sent/.test(m.text))?.text).toBe("Photo not sent: Photos can only be sent from the PC running Meshtastic Watch");
    expect(here.got.find((m) => m.type === "error" && /^Photo not sent/.test(m.text))?.text).toBe("Photo not sent: A photo is at most 38,500 bytes");
    expect(here.got).toContainEqual({ type: "photoSent", id: 4, sid: "0000abcd" });
    // A voice clip too: from this PC only, at most 20 s of Codec2 1200
    const voices: unknown[] = [];
    state.sendVoice = async (channel, data, seconds, caption) => { voices.push({ channel, bytes: data.length, seconds, caption }); return "0000beef"; };
    away.ws.send(JSON.stringify({ type: "sendVoice", channel: 1, data: Buffer.alloc(6).toString("base64"), seconds: 1 }));
    here.ws.send(JSON.stringify({ type: "sendVoice", channel: 1, data: Buffer.alloc(3006).toString("base64"), seconds: 20 }));
    here.ws.send(JSON.stringify({ type: "sendVoice", channel: 1, data: Buffer.alloc(600).toString("base64"), seconds: 4, caption: "on my way", id: 5 }));
    await new Promise((r) => setTimeout(r, 50));
    expect(voices).toEqual([{ channel: 1, bytes: 600, seconds: 4, caption: "on my way" }]);
    expect(away.got.find((m) => m.type === "error" && /^Voice clip not sent/.test(m.text))?.text).toBe("Voice clip not sent: Voice clips can only be sent from the PC running Meshtastic Watch");
    expect(here.got.find((m) => m.type === "error" && /^Voice clip not sent/.test(m.text))?.text).toBe("Voice clip not sent: A voice clip is at most 3,000 bytes");
    expect(here.got).toContainEqual({ type: "voiceSent", id: 5, sid: "0000beef" });
    here.got.length = 0;
    away.ws.send(JSON.stringify({ type: "addChannel", channel: { kind: "hashtag", name: "x" } }));
    away.ws.send(JSON.stringify({ type: "shareChannel", index: 1 }));
    await new Promise((r) => setTimeout(r, 50));
    expect(away.got.filter((m) => m.type === "error").map((m) => m.text)).toEqual(expect.arrayContaining([
      "Channel not added: Channels can only be changed on the PC running Meshtastic Watch",
      "Could not show the channel's key: Channels can only be changed on the PC running Meshtastic Watch"]));
    here.ws.send(JSON.stringify({ type: "addChannel", channel: { kind: "hashtag", name: "x" } })); // a radio whose channels can't be changed
    await new Promise((r) => setTimeout(r, 50));
    expect(here.got.find((m) => m.type === "error")?.text).toBe("Channel not added: Changing channels isn't available on this kind of radio");
    here.got.length = 0;
    here.ws.send(JSON.stringify({ type: "repeaterRoute", num: 5, mode: "flood" }));         // a radio that has no routes to choose
    await new Promise((r) => setTimeout(r, 50));
    expect(here.got.find((m) => m.type === "error")?.text).toMatch(/^Route not changed: /);
    // The path a contact's photo pieces take: from this PC only, like sending photos; null puts it back to automatic
    const paths: unknown[] = [];
    state.setMediaRoute = (num, path) => { paths.push([num, path]); };
    away.ws.send(JSON.stringify({ type: "mediaRoute", num: 5, path: "a1" }));
    here.ws.send(JSON.stringify({ type: "mediaRoute", num: 5, path: "a1,b2" }));
    here.ws.send(JSON.stringify({ type: "mediaRoute", num: 5, path: null }));
    here.ws.send(JSON.stringify({ type: "mediaRoute", num: 5 }));                            // no path given: ignored
    await new Promise((r) => setTimeout(r, 50));
    expect(paths).toEqual([[5, "a1,b2"], [5, null]]);
    expect(away.got.find((m) => m.type === "error" && /^Route not changed/.test(m.text))?.text)
      .toBe("Route not changed: The path for photos can only be set on the PC running Meshtastic Watch");
    for (const c of [here, away]) { c.ws.close(); await c.w.close(); }
  });

  it("saves radio alert settings sent over the WebSocket", async () => {
    const { AlertMonitor } = await import("../src/alerts.js");
    const state = new MeshState(() => {}, () => undefined);
    const out: any[] = [];
    state.alerts = new AlertMonitor({ emit: (m) => out.push(m), now: () => NOW, nodes: () => state.nodes.values(), node: (n) => state.nodes.get(n),
      myNode: () => undefined, listeningSince: () => NOW });
    const w = createWeb({ port: 0, state: () => state, link: () => ({ state: "none", label: "", attempt: 0, since: 0 }) });
    await w.listen();
    const ws = new WebSocket(`ws://127.0.0.1:${w.port()}`);
    await new Promise((r) => ws.once("open", r));
    ws.send(JSON.stringify({ type: "radioAlerts", settings: "not an object" }));
    ws.send(JSON.stringify({ type: "radioAlerts", settings: { keywords: ["storm", " help "], radioMin: 9999, mutedChannels: [1] } }));
    await new Promise((r) => setTimeout(r, 50));
    expect(state.alerts.radioAlerts).toMatchObject({ keywords: ["storm", "help"], radioMin: 120, mutedChannels: [1], radio: true });
    expect(out.filter((m) => m.type === "radioAlerts")).toHaveLength(1);
    ws.close();
    await w.close();
  });

  it("switches new-node alerts on and off over the WebSocket, ignoring anything that isn't a boolean", async () => {
    const { AlertMonitor } = await import("../src/alerts.js");
    const state = new MeshState(() => {}, () => undefined);
    const out: any[] = [];
    state.alerts = new AlertMonitor({ emit: (m) => out.push(m), now: () => NOW, nodes: () => state.nodes.values(), node: (n) => state.nodes.get(n),
      myNode: () => undefined, listeningSince: () => NOW });
    const w3 = createWeb({ port: 0, state: () => state, link: () => ({ state: "none", label: "", attempt: 0, since: 0 }) });
    await w3.listen();
    const ws = new WebSocket(`ws://127.0.0.1:${w3.port()}`);
    await new Promise((r) => ws.once("open", r));
    ws.send(JSON.stringify({ type: "newNodeAlerts", on: "yes" }));
    await new Promise((r) => setTimeout(r, 30));
    expect(state.alerts.newNodes).toBe(true);
    ws.send(JSON.stringify({ type: "newNodeAlerts", on: false }));
    await new Promise((r) => setTimeout(r, 30));
    expect(state.alerts.newNodes).toBe(false);
    expect(out).toContainEqual({ type: "newNodeAlerts", on: false });
    ws.close();
    await w3.close();
  });

  it("passes node refresh requests over the WebSocket to the state, and reports refusals", async () => {
    const state = new MeshState(() => {}, () => undefined);
    const seen: any[] = [];
    state.refreshNodes = (c) => { seen.push(["refreshNodes", c]); };
    state.scanNodes = () => { throw new Error("Wait 3 min: one scan every 10 minutes"); };
    state.refreshNode = (n) => { seen.push(["refreshNode", n]); };
    state.nodes.set(5, { num: 5, lastHeard: 0 });
    const w4 = createWeb({ port: 0, state: () => state, link: () => ({ state: "none", label: "", attempt: 0, since: 0 }) });
    await w4.listen();
    const ws = new WebSocket(`ws://127.0.0.1:${w4.port()}`);
    const got: any[] = [];
    ws.on("message", (d) => got.push(JSON.parse(String(d))));
    await new Promise((r) => ws.once("open", r));
    ws.send(JSON.stringify({ type: "refreshNodes", clearStale: true }));
    ws.send(JSON.stringify({ type: "refreshNodes", clearStale: "yes" }));
    ws.send(JSON.stringify({ type: "refreshNode", num: 7 }));
    ws.send(JSON.stringify({ type: "refreshNode", num: "7" }));
    ws.send(JSON.stringify({ type: "staleCount" }));
    ws.send(JSON.stringify({ type: "staleDays", days: 500 }));
    ws.send(JSON.stringify({ type: "scanNodes" }));
    await new Promise((r) => setTimeout(r, 60));
    expect(seen).toEqual([["refreshNodes", true], ["refreshNodes", false], ["refreshNode", 7]]);
    expect(got.find((m) => m.type === "staleCount")).toEqual({ type: "staleCount", count: 1, days: 7 });
    expect(got.filter((m) => m.type === "error").map((m) => m.text)).toEqual([
      "Could not save the setting: Days must be 1 to 365", "Could not scan: Wait 3 min: one scan every 10 minutes"]);
    ws.close();
    await w4.close();
  });

  it("answers 503 when switching isn't available", async () => {
    const state = new MeshState(() => {}, () => undefined);
    const w2 = createWeb({ port: 0, state: () => state, link: () => ({ state: "none", label: "", attempt: 0, since: 0 }) });
    await w2.listen();
    expect((await fetch(`http://127.0.0.1:${w2.port()}/api/radios`)).status).toBe(503);
    await w2.close();
  });
});
