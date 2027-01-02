import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mkdtempSync, rmSync, existsSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createHash, createHmac } from "node:crypto";
import { RadioManager } from "../src/radios.js";
import { AppConfig } from "../src/app-config.js";
import { MeshDb } from "../src/db.js";
import { connKey, connLabel, validConnection } from "../src/connections.js";
import { MESHCORE, MESHCORE_TEXT_MAX, advertName, keyHex, batteryPercent, channelKey, deviceModel, firmwareLabel, numOfKey, openChannelText, parseRxPacket, regionCode, regionKey, regionNames, routeHops, shortName, splitSender } from "../src/drivers/meshcore.js";
import { FakeMeshCore, advertPayload, fakeKey, rawPacket, sealChannelData, sealChannelText } from "./helpers/fake-meshcore.js";
import { teamAlert, teamPosition, teamTel } from "./helpers/team-wire.js";
import { BleConnection } from "../src/meshcore-link.js";
import { mediaPiece, mediaRequest } from "../src/media.js";
import { longHash, shortHash } from "../src/reactions.js";

const ME = 0x1a2b3c01, ALICE = 0x2c4e6a81, RELAY = 0x7f00ae55;
const until = async (ok: () => boolean, ms = 5000) => {
  const end = Date.now() + ms;
  while (!ok()) { if (Date.now() > end) throw new Error("timed out waiting"); await new Promise((r) => setTimeout(r, 10)); }
};

describe("MeshCore helpers", () => {
  it("numbers a node by the first 4 bytes of its key", () => {
    expect(numOfKey(fakeKey(ME))).toBe(ME);
    expect(numOfKey(fakeKey(0xfedcba98).slice(0, 6))).toBe(0xfedcba98);
  });
  it("makes a short name and splits the sender off a channel message", () => {
    expect(shortName("Ridge Relay")).toBe("Ridg");
    expect(shortName("")).toBeUndefined();
    expect(splitSender("Alice: hello: there")).toEqual({ name: "Alice", text: "hello: there" });
    expect(splitSender("no sender here")).toEqual({ text: "no sender here" });
  });
  it("estimates battery charge from voltage", () => {
    expect(batteryPercent(4200)).toBe(100);
    expect(batteryPercent(3750)).toBe(50);
    expect(batteryPercent(3000)).toBe(0);
  });
  it("reads the header of a packet heard over the air", () => {
    expect(parseRxPacket(rawPacket({ type: 4, path: [[0x7f], [0x2c]], payload: [9, 9] }))).toEqual(
      { type: "ADVERT", typeNum: 4, flood: true, path: [Uint8Array.of(0x7f), Uint8Array.of(0x2c)], payload: Uint8Array.of(9, 9) });
    // a region code (the first transport code, little-endian)
    expect(parseRxPacket(rawPacket({ type: 5, scope: 0xbeef, payload: [1] }))).toMatchObject({ type: "GRP_TXT", typeNum: 5, flood: true, scope: 0xbeef });
    expect(parseRxPacket(rawPacket({ type: 5, payload: [1] }))).not.toHaveProperty("scope");
    // transport codes (route 0) and 2-byte path hashes
    expect(parseRxPacket(rawPacket({ type: 5, route: 0, hashSize: 2, path: [[0x7f, 0x00]], payload: [1] }))).toMatchObject(
      { type: "GRP_TXT", flood: true, path: [Uint8Array.of(0x7f, 0x00)], payload: Uint8Array.of(1) });
    expect(parseRxPacket(rawPacket({ type: 2, route: 2, path: [[0x2c]] }))).toMatchObject({ type: "TXT_MSG", flood: false });
    expect(parseRxPacket(rawPacket({ type: 15 }))!.type).toBe("RAW_CUSTOM");
    expect(parseRxPacket(Uint8Array.of(0x05))).toBeNull();                       // too short
    expect(parseRxPacket(Uint8Array.of(0x05, 0x03, 0x7f))).toBeNull();           // path runs past the end
    expect(parseRxPacket(Uint8Array.of(0x05, 0xc1, 1, 2, 3, 4))).toBeNull();     // reserved hash size
  });
  it("works out a packet's region code as the firmware does", () => {
    // HMAC-SHA256 keyed with the region key, over the payload type then the payload; the first two bytes, little-endian
    const key = regionKey("sea"), payload = Uint8Array.of(1, 2, 3);
    const d = createHmac("sha256", key).update(Uint8Array.of(5, 1, 2, 3)).digest();
    expect(regionCode(key, 5, payload)).toBe(d.readUInt16LE(0));
    expect(regionCode(key, 6, payload)).not.toBe(regionCode(key, 5, payload));   // the type counts
    expect(regionCode(regionKey("pnw"), 5, payload)).not.toBe(regionCode(key, 5, payload));
  });
  it("reads a list of region names", () => {
    expect(regionNames("#sea, pnw  wa,,w-wa sea")).toEqual(["sea", "pnw", "wa", "w-wa"]);
    expect(regionNames("  ")).toEqual([]);
  });

  it("reads the model and firmware version from the radio's device info", () => {
    // as a Heltec V4 on KeyMind firmware sends it: the model padded to 40 bytes, the version to 20, then setting bytes
    const pad = (s: string, n: number) => s + "\0".repeat(n - s.length);
    const raw = pad("Heltec V4.3 OLED", 40) + pad("v1.19.0.1-halo-keym", 20) + "\0\0\x01";
    expect(deviceModel(raw)).toEqual({ model: "Heltec V4.3 OLED", version: "v1.19.0.1-halo-keym" });
    expect(deviceModel("Heltec V3")).toEqual({ model: "Heltec V3" });                   // older firmware: the model only
    expect(deviceModel(pad("Heltec V3", 40) + "\x01")).toEqual({ model: "Heltec V3" });
    expect(deviceModel("")).toEqual({});
    expect(firmwareLabel(14, "05-Dec-2026", "v1.19.0.1-halo-keym")).toBe("1.19.0.1-halo-keym, built 05-Dec-2026");
    expect(firmwareLabel(8, "1 Dec 2026")).toBe("v8 1 Dec 2026");
  });
  it("reads a channel packet with the right channel key, and the name in an advert", () => {
    const pub = new Uint8Array(16).fill(7), other = new Uint8Array(16).fill(9);
    const keys = [channelKey(0, other), channelKey(1, pub)];
    expect(openChannelText(sealChannelText(pub, "Alice: hi there, this is longer than one block"), keys))
      .toEqual({ channel: 1, text: "Alice: hi there, this is longer than one block", ts: 0x40302010 });
    expect(openChannelText(sealChannelText(new Uint8Array(16).fill(5), "Eve: hi"), keys)).toBeNull();   // not our channel
    const bad = sealChannelText(pub, "Alice: hi"); bad[2] ^= 1;
    expect(openChannelText(bad, keys)).toBeNull();                                                    // MAC doesn't match
    expect(advertName(advertPayload(fakeKey(1), "Car Kit"))).toBe("Car Kit");
    expect(advertName(advertPayload(fakeKey(1), "").subarray(0, 101))).toBeUndefined();
  });
  it("reads a route as the radio stores it", () => {
    expect(routeHops(2, [0x7f, 0x2c, 0, 0])).toEqual([Uint8Array.of(0x7f), Uint8Array.of(0x2c)]);
    expect(routeHops(0x41, [0x7f, 0x01, 9])).toEqual([Uint8Array.of(0x7f, 0x01)]);   // 2-byte hashes
    expect(routeHops(0, [])).toEqual([]);                                              // direct
    expect(routeHops(-1, [])).toBeUndefined();                                         // none known: flood
    expect(routeHops(0xff, [])).toBeUndefined();
    expect(routeHops(3, [1])).toBeUndefined();                                         // shorter than it says
  });
  it("keeps MeshCore connections apart from Meshtastic ones", () => {
    const c = validConnection({ kind: "meshcore", mode: "serial", target: "COM5" });
    expect(c).toEqual({ kind: "meshcore", mode: "serial", target: "COM5" });
    expect(connKey(c)).toBe("meshcore:serial:COM5");
    expect(connLabel(c)).toBe("MeshCore USB COM5");
    expect(connKey(validConnection({ mode: "serial", target: "COM5" }))).toBe("serial:COM5");
    expect(validConnection({ kind: "meshcore", mode: "ble", target: "MeshCore-Base" })).toEqual({ kind: "meshcore", mode: "ble", target: "MeshCore-Base" });
    expect(() => validConnection({ kind: "reticulum", mode: "tcp", target: "x" })).toThrow(/Radio type/);
  });
});

describe("a MeshCore radio", () => {
  let dir: string, radio: FakeMeshCore, mgr: RadioManager, out: any[], port: number;
  beforeEach(async () => {
    dir = mkdtempSync(join(tmpdir(), "meshcore-"));
    radio = new FakeMeshCore({
      key: fakeKey(ME), name: "Demo Base", lat: 40.015, lon: -105.27, model: "Heltec V3",
      contacts: [
        { key: fakeKey(ALICE, 0x22), name: "Alice", type: 1, lat: 40.03, lon: -105.3, lastAdvert: Math.floor(Date.now() / 1000) - 600 },
        { key: fakeKey(RELAY, 0x33), name: "Ridge Relay", type: 2, lastAdvert: 0 },
      ],
      channels: [{ name: "Public" }, { name: "Hikers" }, { name: "", secret: new Uint8Array(16) }],
    });
    port = await radio.listen();
    out = [];
    mgr = new RadioManager({ dataDir: dir, emit: (m) => out.push(m), linkOptions: { baseDelayMs: 50, maxDelayMs: 100 } },
      new AppConfig(join(dir, "app.json")));
    await mgr.connect({ kind: "meshcore", mode: "tcp", target: `127.0.0.1:${port}` });
    await until(() => mgr.status.state === "connected");
    await until(() => mgr.state.nodes.get(ALICE)?.contact === true); // contacts are read after connecting
  });
  afterEach(async () => { await mgr.disconnect(false); await radio.close(); rmSync(dir, { recursive: true, force: true }); });

  it("adds a hashtag channel in a free slot, then hears messages on it; renames, shares and removes channels", async () => {
    const s = mgr.state, { hashtagKey } = await import("../src/channels.js");
    expect(s.snapshot()).toMatchObject({ caps: { channels: true } });
    expect(s.channels().map((c) => c.kind)).toEqual(["private", "private"]);       // the fake's keys aren't the public one
    expect(await s.addChannel({ kind: "hashtag", name: "Trail" })).toEqual({ index: 2, name: "#trail" });
    expect(radio.opts.channels![2]).toEqual({ name: "#trail", secret: Uint8Array.from(hashtagKey("#trail")) });
    expect(s.channels().find((c) => c.index === 2)).toMatchObject({ name: "#trail", kind: "hashtag", named: true });
    expect(out.filter((m) => m.type === "channels").at(-1).channels.map((c: any) => c.name)).toEqual(["Public", "Hikers", "#trail"]);
    // Messages on the new channel are read with its key
    radio.deliver({ kind: "channel", channel: 2, text: "Bob: on the ridge" });
    await until(() => out.some((m) => m.type === "text" && m.text === "on the ridge"));
    expect(out.find((m) => m.type === "text" && m.text === "on the ridge")).toMatchObject({ channel: 2, fromName: "Bob" });
    // Already there, or nowhere to put it
    await expect(s.addChannel({ kind: "hashtag", name: "#TRAIL" })).rejects.toThrow("The radio already has this channel: “#trail”");
    await expect(s.addChannel({ kind: "private", name: "hikers" })).rejects.toThrow(/already has a channel named “Hikers”/);
    await expect(s.addChannel({ kind: "private", name: "Family" })).rejects.toThrow("All 3 channel slots on the radio are in use: remove one first");
    // Share, rename, remove
    const share = s.shareChannel(1);
    expect(share).toEqual({ index: 1, name: "Hikers", key: "07".repeat(16), link: `meshcore://channel/add?name=Hikers&secret=${"07".repeat(16)}` });
    await s.renameChannel(1, "Day hikers");
    expect(radio.opts.channels![1]).toEqual({ name: "Day hikers", secret: new Uint8Array(16).fill(7) }); // same key
    await s.removeChannel(2);
    expect(radio.opts.channels![2]).toEqual({ name: "", secret: new Uint8Array(16) });
    expect(s.channels().map((c) => c.name)).toEqual(["Public", "Day hikers"]);
    await expect(s.removeChannel(2)).rejects.toThrow("There is no channel in slot 2");
    radio.refuseSetChannel = true;
    await expect(s.addChannel({ kind: "hashtag", name: "other" })).rejects.toThrow(/refused/);
    expect(s.channels()).toHaveLength(2);
  });

  it("reads as many channel slots as the radio has, and adds in a slot without old messages when there is one", async () => {
    await mgr.disconnect(false); await radio.close();
    const empty = { name: "", secret: new Uint8Array(16) };
    radio = new FakeMeshCore({ key: fakeKey(ME), name: "Demo Base", channelSlots: 12,           // more than the 8 older firmware has
      channels: [...Array.from({ length: 9 }, (_, i) => ({ name: `Ch ${i}` })), empty, empty, empty] });
    port = await radio.listen();
    await mgr.connect({ kind: "meshcore", mode: "tcp", target: `127.0.0.1:${port}` });
    await until(() => mgr.status.state === "connected" && mgr.state.channels().length === 9);
    mgr.state.database!.addMessage({ time: Date.now(), from: 5, to: 0xffffffff, channel: 9, text: "from a channel that was here" });
    expect(await mgr.state.addChannel({ kind: "hashtag", name: "new" })).toEqual({ index: 10, name: "#new" });
    expect(mgr.state.driver.channelSlots!().slots).toBe(12);
  });

  it("shows the radio's model and firmware version apart, not run together", async () => {
    await mgr.disconnect(false); await radio.close();
    const pad = (s: string, n: number) => s + "\0".repeat(n - s.length);
    radio = new FakeMeshCore({ key: fakeKey(ME), name: "Demo Base", firmwareVer: 14, model: pad("Heltec V4.3 OLED", 40) + pad("v1.19.0.2-halo-keym", 20) + "\0\0\x01" });
    port = await radio.listen();
    await mgr.connect({ kind: "meshcore", mode: "tcp", target: `127.0.0.1:${port}` });
    await until(() => mgr.status.state === "connected");
    expect(mgr.state.nodes.get(ME)!.hw).toBe("Heltec V4.3 OLED");
    expect(mgr.state.firmware).toBe("1.19.0.2-halo-keym, built 1 Dec 2026");
  });

  it("loads this radio, its contacts, channels and battery into its own history", async () => {
    const s = mgr.state;
    expect(s.myNode).toBe(ME);
    expect(s.driver.kind).toBe("meshcore");
    expect(s.nodes.get(ME)).toMatchObject({ name: "Demo Base", short: "Demo", role: "COMPANION", hw: "Heltec V3", lat: 40.015, lon: -105.27, battery: 72, voltage: 3.95 });
    expect(s.nodes.get(ALICE)).toMatchObject({ name: "Alice", short: "Alic", role: "COMPANION", lat: 40.03, lon: -105.3 });
    expect(s.nodes.get(RELAY)).toMatchObject({ name: "Ridge Relay", role: "REPEATER" });
    expect(Date.now() - s.nodes.get(ALICE)!.lastHeard).toBeGreaterThan(590_000);
    expect(s.channels().map((c) => c.name)).toEqual(["Public", "Hikers"]);
    expect(s.firmware).toBe("v8 1 Dec 2026");
    expect(s.snapshot()).toMatchObject({ kind: "meshcore", caps: { traffic: true, neighbors: false, ping: true, favorites: false, refresh: false, scan: true } });
    expect(s.nodes.get(ME)!.noise).toBe(-112);
    expect(mgr.info().history).toBe(join(dir, "radios", "1a2b3c01.db"));
    expect(mgr.config.recent()[0]).toMatchObject({ kind: "meshcore", mode: "tcp", nodeNum: ME, name: "Demo Base" });
  });

  it("receives direct and channel messages, naming channel senders it doesn't know", async () => {
    radio.deliver({ kind: "dm", from: fakeKey(ALICE, 0x22), text: "hi there", snr: 6.5 });
    radio.deliver({ kind: "channel", channel: 1, text: "Alice: trail is clear" });
    radio.deliver({ kind: "channel", channel: 0, text: "Stranger: anyone on?" });
    await until(() => out.filter((m) => m.type === "text").length === 3);
    const texts = out.filter((m) => m.type === "text").map(({ id, time, mid, react, ...m }) => m); // react: its own test
    expect(texts).toEqual([
      { type: "text", from: ALICE, to: ME, channel: 0, text: "hi there", path: { hops: 0, snr: 6.5 } },
      { type: "text", from: ALICE, to: 0xffffffff, channel: 1, text: "trail is clear", path: { hops: 0, snr: 0 } },
      { type: "text", from: 0, to: 0xffffffff, channel: 0, text: "anyone on?", fromName: "Stranger", path: { hops: 0, snr: 0 } },
    ]);
    expect(mgr.state.nodes.get(ALICE)!.snr).toBe(6.5);
    await mgr.disconnect(false);
    const db = new MeshDb(join(dir, "radios", "1a2b3c01.db"));
    expect(db.recentMessages().map((m) => m.fromName ?? m.from)).toEqual([ALICE, ALICE, "Stranger"]);
    expect(db.searchMessages("strang").map((m) => m.text)).toEqual(["anyone on?"]);
    expect(db.nodeKeys().get(ALICE)).toBe(Buffer.from(fakeKey(ALICE, 0x22)).toString("hex"));
    db.close();
  });

  // Regression: a message the radio hadn't answered when it was disconnected failed later, after the switch to
  // another radio (or inside the next test).
  it("fails messages the radio hasn't answered when it is disconnected, then, and only once", async () => {
    radio.answerDelayMs = 300;
    try {
      await mgr.state.sendText("on the way", undefined, 0);
      await mgr.state.sendText("to Alice", ALICE, 0);
      await mgr.disconnect(false);
      const status = () => out.filter((m) => m.type === "textStatus").map(({ ok, error }) => ({ ok, error }));
      expect(status()).toEqual([
        { ok: false, error: "Radio disconnected before it sent the message" },
        { ok: false, error: "Radio disconnected before delivery was confirmed" },
      ]);
      await new Promise((res) => setTimeout(res, 500));
      expect(status().length).toBe(2);
    } finally { radio.answerDelayMs = 0; }
  });

  it("refuses a message longer than the radio sends, counting the name it puts in front on a channel", async () => {
    const room = MESHCORE_TEXT_MAX - Buffer.byteLength("Demo Base: ");
    expect(mgr.state.snapshot()).toMatchObject({ caps: { text: { maxBytes: 160, prefix: true } } });
    await mgr.state.sendText("x".repeat(room), undefined, 0);                       // exactly fits
    await expect(mgr.state.sendText("x".repeat(room + 1), undefined, 0))
      .rejects.toThrow(`Too long: 1 byte over MeshCore's 160-byte limit, counting "Demo Base: " in front`);
    await expect(mgr.state.sendText("😀".repeat(40) + "!", ALICE, 0)).rejects.toThrow("Too long: 1 byte over MeshCore's 160-byte limit"); // emoji: 4 bytes
    await mgr.state.sendText("é".repeat(80), ALICE, 0);                              // 160 bytes direct: fits
    await until(() => radio.sent.length === 2);
    expect(out.filter((m) => m.type === "text").map((m) => m.text.length)).toEqual([room, 80]); // the refused ones aren't kept
  });

  it("sends on a channel and directly, and reports delivery", async () => {
    await mgr.state.sendText("hello all", undefined, 1);
    await mgr.state.sendText("hi Alice", ALICE, 0);
    await until(() => out.filter((m) => m.type === "textStatus").length === 2);
    expect(radio.sent).toEqual([
      { channel: 1, text: "hello all" },
      { to: Buffer.from(fakeKey(ALICE, 0x22).slice(0, 6)).toString("hex"), text: "hi Alice" },
    ]);
    const mine = out.filter((m) => m.type === "text");
    expect(mine.map((m) => [m.from, m.to, m.channel, m.text])).toEqual([[ME, 0xffffffff, 1, "hello all"], [ME, ALICE, 0, "hi Alice"]]);
    const status = out.filter((m) => m.type === "textStatus");
    expect(status).toEqual([{ type: "textStatus", id: mine[0].id, ok: true }, { type: "textStatus", id: mine[1].id, ok: true }]);
  });

  it("replies with @[Name], reacts as the phone apps do, and links replies that come in that way", async () => {
    const texts = () => out.filter((m) => m.type === "text");
    radio.deliver({ kind: "channel", channel: 1, text: "Alice: trail is clear" });
    radio.deliver({ kind: "channel", channel: 1, text: "Stranger: anyone on?" });
    await until(() => texts().length === 2);
    const [alice, stranger] = texts();
    await mgr.state.sendText("thanks!", undefined, 0, { replyTo: alice.mid });
    await mgr.state.sendText("👍", undefined, 0, { replyTo: stranger.mid, reaction: true });
    await until(() => radio.sent.length === 2);
    // On the channel replied to; the reaction names Stranger's message by its hash (sent at the fake's timestamp, 1)
    expect(radio.sent).toEqual([{ channel: 1, text: "@[Alice] thanks!" }, { channel: 1, text: `@[Stranger]👍\n${longHash(1, "anyone on?")}` }]);
    expect(texts().slice(2).map(({ text, replyTo, reaction }) => ({ text, replyTo, reaction })))
      .toEqual([{ text: "thanks!", replyTo: alice.mid, reaction: undefined }, { text: "👍", replyTo: stranger.mid, reaction: true }]);
    const mine = texts()[2];
    // From the mesh: a reply to this radio, a reaction to a sender known by name only, a name with nothing to answer
    radio.deliver({ kind: "channel", channel: 1, text: "Alice: @[Demo Base] any time" });
    radio.deliver({ kind: "channel", channel: 1, text: "Alice: @[Stranger] 😂" });
    radio.deliver({ kind: "channel", channel: 0, text: "Alice: @[Nobody] hello?" });
    radio.deliver({ kind: "dm", from: fakeKey(ALICE, 0x22), text: "@[Alice] talking to myself" });
    await until(() => texts().length === 8);
    expect(texts().slice(4).map(({ text, replyTo, reaction, quote }) => ({ text, replyTo, reaction, quote }))).toEqual([
      { text: "any time", replyTo: mine.mid, reaction: undefined, quote: { from: ME, text: "thanks!" } },
      { text: "😂", replyTo: stranger.mid, reaction: true, quote: { from: 0, fromName: "Stranger", text: "anyone on?" } },
      { text: "@[Nobody] hello?", replyTo: undefined, reaction: undefined, quote: undefined },
      { text: "@[Alice] talking to myself", replyTo: undefined, reaction: undefined, quote: undefined }, // no DM from Alice before
    ]);
    // A direct reply goes back to Alice with her name
    radio.deliver({ kind: "dm", from: fakeKey(ALICE, 0x22), text: "meet at 6?" });
    await until(() => texts().length === 9);
    await mgr.state.sendText("yes", undefined, 0, { replyTo: texts()[8].mid });
    await until(() => radio.sent.length === 3);
    expect(radio.sent[2]).toEqual({ to: Buffer.from(fakeKey(ALICE, 0x22).slice(0, 6)).toString("hex"), text: "@[Alice] yes" });
  });

  it("shows the phone apps' reactions on the message they name, in either form, and reacts to direct messages their way", async () => {
    const texts = () => out.filter((m) => m.type === "text");
    const shown = (from: number) => texts().slice(from).map(({ text, replyTo, reaction }) => ({ text, replyTo, reaction }));
    radio.deliver({ kind: "channel", channel: 1, text: "Rosa: @[Sam] nice photo", ts: 1_800_000_000 });
    radio.deliver({ kind: "dm", from: fakeKey(ALICE, 0x22), text: "see you", ts: 1_800_000_050 });
    await until(() => texts().length === 2);
    const [rosa, alice] = texts();
    await mgr.state.sendText("asher on the trail", undefined, 1);
    await until(() => radio.sent.length === 1);
    const mine = texts()[2], sentAt = radio.sentTs[0];
    // The short form hashes the text as it went (a reply's "@[Name] " included) with the sender's name and time;
    // the long form hashes the text and time. One that names nothing saved shows as its emoji.
    radio.deliver({ kind: "channel", channel: 1, text: `Sam: r:${shortHash(1_800_000_000, "Rosa", "@[Sam] nice photo")}:00` });
    radio.deliver({ kind: "channel", channel: 1, text: `Sam: @[Rosa]🔥\n${longHash(1_800_000_000, "@[Sam] nice photo")}` });
    radio.deliver({ kind: "channel", channel: 1, text: `Rosa: r:${shortHash(sentAt, "Demo Base", "asher on the trail")}:01` });
    radio.deliver({ kind: "dm", from: fakeKey(ALICE, 0x22), text: `r:${shortHash(1_800_000_050, undefined, "see you")}:02` });
    radio.deliver({ kind: "channel", channel: 2, text: `Sam: r:${shortHash(1_800_000_000, "Rosa", "@[Sam] nice photo")}:00` }); // another channel
    await until(() => texts().length === 8);
    expect(shown(3)).toEqual([
      { text: "👍", replyTo: rosa.mid, reaction: true },
      { text: "🔥", replyTo: rosa.mid, reaction: true },
      { text: "❤️", replyTo: mine.mid, reaction: true },
      { text: "😂", replyTo: alice.mid, reaction: true },
      { text: "👍", replyTo: undefined, reaction: undefined },
    ]);
    // Reacting to a direct message: the emoji and the hash, no name
    await mgr.state.sendText("👍", undefined, 0, { replyTo: alice.mid, reaction: true });
    await until(() => radio.sent.length === 2);
    expect(radio.sent[1]).toEqual({ to: Buffer.from(fakeKey(ALICE, 0x22).slice(0, 6)).toString("hex"), text: `👍\n${longHash(1_800_000_050, "see you")}` });
    // The hashes are kept with the messages, so reactions still find them after a restart
    const db = mgr.state.database!;
    expect(db.message(rosa.mid)?.react).toEqual({ short: shortHash(1_800_000_000, "Rosa", "@[Sam] nice photo"), long: longHash(1_800_000_000, "@[Sam] nice photo") });
    expect(db.message(mine.mid)?.react?.short).toBe(shortHash(sentAt, "Demo Base", "asher on the trail"));
  });

  it("refuses a direct message to a node whose key it doesn't have, and what the radio can't do", async () => {
    await expect(mgr.state.sendText("hello?", 0x0badf00d, 0)).rejects.toThrow(/key isn't known yet/);
    expect(() => mgr.state.refreshNode(ALICE)).toThrow(/isn't available/);
  });

  it("shows nodes heard advertising that aren't in the radio's contacts, and adds and removes contacts", async () => {
    const s = mgr.state, CAR = 0x66778899, results = () => out.filter((m) => m.type === "contact");
    expect(s.nodes.get(ALICE)!.contact).toBe(true);
    expect(s.nodes.get(ME)!.contact).toBeUndefined();
    expect(s.snapshot()).toMatchObject({ contactsMax: 100 });
    radio.hear(rawPacket({ type: 4, payload: advertPayload(fakeKey(CAR, 0x55), "Car Kit", { type: 2, lat: 40.2, lon: -105.2 }) }));
    await until(() => s.nodes.has(CAR));
    expect(s.nodes.get(CAR)).toMatchObject({ name: "Car Kit", short: "CarK", role: "REPEATER", lat: 40.2, lon: -105.2, contact: false });
    radio.hear(rawPacket({ type: 4, payload: advertPayload(fakeKey(0x0a0b0c0d, 0x56), "Odd", { type: 9 }) }));
    await until(() => out.filter((m) => m.type === "packet").length === 2);
    expect(s.nodes.has(0x0a0b0c0d)).toBe(false);                     // not a node type MeshCore has: likely damaged

    radio.maxContacts = 2;                                            // the radio's list is full
    await s.setInRadio(CAR, true);
    expect(results().slice(-2)).toEqual([
      { type: "contact", num: CAR, action: "add", state: "sending" },
      { type: "contact", num: CAR, action: "add", state: "fail", error: "The radio's contact list is full: remove some first" }]);
    await s.setInRadio(RELAY, false);
    expect(radio.opts.contacts!.map((c) => c.name)).toEqual(["Alice"]);
    expect(s.nodes.get(RELAY)).toMatchObject({ name: "Ridge Relay", contact: false });   // still in the app
    await s.setInRadio(CAR, true);
    expect(results().at(-1)).toEqual({ type: "contact", num: CAR, action: "add", state: "ok" });
    expect(radio.opts.contacts!.find((c) => numOfKey(c.key) === CAR)).toMatchObject({ name: "Car Kit", type: 2, lat: 40.2, lon: -105.2 });
    expect(s.nodes.get(CAR)!.contact).toBe(true);
    expect(out.filter((m) => m.type === "node" && m.node.num === CAR).at(-1).node.contact).toBe(true);

    await s.setInRadio(0x0badf00d, true);
    expect(results().at(-1)).toMatchObject({ state: "fail", error: expect.stringMatching(/key isn't known yet/) });
    // the radio dropped one to make room for another (newer firmware)
    radio.push(Uint8Array.of(0x8f, ...fakeKey(ALICE, 0x22)));
    await until(() => s.nodes.get(ALICE)!.contact === false);
  });

  it("takes stale nodes off the radio's contacts when clearing them", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    try {
      mgr.state.refreshNodes(true);                                   // Ridge Relay last advertised long ago
      await until(() => out.some((m) => m.type === "nodesRefresh" && m.state === "done"));
      expect(out.find((m) => m.type === "nodesRefresh" && m.state === "done")).toMatchObject({ removed: 1 });
      await until(() => radio.opts.contacts!.length === 1);
      expect(radio.opts.contacts![0].name).toBe("Alice");
      await until(() => log.mock.calls.some((c) => c[0] === "[meshcore] removed 1 stale contact(s) from the radio"));
    } finally { log.mockRestore(); }
  });

  it("knows how many hops away a contact is from the radio's route to it", async () => {
    radio.opts.contacts = radio.opts.contacts!.map((c) => (numOfKey(c.key) === RELAY ? { ...c, outPath: [] } : { ...c, outPath: [0x7f, 0x2c] }));
    mgr.state.refreshNodes(false);
    await until(() => mgr.state.nodes.get(RELAY)!.hopsAway === 0);
    expect(mgr.state.nodes.get(ALICE)!.hopsAway).toBe(2);
  });

  it("sets the radio's clock when it is off by more than a minute", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    const syncClock = () => (mgr.state.driver as any).syncClock();
    try {
      radio.clockOffsetSecs = 30;                                    // close enough: left alone
      await syncClock();
      expect(radio.received.some((f) => f[0] === 6)).toBe(false);
      radio.clockOffsetSecs = -3 * 86_400;                           // a radio that restarted without a clock chip
      await syncClock();
      expect(Math.abs(radio.clockOffsetSecs)).toBeLessThanOrEqual(1);
      expect(log).toHaveBeenCalledWith("[meshcore] The radio's clock was 3 days behind; set it to this PC's time");
      radio.clockOffsetSecs = null;                                  // older firmware: no harm done
      await syncClock();
    } finally { log.mockRestore(); }
  });

  // Regression: messages stopped arriving while the radio still heard them; if its "messages waiting" signal is lost,
  // the battery check (every 5 minutes) asks for waiting messages anyway.
  it("fetches waiting messages the radio didn't announce, with the battery check", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      await until(() => !(mgr.state.driver as any).draining);                // the fetch at connect is done
      radio.queue.push({ kind: "dm", from: fakeKey(ALICE, 0x22), text: "quietly queued" });   // no "waiting" signal
      await new Promise((r) => setTimeout(r, 100));
      expect(out.some((m) => m.type === "text" && m.text === "quietly queued")).toBe(false);
      await (mgr.state.driver as any).pollBattery();
      await until(() => out.some((m) => m.type === "text" && m.text === "quietly queued"));
      await until(() => warn.mock.calls.length > 0);
      expect(warn).toHaveBeenCalledWith("[meshcore] fetched 1 waiting message the radio hadn't announced");
      warn.mockClear();
      await (mgr.state.driver as any).pollBattery();                          // nothing waiting: nothing to say
      await new Promise((r) => setTimeout(r, 100));
      expect(warn).not.toHaveBeenCalled();
    } finally { warn.mockRestore(); }
  });

  it("works out this radio's channel use from its airtime counters", async () => {
    const d = mgr.state.driver as any, s = mgr.state;
    d.lastAir.t -= 100_000;                                          // the last poll was 100 s ago...
    radio.radioStats = { noise: -105, tx: 5, rx: 20 };               // ...since then: 5 s sending, 20 s receiving
    await d.pollBattery();
    expect(s.nodes.get(ME)).toMatchObject({ channelUtil: 25, airUtilTx: 5, noise: -105 });
    const used = () => s.database!.telemetryFor(ME).filter((r) => r.channelUtil != null);
    expect(used()).toEqual([expect.objectContaining({ voltage: 3.95, channelUtil: 25, airUtilTx: 5 })]); // one row with both
    radio.radioStats = { noise: -105, tx: 1, rx: 1 };                // counters went back: the radio restarted, no reading
    d.lastAir.t -= 100_000;
    await d.pollBattery();
    expect(used()).toHaveLength(1);
    radio.radioStats = null;                                         // older firmware: asked once, then not again
    await d.pollBattery(); await d.pollBattery();
    expect(radio.received.filter((f) => f[0] === 56)).toHaveLength(4);
    expect(s.nodes.get(ME)!.battery).toBe(72);
  });

  it("sends this radio's advert for Scan, once every 10 minutes", async () => {
    const scans = () => out.filter((m) => m.type === "scan");
    mgr.state.scanNodes();
    await until(() => scans().some((m) => m.state === "done"));
    expect(radio.adverts).toBe(1);
    expect(scans()).toEqual([
      { type: "scan", state: "sent", advert: true, readyAt: expect.any(Number) },
      { type: "scan", state: "done", advert: true, readyAt: expect.any(Number) },
    ]);
    expect(scans()[0].readyAt - Date.now()).toBeGreaterThan(9 * 60_000);
    expect(mgr.state.snapshot()).toMatchObject({ scanReadyAt: scans()[0].readyAt });
    expect(() => mgr.state.scanNodes()).toThrow(/^Wait 10 min: one advert every 10 minutes/);
    expect(radio.adverts).toBe(1);
  });

  it("keeps favorites in the app, and re-reads the contacts on refresh", async () => {
    await mgr.state.setFavorite(ALICE, true);
    expect(mgr.state.nodes.get(ALICE)!.fav).toBe(true);
    radio.opts.contacts!.push({ key: fakeKey(0x66778899, 0x55), name: "Mesa Lookout", type: 2 });
    mgr.state.refreshNodes();
    await until(() => out.some((m) => m.type === "nodesRefresh" && m.state === "done"));
    expect(out.find((m) => m.type === "nodesRefresh" && m.state === "done")).toMatchObject({ added: 1, removed: 0 });
    expect(mgr.state.nodes.get(0x66778899)?.name).toBe("Mesa Lookout");
  });

  it("adds a node that advertises, and marks a known one as heard", async () => {
    radio.advertNew({ key: fakeKey(0x55aa55aa, 0x44), name: "Car Kit", type: 1, lat: 40.1, lon: -105.1 });
    await until(() => mgr.state.nodes.has(0x55aa55aa));
    expect(mgr.state.nodes.get(0x55aa55aa)).toMatchObject({ name: "Car Kit", lat: 40.1, contact: false }); // heard, not added
    expect(out).toContainEqual(expect.objectContaining({ type: "alert" }));
    const before = mgr.state.nodes.get(RELAY)!.lastHeard;
    radio.advert(fakeKey(RELAY, 0x33));
    await until(() => mgr.state.nodes.get(RELAY)!.lastHeard > before);
  });

  it("shows the packets it hears as traffic, naming senders and relays when the packet says", async () => {
    const s = mgr.state, packets = () => out.filter((m) => m.type === "packet");
    const nodesBefore = s.nodes.size;
    // Alice's advert, heard straight from her (no repeaters): a heard hop Alice -> us
    radio.hear(rawPacket({ type: 4, payload: fakeKey(ALICE, 0x22) }), 6.5, -71);
    // A direct message from Alice to us, flooded through the relay
    radio.hear(rawPacket({ type: 2, path: [[0x7f]], payload: [0x1a, 0x2c, 0xaa, 0xbb] }), -3.25, -102);
    // A channel message (sender not in the packet), then a packet along a set route
    radio.hear(rawPacket({ type: 5, path: [[0x7f], [0x99]], payload: [0x11, 0x22] }));
    radio.hear(rawPacket({ type: 3, route: 2, path: [[0x2c]], payload: [1, 2, 3, 4] }));
    radio.hear(Uint8Array.of(0x05)); // unreadable: ignored
    await until(() => packets().length === 4);
    expect(packets()).toEqual([
      expect.objectContaining({ from: ALICE, to: 0xffffffff, port: "ADVERT", hops: 0, relay: null, snr: 6.5, rssi: -71, mqtt: false }),
      expect.objectContaining({ from: ALICE, to: ME, port: "TXT_MSG", hops: 1, relay: RELAY, snr: -3.25, rssi: -102 }),
      expect.objectContaining({ from: 0, to: 0xffffffff, port: "GRP_TXT", hops: 2, relay: null }),   // last repeater 0x99: not known
      expect.objectContaining({ from: 0, to: 0, port: "ACK", hops: null, relay: null }),
    ]);
    expect(s.nodes.size).toBe(nodesBefore);                     // an unknown sender doesn't become a node
    expect(s.nodes.get(ALICE)!.snr).toBe(6.5);
    expect(Date.now() - s.nodes.get(RELAY)!.lastHeard).toBeLessThan(5000); // the relay handed us a packet: heard directly
    expect(s.nodes.get(RELAY)!.snr).toBe(-3.25);
    // A flooded packet names each repeater it passed (0: one not known), for the map; others don't
    expect(packets().map((p) => p.route)).toEqual([undefined, [RELAY], [RELAY, 0], undefined]);
    expect(s.database!.recentPackets()).toHaveLength(4);              // kept in this radio's history
    expect(s.database!.recentPackets()[2].route).toEqual([RELAY, 0]);
    await until(() => s.database!.recentLinks(0).length === 2);
    expect(s.database!.recentLinks(0)).toEqual(expect.arrayContaining([
      expect.objectContaining({ a: Math.min(ALICE, ME), b: Math.max(ALICE, ME) }),
      expect.objectContaining({ a: Math.min(RELAY, ME), b: Math.max(RELAY, ME) }),
    ]));
  });

  it("counts copies of a packet passed on by repeaters as one, with a heard link for each", async () => {
    const s = mgr.state, packets = () => out.filter((m) => m.type === "packet");
    const payload = [0x1a, 0x2c, 0xaa, 0xbb];
    radio.hear(rawPacket({ type: 2, payload }), 7);                       // straight from Alice
    radio.hear(rawPacket({ type: 2, path: [[0x7f]], payload }), -2);      // and again through the relay
    radio.hear(rawPacket({ type: 2, path: [[0x7f]], payload: [0x1a, 0x2c, 0xcc, 0xdd] })); // a different message
    await until(() => packets().length === 3);
    const [a, b, c] = packets();
    expect(a).toMatchObject({ from: ALICE, hops: 0 });
    expect(a.repeat).toBeUndefined();
    expect(b).toMatchObject({ pid: a.pid, repeat: true, hops: 1, relay: RELAY });
    expect(c.pid).not.toBe(a.pid);
    expect(c.repeat).toBeUndefined();
    await until(() => s.database!.recentPackets().length === 2 && s.database!.recentPackets()[0].heard === 2);
    expect(s.database!.recentLinks(0)).toHaveLength(2);                   // Alice -> us and relay -> us
  });

  it("remembers which nodes and links a MediaMesh radio's second radio heard", async () => {
    const s = mgr.state, nodeMsgs = () => out.filter((m) => m.type === "node" && m.node.num === ALICE && m.node.mm != null);
    radio.hearOnRadio2(rawPacket({ type: 2, payload: [0x1a, 0x2c, 0x01, 0x02] }), 6);   // straight from Alice, on radio2
    radio.hearOnRadio2(rawPacket({ type: 2, payload: [0x1a, 0x2c, 0x03, 0x04] }), 6);   // again
    radio.hear(rawPacket({ type: 2, payload: [0x1a, 0x2c, 0x05, 0x06] }), 6);           // and on the main radio
    await until(() => out.filter((m) => m.type === "packet").length === 3);
    expect(s.nodes.get(ALICE)!.mm).toBeGreaterThan(Date.now() - 5000);
    expect(s.nodes.get(RELAY)!.mm).toBeUndefined();
    expect(nodeMsgs().length).toBeGreaterThan(0);                                      // the page hears of it
    await until(() => s.database!.recentLinks(0).length === 1 && s.database!.recentLinks(0)[0].count === 3);
    expect(s.database!.recentLinks(0)[0]).toMatchObject({ heard1: 1, heard2: 2 });
    s.flush();
    expect(s.database!.loadNodes().find((n) => n.num === ALICE)!.mm).toBe(s.nodes.get(ALICE)!.mm);
  });

  it("shows the radio's settings and changes them, reading back what the radio took", async () => {
    const s = mgr.state, value = (k: string) => s.settings()!.fields.find((f) => f.key === k)?.value;
    expect(s.snapshot()).toMatchObject({ caps: { settings: true } });
    expect(value("owner.name")).toBe("Demo Base");
    expect([value("radio.freq"), value("radio.bw"), value("radio.sf"), value("radio.cr"), value("radio.txPower")]).toEqual([869.525, 250, 11, 5, 22]);
    expect([value("position.lat"), value("position.lon"), value("contacts.autoAdd")]).toEqual([40.015, -105.27, true]);

    await s.saveSettings({ "owner.name": "Trail Base", "radio.bw": 62.5, "radio.sf": 7, "radio.txPower": 14, "contacts.autoAdd": false });
    expect(radio.radio).toMatchObject({ freq: 869525, bw: 62500, sf: 7, cr: 5, txPower: 14, manualAdd: 1 });
    expect([value("owner.name"), value("radio.bw"), value("radio.sf"), value("contacts.autoAdd")]).toEqual(["Trail Base", 62.5, 7, false]);
    expect(s.nodes.get(ME)).toMatchObject({ name: "Trail Base" });
    expect(out.filter((m) => m.type === "settingsSaved")).toHaveLength(1);
    const sets = radio.received.filter((f) => [8, 11, 12, 38].includes(f[0])).map((f) => f[0]);
    expect(sets).toEqual([8, 11, 12, 38]);                                            // one command per group changed

    await s.saveSettings({ "position.lat": 40.5, "position.lon": -105.5 });
    expect([radio.opts.lat, radio.opts.lon]).toEqual([40.5, -105.5]);
    expect(s.nodes.get(ME)).toMatchObject({ lat: 40.5, lon: -105.5 });
  });

  it("says which setting the radio refused, and shows what it kept", async () => {
    const s = mgr.state, value = (k: string) => s.settings()!.fields.find((f) => f.key === k)?.value;
    radio.refuse.add(12);
    await expect(s.saveSettings({ "owner.name": "Ridge", "radio.txPower": 20 })).rejects.toThrow("The radio refused the TX power");
    expect([value("owner.name"), value("radio.txPower")]).toEqual(["Ridge", 22]);     // the name went through
    await expect(s.saveSettings({ "radio.txPower": 40 })).rejects.toThrow("TX power: at most 22");
    await expect(s.saveSettings({ "radio.bw": 99 })).rejects.toThrow("Bandwidth: not one of the choices");
  });

  describe("newer settings: presets, privacy, GPS, client repeat, path hash size, and actions", () => {
    const field = (k: string) => mgr.state.settings()!.fields.find((f) => f.key === k);
    const value = (k: string) => field(k)?.value;
    const newer = async () => {                         // the same radio on newer firmware, reconnected
      radio.extras = { clientRepeat: 0, pathHashMode: 0, repeatFreqs: [[433000, 433000], [869495, 869495], [918000, 918000]] };
      radio.customVars = { gps: "0", gps_interval: "900" };
      Object.assign(radio.radio, { telemetry: (2 << 4) | (1 << 2) | 0, advertLoc: 1, multiAcks: 0 });
      radio.drop();
      await until(() => mgr.status.state === "reconnecting");
      await until(() => mgr.status.state === "connected" && field("radio.repeat") !== undefined && field("gps.on") !== undefined);
    };

    it("offers the phone apps' presets, showing the one in use, and a preset fills in the radio settings", async () => {
      expect(value("radio.preset")).toBe("EU/UK (Long Range)");                       // 869.525 MHz, 250 kHz, SF11, CR5
      const opt = field("radio.preset")!.options!.find((o) => o.value === "USA/Canada")!;
      expect(opt.sets).toEqual({ "radio.freq": 910.525, "radio.bw": 62.5, "radio.sf": 7, "radio.cr": 5 });
      await mgr.state.saveSettings({ "radio.preset": "USA/Canada" });                  // on its own: the server fills in the rest
      expect(radio.radio).toMatchObject({ freq: 910525, bw: 62500, sf: 7, cr: 5 });
      expect(value("radio.preset")).toBe("USA/Canada");
      await mgr.state.saveSettings({ "radio.sf": 8 });
      expect(value("radio.preset")).toBe("");                                          // none matches: Custom
    });

    it("reads and saves who may ask for telemetry, the position in adverts and extra confirmations, in one command", async () => {
      await newer();
      expect([value("privacy.base"), value("privacy.location"), value("privacy.sensors"), value("privacy.advertPosition"), value("privacy.multiAck")])
        .toEqual([0, 1, 2, true, false]);
      expect(field("privacy.base")!.options!.map((o) => o.label)).toEqual(["Nobody", "Only contacts you allow", "Everyone"]);
      radio.received.length = 0;
      await mgr.state.saveSettings({ "privacy.base": 2, "privacy.multiAck": true });
      expect(radio.received.filter((f) => f[0] === 38).map((f) => [...f])).toEqual([[38, 0, (2 << 4) | (1 << 2) | 2, 1, 1]]); // the others kept as they were
      expect([value("privacy.base"), value("privacy.multiAck"), value("contacts.autoAdd")]).toEqual([2, true, true]);
      await mgr.state.saveSettings({ "contacts.autoAdd": false });
      expect(radio.radio).toMatchObject({ manualAdd: 1, telemetry: (2 << 4) | (1 << 2) | 2, advertLoc: 1, multiAcks: 1 }); // not reset by it
    });

    it("shows GPS settings only on radios that have them, and saves them as the radio's custom settings", async () => {
      expect(field("gps.on")).toBeUndefined();                                         // older firmware: none
      await newer();
      expect([value("gps.on"), value("gps.interval")]).toEqual([false, 900]);
      expect(field("gps.on")!.section).toBe("Location & GPS");
      await mgr.state.saveSettings({ "gps.on": true, "gps.interval": 300 });
      expect(radio.customVars).toEqual({ gps: "1", gps_interval: "300" });
      expect([value("gps.on"), value("gps.interval")]).toEqual([true, 300]);
    });

    it("turns client repeat on with the radio settings, and sets the path hash size, on firmware that has them", async () => {
      expect([field("radio.repeat"), field("advanced.pathHash")]).toEqual([undefined, undefined]);
      await newer();
      expect(field("radio.repeat")!.help).toContain("(433, 869.495, 918 MHz)");      // the frequencies it allows
      await mgr.state.saveSettings({ "radio.preset": "Off-Grid 869", "radio.repeat": true });
      expect(radio.radio).toMatchObject({ freq: 869495, bw: 250000, sf: 11, cr: 8 });
      expect(radio.extras!.clientRepeat).toBe(1);
      expect(value("radio.repeat")).toBe(true);                                        // read back from the radio
      expect(value("advanced.pathHash")).toBe(1);
      await mgr.state.saveSettings({ "advanced.pathHash": 2 });
      expect(radio.extras!.pathHashMode).toBe(1);
      expect(value("advanced.pathHash")).toBe(2);
    });

    it("syncs the clock, reboots, forgets routes and removes contacts, with progress", async () => {
      const s = mgr.state, progress: [number, number][] = [];
      expect(s.settings()!.actions!.map((a) => [a.key, !!a.confirm, !!a.danger])).toEqual(
        [["syncClock", false, false], ["reboot", true, false], ["forgetRoutes", true, false], ["removeContacts", true, true]]);
      radio.clockOffsetSecs = -125;
      expect(await s.radioAction("syncClock", () => {})).toBe("Its clock was 2 min behind; set it to this PC's time");
      expect(Math.abs(radio.clockOffsetSecs!)).toBeLessThanOrEqual(1);
      const before = radio.pathResets, inRadio = radio.opts.contacts!.length;
      expect(await s.radioAction("forgetRoutes", (d, t) => progress.push([d, t]))).toBe(`Forgot the routes to ${inRadio} contacts`);
      expect(radio.pathResets - before).toBe(inRadio);
      expect(progress.at(-1)).toEqual([inRadio, inRadio]);
      expect(await s.radioAction("removeContacts", () => {})).toBe(`Removed ${inRadio} contacts`);
      expect(radio.opts.contacts).toEqual([]);
      expect(s.nodes.get(ALICE)!.contact).toBe(false);                               // still shown, not in the radio
      expect(await s.radioAction("reboot", () => {})).toBe("Restarting: Watch reconnects to it by itself");
      await until(() => radio.reboots === 1);
      await expect(s.radioAction("explode", () => {})).rejects.toThrow("Unknown action: explode");
    });
  });

  describe("the radio's own command line", () => {
    const saved = MESHCORE.commandTimeoutMs;
    afterEach(() => { MESHCORE.commandTimeoutMs = saved; });

    it("runs commands on it and shows its replies, staying connected", async () => {
      const s = mgr.state, log = vi.spyOn(console, "log");
      try {
        expect(s.snapshot()).toMatchObject({ caps: { radioCommand: true } });
        radio.radioCli = (cmd) => cmd === "get tx.media" ? "> auto (active=radio2)" : cmd === "ver" ? "1.19.0.2-halo-keym" : "Unknown command";
        expect(await s.radioCommand("  get tx.media ")).toBe("> auto (active=radio2)");
        expect(radio.radioCommands).toEqual([expect.stringMatching(/^[0-9A-F]{2}\|get tx\.media$/)]);
        // Two at once: each gets its own reply, by its tag
        expect(await Promise.all([s.radioCommand("ver"), s.radioCommand("frob")])).toEqual(["1.19.0.2-halo-keym", "Unknown command"]);
        expect(new Set(radio.radioCommands.map((c) => c.slice(0, 3))).size).toBe(3);
        // Firmware that doesn't copy the tag
        radio.radioCliTags = false;
        expect(await s.radioCommand("ver")).toBe("1.19.0.2-halo-keym");
        expect(mgr.status.state).toBe("connected");
        // meshcore.js doesn't know the reply: it isn't logged as an unknown frame (its bytes could be a password)
        expect(log.mock.calls.some((c) => /unhandled frame/.test(String(c[0])))).toBe(false);
      } finally { log.mockRestore(); }
    });

    it("never asks for the radio's private key, and takes one line at a time", () => {
      const s = mgr.state;
      radio.radioCli = () => "OK";
      expect(() => s.radioCommand("GET prv.key")).toThrow("Watch doesn't show the radio's private key");
      expect(() => s.radioCommand("  ")).toThrow("Enter a command");
      expect(() => s.radioCommand("ver\nreboot")).toThrow("One command at a time");
      expect(() => s.radioCommand("set name " + "x".repeat(150))).toThrow("Commands are at most 150 bytes");
      expect(radio.radioCommands).toEqual([]);
    });

    it("says when the radio's firmware has none, or doesn't answer", async () => {
      const s = mgr.state;
      await expect(s.radioCommand("ver")).rejects.toThrow("This radio's firmware has no command line Watch can use: update its firmware");
      MESHCORE.commandTimeoutMs = 200;
      radio.radioCli = (cmd) => (cmd === "slow" ? null : "OK");
      await expect(s.radioCommand("slow")).rejects.toThrow(/^No answer from the radio within/);
      expect(await s.radioCommand("ver")).toBe("OK");                               // the next one isn't held up
    });

    it("takes a restart the radio doesn't answer as sent", async () => {
      radio.radioCli = (cmd) => { if (cmd === "reboot") { setTimeout(() => radio.drop(), 20); return null; } return "OK"; };
      expect(await mgr.state.radioCommand("reboot")).toBe("Sent: the radio restarts now");
      await until(() => mgr.status.state === "connected");
    });
  });

  describe("region (flood scope)", () => {
    const key = (name: string) => Buffer.from(createHash("sha256").update(`#${name}`).digest().subarray(0, 16));
    const value = () => mgr.state.settings()!.fields.find((f) => f.key === "region.name");
    const session = () => (radio.scope.session ? Buffer.from(radio.scope.session) : radio.scope.session);
    const reconnect = async () => {
      radio.drop();
      await until(() => mgr.status.state === "reconnecting");
      await until(() => mgr.status.state === "connected" && value() !== undefined);
    };

    it("tags messages with the region saved on the radio, and saves a new one there", async () => {
      expect(regionKey("sea")).toEqual(key("sea"));
      expect(value()).toMatchObject({ value: "", section: "Channels & regions" });           // none saved yet
      expect(session()).toBeNull();                                               // and any left by the phone app cleared

      await mgr.state.saveSettings({ "region.name": "#sea" });                   // the "#" is optional
      expect(radio.scope.saved).toEqual({ name: "sea", key: new Uint8Array(key("sea")) });
      expect(session()).toEqual(key("sea"));
      expect(value()!.value).toBe("sea");

      radio.scope.session = new Uint8Array(16).fill(9);                         // the phone app set its own, then the radio reconnects
      await reconnect();
      expect(value()!.value).toBe("sea");
      expect(session()).toEqual(key("sea"));

      await mgr.state.saveSettings({ "region.name": "" });                       // blank: none
      expect(radio.scope.saved).toBeUndefined();
      expect(session()).toBeNull();
      await expect(mgr.state.saveSettings({ "region.name": "w wa" })).rejects.toThrow("Region: one name, without spaces");
    });

    it("keeps the region itself, and sets it on every connect, when the firmware can't save one", async () => {
      radio.savesRegion = false;
      await reconnect();
      expect(value()!.help).toMatch(/sets it each time it connects/);
      await mgr.state.saveSettings({ "region.name": "w-wa" });
      expect(radio.scope.saved).toBeUndefined();
      expect(session()).toEqual(key("w-wa"));
      expect(mgr.state.database!.getMeta("region")).toBe("w-wa");

      radio.scope.session = undefined;                                           // the radio restarted
      await reconnect();
      expect(value()!.value).toBe("w-wa");
      expect(session()).toEqual(key("w-wa"));
    });

    it("names the region a heard packet is tagged with: its own, ones listed in the settings, or not known", async () => {
      const packets = () => out.filter((m) => m.type === "packet");
      const tagged = (name: string, payload: number[]) => rawPacket({ type: 4, scope: regionCode(regionKey(name), 4, Uint8Array.from(payload)), payload });
      await mgr.state.saveSettings({ "region.name": "sea" });
      expect(mgr.state.settings()!.fields.find((f) => f.key === "region.labels")).toMatchObject({ value: "", section: "Channels & regions", optional: true });
      radio.hear(tagged("sea", [1, 1]));                                          // the radio's own region
      radio.hear(tagged("pnw", [2, 2]));                                          // not listed yet
      radio.hear(rawPacket({ type: 4, payload: [3, 3] }));                       // not tagged
      await until(() => packets().length === 3);
      expect(packets().map((p) => p.region)).toEqual(["sea", "", undefined]);

      await mgr.state.saveSettings({ "region.labels": "#pnw, wa" });
      expect(mgr.state.settings()!.fields.find((f) => f.key === "region.labels")!.value).toBe("pnw wa");
      expect(mgr.state.database!.getMeta("regionLabels")).toBe("pnw wa");      // kept with this radio's history
      radio.hear(tagged("pnw", [4, 4]));
      radio.hear(tagged("wa", [5, 5]));
      await until(() => packets().length === 5);
      expect(packets().slice(3).map((p) => p.region)).toEqual(["pnw", "wa"]);
      expect(mgr.state.database!.recentPackets().map((p) => p.region)).toEqual(["sea", "", undefined, "pnw", "wa"]);
    });

    describe("a region per channel", () => {
      const field = (i: number) => mgr.state.settings()!.fields.find((f) => f.key === `region.ch.${i}`);
      const named = (...names: string[]) => { for (const n of names) radio.scopeNames.set(key(n).toString("hex"), n); };
      const texts = () => out.filter((m) => m.type === "text");
      const sendOn = async (text: string, channel: number) => {
        const n = out.filter((m) => m.type === "textStatus").length;
        await mgr.state.sendText(text, undefined, channel);
        await until(() => out.filter((m) => m.type === "textStatus").length > n);
        return texts().find((m) => m.text === text);
      };

      it("offers a menu for each channel, and sends in its region, putting the radio's own back after", async () => {
        named("sea", "pnw");
        await mgr.state.saveSettings({ "region.name": "sea", "region.labels": "pnw wa" });
        expect(field(0)).toMatchObject({ label: "Public", section: "Channels & regions", value: "" });
        expect(field(1)!.label).toBe("Hikers");
        expect(field(2)).toBeUndefined();                                         // an empty slot
        // firmware 8 keeps a region and has no untagged command: no "No region"
        expect(field(1)!.options!.map((o) => o.value)).toEqual(["", "pnw", "wa"]);
        expect(field(1)!.options![0].label).toBe("Default (sea)");
        await expect(mgr.state.saveSettings({ "region.ch.1": "-" })).rejects.toThrow();

        await mgr.state.saveSettings({ "region.ch.1": "pnw" });
        expect(field(1)!.value).toBe("pnw");
        expect(JSON.parse(mgr.state.database!.getMeta("channelRegions")!)).toEqual({ Hikers: "pnw" }); // by name: slots can move

        radio.scopeLog = [];
        const hikers = await sendOn("trail is clear", 1);
        const pub = await sendOn("hello all", 0);                                 // the default region: nothing to change
        expect(radio.scopeLog).toEqual(["scope pnw", "send 1", "scope sea", "send 0"]);
        expect(radio.scope.session).toEqual(new Uint8Array(key("sea")));          // left in the radio's own
        expect(hikers.path).toEqual({ region: "pnw" });                           // each message keeps its region
        expect(pub.path).toEqual({ region: "sea" });
        expect(mgr.state.database!.message(hikers.mid)!.path).toEqual({ region: "pnw" });

        // copies passed on keep it too
        radio.hear(rawPacket({ type: 5, path: [[0x7f]], payload: sealChannelText(new Uint8Array(16).fill(7), "Demo Base: hello all") }));
        await until(() => out.some((m) => m.type === "messagePath" && m.mid === pub.mid));
        expect(mgr.state.database!.message(pub.mid)!.path).toMatchObject({ region: "sea", copies: [{ route: [{ id: "7f", num: RELAY }] }] });

        await mgr.state.saveSettings({ "region.ch.1": "" });                     // back to the default
        expect(JSON.parse(mgr.state.database!.getMeta("channelRegions")!)).toEqual({});
      });

      it("sends untagged on 'No region' where the firmware can (12 on, or one that doesn't keep a region)", async () => {
        named("sea");
        radio.opts.firmwareVer = 12;
        await reconnect();
        await mgr.state.saveSettings({ "region.name": "sea" });
        expect(field(0)!.options!.map((o) => o.value)).toEqual(["", "-"]);
        await mgr.state.saveSettings({ "region.ch.0": "-" });
        radio.scopeLog = [];
        const m = await sendOn("untagged one", 0);
        expect(radio.scopeLog).toEqual(["scope none", "send 0", "scope sea"]);
        expect(m.path).toEqual({ region: "-" });
        radio.scopeLog = [];
        await mgr.state.driver.sendMediaPiece!(0, Uint8Array.of(1, 2, 3));        // photo pieces too
        expect(radio.scopeLog).toEqual(["scope none", "send 0", "scope sea"]);

        radio.opts.firmwareVer = 8; radio.savesRegion = false;                    // older, and it can't keep a region: clearing it is none
        await reconnect();
        await mgr.state.saveSettings({ "region.name": "sea" });                   // kept by the app now
        expect(field(0)!.options!.map((o) => o.value)).toEqual(["", "-"]);
        radio.scopeLog = [];
        await sendOn("untagged two", 0);
        expect(radio.scopeLog).toEqual(["scope clear", "send 0", "scope sea"]);
      });

      it("names the region a channel message from someone else was tagged with", async () => {
        await mgr.state.saveSettings({ "region.name": "sea", "region.labels": "pnw" });
        const pub = new Uint8Array(16).fill(7), sealed = sealChannelText(pub, "Alice: tagged pnw"), plain = sealChannelText(pub, "Alice: not tagged");
        radio.hear(rawPacket({ type: 5, scope: regionCode(regionKey("pnw"), 5, sealed), payload: sealed }));
        radio.hear(rawPacket({ type: 5, payload: plain }));
        await until(() => out.filter((m) => m.type === "packet").length >= 2);
        radio.deliver({ kind: "channel", channel: 0, text: "Alice: tagged pnw" });
        radio.deliver({ kind: "channel", channel: 0, text: "Alice: not tagged" });
        await until(() => texts().length === 2);
        expect(texts()[0].path.region).toBe("pnw");
        expect(texts()[1].path.region).toBeUndefined();
      });
    });

    it("marks packets a MediaMesh radio heard on its second radio", async () => {
      const packets = () => out.filter((m) => m.type === "packet");
      radio.hearOnRadio2(rawPacket({ type: 4, payload: [6, 6] }));
      radio.hear(rawPacket({ type: 4, payload: [7, 7] }));                       // the marker only covers the log right after it
      radio.push(Uint8Array.of(0x92, 0xa0));                                     // a marker for another profile: not radio2
      radio.hear(rawPacket({ type: 4, payload: [8, 8] }));
      await until(() => packets().length === 3);
      expect(packets().map((p) => p.radio2)).toEqual([true, undefined, undefined]);
      expect(mgr.state.database!.recentPackets().map((p) => p.radio2)).toEqual([true, undefined, undefined]);
    });

    it("still connects to firmware without regions", async () => {
      radio.regions = false;
      await reconnect();
      expect(value()!.value).toBe("");
      expect(mgr.state.nodes.get(ALICE)?.name).toBe("Alice");
    });
  });

  // Regression: over Bluetooth a long contact list took longer than the 15 s limit for one command, so setup failed
  // ("The radio didn't answer (contacts)") and started over, every time.
  describe("a long contact list", () => {
    const saved = MESHCORE.commandTimeoutMs;
    const many = Array.from({ length: 6 }, (_, i) => ({ key: fakeKey(0x30000001 + i, 0x40 + i), name: `Node ${i}`, type: 1 }));
    beforeEach(() => { MESHCORE.commandTimeoutMs = 300; });
    afterEach(() => { MESHCORE.commandTimeoutMs = saved; radio.contactGapMs = 0; radio.contactsStopAfter = Infinity; });
    const reconnect = async () => {
      await mgr.disconnect(false);
      await mgr.connect({ kind: "meshcore", mode: "tcp", target: `127.0.0.1:${port}` });
    };

    it("is read in full while contacts keep coming, however long it takes in all", async () => {
      radio.opts.contacts!.push(...many);
      radio.contactGapMs = 150;                                          // 9 frames: 1.35 s, over 4× the limit
      const log = vi.spyOn(console, "log").mockImplementation(() => {}), warn = vi.spyOn(console, "warn").mockImplementation(() => {});
      try {
        await reconnect();
        await until(() => mgr.status.state === "connected");
        // Connected before they were all read: they are read after (the app is usable meanwhile)
        expect(mgr.state.nodes.get(0x30000006)).toBeUndefined();
        const read = () => log.mock.calls.flat().find((l) => typeof l === "string" && l.startsWith("[meshcore] contacts "));
        await until(() => !!read(), 5000);
        expect(read()).toMatch(/^\[meshcore\] contacts 1\.\ds \(8(, 8 changed)?\), read after connecting$/);
        expect(mgr.state.nodes.get(0x30000006)?.name).toBe("Node 5");
      } finally { log.mockRestore(); warn.mockRestore(); }
    });

    it("come after the messages waiting on the radio, which don't wait for them", async () => {
      radio.opts.contacts!.push(...many);
      radio.contactGapMs = 150;
      const log = vi.spyOn(console, "log").mockImplementation(() => {}), warn = vi.spyOn(console, "warn").mockImplementation(() => {});
      try {
        await mgr.disconnect(false);
        radio.queue.push({ kind: "dm", from: fakeKey(0x30000003, 0x43), text: "while you were away" });
        out.length = 0;
        await mgr.connect({ kind: "meshcore", mode: "tcp", target: `127.0.0.1:${port}` });
        await until(() => out.some((m) => m.type === "text" && m.text === "while you were away"));
        expect(log.mock.calls.flat().some((l) => typeof l === "string" && l.startsWith("[meshcore] contacts "))).toBe(false);
        expect(out.find((m) => m.type === "text" && m.text === "while you were away")?.from).toBe(0x30000003);
        await until(() => log.mock.calls.flat().some((l) => typeof l === "string" && l.startsWith("[meshcore] contacts ")), 5000);
        expect(mgr.state.nodes.get(0x30000003)?.name).toBe("Node 2");     // its name, once the contacts are read
      } finally { log.mockRestore(); warn.mockRestore(); }
    });

    it("are said not read when the radio stops sending them; it stays connected", async () => {
      radio.opts.contacts!.push(...many);
      radio.contactsStopAfter = 3;
      const log = vi.spyOn(console, "log").mockImplementation(() => {}), warn = vi.spyOn(console, "warn").mockImplementation(() => {});
      try {
        await reconnect();
        await until(() => warn.mock.calls.flat().some((l) => typeof l === "string" &&
          /couldn't read the radio's contacts after connecting: The radio didn't answer \(contacts, after 3\)/.test(l)));
        expect(mgr.status.state).toBe("connected");
      } finally { log.mockRestore(); warn.mockRestore(); }
    });
  });

  // Reading all of a radio's contacts over Bluetooth takes about 0.13 s each (34.6 s for 269), on every connect
  describe("contacts changed since the last read", () => {
    const reconnect = async () => {
      // The contacts are read after connecting: wait for the line saying that read ended
      const mine = !vi.isMockFunction(console.log), log = mine ? vi.spyOn(console, "log").mockImplementation(() => {}) : console.log as any;
      const read = () => log.mock.calls.flat().filter((l: unknown) => typeof l === "string" && l.startsWith("[meshcore] contacts ")).length;
      const before = read();
      try {
        await mgr.disconnect(false);
        await mgr.connect({ kind: "meshcore", mode: "tcp", target: `127.0.0.1:${port}` });
        await until(() => mgr.status.state === "connected");
        await until(() => read() > before);
      } finally { if (mine) log.mockRestore(); }
    };
    const contact = (num: number) => radio.opts.contacts!.find((c) => numOfKey(c.key) === num)!;
    beforeEach(async () => {
      contact(RELAY).lastMod = 1000; contact(RELAY).outPath = [0x55];   // a repeater one hop away, through 55
      contact(ALICE).lastMod = 2000;
      mgr.state.refreshNodes(false);                                    // a full read: saves them with their change times
      await until(() => out.some((m) => m.type === "nodesRefresh" && m.state === "done"));
      radio.contactRequests = [];
    });

    it("are the only ones read on the next connect; the others, routes included, come from the saved copy", async () => {
      const log = vi.spyOn(console, "log").mockImplementation(() => {});
      try {
        await reconnect();
        expect(radio.contactRequests).toEqual([1999]);                  // from just before the latest change seen
        expect(log.mock.calls.flat().join("\n")).toMatch(/contacts \d+\.\ds \(2, 1 changed\)/);
      } finally { log.mockRestore(); }
      expect(mgr.state.nodes.get(RELAY)).toMatchObject({ name: "Ridge Relay", contact: true, hopsAway: 1 });
      mgr.state.ping(RELAY);                                            // its route, from the saved copy
      await until(() => radio.tracePaths.length === 1);
      expect(radio.tracePaths[0]).toEqual([0x55, 0x7f, 0x55]);

      contact(ALICE).name = "Alice 2"; contact(ALICE).lastMod = 3000;   // renamed on the radio while away
      radio.contactRequests = [];
      await reconnect();
      expect(radio.contactRequests).toEqual([1999]);                  // the latest change seen was still 2000
      expect(mgr.state.nodes.get(ALICE)?.name).toBe("Alice 2");
    });

    it("are all read again when the radio has a different number than saved (one removed there)", async () => {
      radio.opts.contacts!.splice(radio.opts.contacts!.indexOf(contact(RELAY)), 1); // unchanged since: not sent
      const log = vi.spyOn(console, "log").mockImplementation(() => {});
      try {
        await reconnect();
        expect(radio.contactRequests).toEqual([1999, undefined]);
        expect(log.mock.calls.flat().join("\n")).toMatch(/the radio has 1 contacts, not the 2 saved and changed: reading them all/);
      } finally { log.mockRestore(); }
      expect(mgr.state.nodes.get(RELAY)?.contact).toBe(false);
    });

    it("are all read again when the radio's clock was wrong (their change times may be too)", async () => {
      radio.clockOffsetSecs = -3 * 86_400;
      const log = vi.spyOn(console, "log").mockImplementation(() => {});
      try { await reconnect(); } finally { log.mockRestore(); }
      expect(radio.contactRequests).toEqual([undefined]);
      radio.contactRequests = [];
      await reconnect();                                                // clock right again: changed ones only
      expect(radio.contactRequests).toEqual([1999]);
    });

    it("are all read when asked to refresh from the radio", async () => {
      mgr.state.refreshNodes(false);
      await until(() => radio.contactRequests.length === 1);
      expect(radio.contactRequests).toEqual([undefined]);
    });

    it("aren't read again for a contact heard while they were being read", async () => {
      radio.contactGapMs = 100;
      try {
        await mgr.disconnect(false);
        radio.contactRequests = [];
        await mgr.connect({ kind: "meshcore", mode: "tcp", target: `127.0.0.1:${port}` });
        await until(() => radio.contactRequests.length === 1);
        radio.advert(contact(ALICE).key);                               // while the read is under way
        await until(() => mgr.status.state === "connected");
        await new Promise((res) => setTimeout(res, MESHCORE.contactsDebounceMs + 300));
        expect(radio.contactRequests.length).toBe(1);
      } finally { radio.contactGapMs = 0; }
    });
  });

  it("logs a command the radio is slow to answer, and what it waited behind", async () => {
    const saved = MESHCORE.slowCommandMs, warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      MESHCORE.slowCommandMs = 150;
      await mgr.state.sendText("quick", undefined, 0);
      await until(() => out.some((m) => m.type === "textStatus"));
      expect(warn.mock.calls.flat().join("\n")).not.toMatch(/slow: "send"/);   // a radio that answers at once: nothing
      radio.answerDelayMs = 200;
      await Promise.all([mgr.state.sendText("one", undefined, 0), mgr.state.sendText("two", undefined, 0)]);
      // just the sends (a message fetch may run between them, and an earlier test's leftovers may log too)
      const sends = () => warn.mock.calls.map((c) => String(c[0])).filter((l) => l.includes('slow: "send"'));
      await until(() => sends().length === 2);
      for (const l of sends()) expect(l).toMatch(/^\[meshcore\] slow: "send" waited \d+\.\ds in line.*, then the radio took 0\.[2-9]s to answer$/);
      expect(sends()[1]).toMatch(/waited 0\.[2-9]s in line \(behind (.+, )?send 0\.[2-9]s/);   // the second waited for the first
    } finally { MESHCORE.slowCommandMs = saved; radio.answerDelayMs = 0; warn.mockRestore(); }
  });

  it("counts the copies of our own channel message that repeaters pass on", async () => {
    const pub = new Uint8Array(16).fill(7), heard = () => out.filter((m) => m.type === "textHeard");
    await mgr.state.sendText("anyone out there?", undefined, 0);
    await until(() => out.some((m) => m.type === "textStatus"));
    const id = out.find((m) => m.type === "text" && m.text === "anyone out there?").id;
    const ours = sealChannelText(pub, "Demo Base: anyone out there?");
    radio.hear(rawPacket({ type: 5, payload: sealChannelText(pub, "Alice: anyone out there?") })); // someone else's
    radio.hear(rawPacket({ type: 5, path: [[0x7f]], payload: ours }));                              // passed on by the relay
    radio.hear(rawPacket({ type: 5, path: [[0x7f], [0x99]], payload: ours }));                      // and again further out
    await until(() => heard().length === 2);
    expect(heard()).toEqual([
      { type: "textHeard", id, copies: 1, by: [RELAY] },
      { type: "textHeard", id, copies: 2, by: [RELAY] },                                            // 0x99: not a known node
    ]);
    // and the route each copy took, saved with the message
    const mid = out.find((m) => m.type === "text" && m.text === "anyone out there?").mid;
    const copies = [{ route: [{ id: "7f", num: RELAY }], snr: 0 }, { route: [{ id: "7f", num: RELAY }, { id: "99" }], snr: 0 }];
    expect(out.filter((m) => m.type === "messagePath").at(-1)).toEqual({ type: "messagePath", mid, path: { copies } });
    expect(mgr.state.database!.message(mid)!.path).toEqual({ copies });
  });

  it("counts a resend's copies on the resend, not on the first one with the same words", async () => {
    const pub = new Uint8Array(16).fill(7), heard = () => out.filter((m) => m.type === "textHeard");
    const sent = async () => { const n = out.filter((m) => m.type === "textStatus").length; await mgr.state.sendText("long one", undefined, 0); await until(() => out.filter((m) => m.type === "textStatus").length > n); };
    await sent();
    const first = out.filter((m) => m.type === "text" && m.text === "long one").at(-1).id;
    await new Promise((r) => setTimeout(r, 2100));                                                 // sent again a little later
    await sent();
    const second = out.filter((m) => m.type === "text" && m.text === "long one").at(-1).id;
    const now = Math.floor(Date.now() / 1000);
    radio.hear(rawPacket({ type: 5, path: [[0x7f]], payload: sealChannelText(pub, "Demo Base: long one", now) }));
    await until(() => heard().length === 1);
    expect(heard()[0]).toMatchObject({ id: second, copies: 1 });                                  // the resend got through
    radio.hear(rawPacket({ type: 5, path: [[0x7f]], payload: sealChannelText(pub, "Demo Base: long one", now - 2) }));
    await until(() => heard().length === 2);
    expect(heard()[1]).toMatchObject({ id: first, copies: 1 });                                   // and the first one, late
  });

  it("keeps the route a channel message took, from the packet the radio logged as it heard it", async () => {
    const pub = new Uint8Array(16).fill(7), texts = () => out.filter((m) => m.type === "text");
    radio.hear(rawPacket({ type: 5, path: [[0x99], [0x7f]], payload: sealChannelText(pub, "Alice: over the ridge") }), 5.5);
    await until(() => out.some((m) => m.type === "packet"));
    radio.deliver({ kind: "channel", channel: 0, text: "Alice: over the ridge" });
    radio.deliver({ kind: "channel", channel: 0, text: "Alice: no packet logged for this one" });
    await until(() => texts().length === 2);
    const route = [{ id: "99" }, { id: "7f", num: RELAY }];                 // 0x99: no known repeater; then Ridge Relay
    expect(texts()[0]).toMatchObject({ text: "over the ridge", path: { hops: 2, route, snr: 5.5 } });
    expect(texts()[1].path).toEqual({ hops: 0, snr: 0 });                  // only what the message itself says
    expect(mgr.state.database!.message(texts()[0].mid)!.path).toEqual({ hops: 2, route, snr: 5.5 });
  });

  it("counts the copies of someone else's channel message repeaters pass on as its repeats, before and after it arrives", async () => {
    const pub = new Uint8Array(16).fill(7), texts = () => out.filter((m) => m.type === "text");
    const paths = () => out.filter((m) => m.type === "messagePath");
    const sealed = sealChannelText(pub, "Alice: smoke to the north");
    radio.hear(rawPacket({ type: 5, path: [[0x7f]], payload: sealed }), 4);
    radio.hear(rawPacket({ type: 5, path: [[0x7f], [0x99]], payload: sealed }), 2);   // a second repeater passed it on
    await until(() => out.filter((m) => m.type === "packet").length === 2);
    radio.deliver({ kind: "channel", channel: 0, text: "Alice: smoke to the north" });
    await until(() => texts().length === 1);
    const route = [{ id: "7f", num: RELAY }];
    expect(texts()[0]).toMatchObject({ text: "smoke to the north", path: { hops: 1, route, snr: 4, repeats: 1 } });
    const mid = texts()[0].mid;
    radio.hear(rawPacket({ type: 5, path: [[0x99], [0x7f], [0x42]], payload: sealed }), 1);
    await until(() => paths().length === 1);
    expect(paths()[0]).toEqual({ type: "messagePath", mid, path: { hops: 1, route, snr: 4, repeats: 2 } });
    expect(mgr.state.database!.message(mid)!.path).toEqual({ hops: 1, route, snr: 4, repeats: 2 });
    // a different message isn't counted
    radio.hear(rawPacket({ type: 5, path: [[0x7f]], payload: sealChannelText(pub, "Bob: all clear") }));
    await until(() => out.filter((m) => m.type === "packet").length === 4);
    expect(paths()).toHaveLength(1);
  });

  it("names the sender of a channel packet on one of its channels, and of an advert from a node not in the contacts", async () => {
    const CAR = 0x66778899;
    const s = mgr.state, packets = () => out.filter((m) => m.type === "packet");
    const pub = new Uint8Array(16).fill(7);                               // the fake radio's default channel secret
    radio.hear(rawPacket({ type: 5, path: [[0x7f]], payload: sealChannelText(pub, "Alice: on the trail") }));
    radio.hear(rawPacket({ type: 5, payload: sealChannelText(pub, "Passing Through: hello") }));
    radio.hear(rawPacket({ type: 5, payload: sealChannelText(new Uint8Array(16).fill(3), "Hidden: secret") }));
    radio.hear(rawPacket({ type: 4, payload: advertPayload(fakeKey(0x66778899, 0x55), "Car Kit") }));
    await until(() => packets().length === 4);
    expect(packets()).toEqual([
      expect.objectContaining({ port: "GRP_TXT", from: ALICE, relay: RELAY }),
      expect.objectContaining({ port: "GRP_TXT", from: 0, fromName: "Passing Through" }),
      expect.objectContaining({ port: "GRP_TXT", from: 0 }),
      expect.objectContaining({ port: "ADVERT", from: CAR }),             // now a node, though not in the contacts
    ]);
    expect(packets()[2].fromName).toBeUndefined();                        // a channel this radio doesn't have
    expect(s.nodes.get(CAR)).toMatchObject({ name: "Car Kit", role: "COMPANION", contact: false });
    await until(() => s.database!.recentPackets().length === 4);
    expect(s.database!.recentPackets()[1]).toMatchObject({ fromName: "Passing Through" });
  });

  it("puts teammates' beacons on the map, and alerts once for an SOS", async () => {
    const s = mgr.state, pub = new Uint8Array(16).fill(7), packets = () => out.filter((m) => m.type === "packet");
    const team = (b: Uint8Array, secret = pub) => rawPacket({ type: 6, payload: sealChannelData(secret, 0x5654, b) });
    const ECHO = 0x5e5e0001;
    radio.hear(team(teamPosition({ num: ALICE, callsign: "Alpha-1", lat: 47.61, lon: -122.33, battery: 80, role: 1, color: 5, status: 1 })));
    radio.hear(team(teamPosition({ num: ECHO, callsign: "Echo-2", lat: 47.62, lon: -122.31 })));          // not a node yet
    radio.hear(team(teamPosition({ num: 0x0bad0bad, callsign: "Ghost", lat: 1, lon: 1 }), new Uint8Array(16).fill(3))); // not our channel
    await until(() => packets().length === 3);
    expect(packets().map((p) => p.from)).toEqual([ALICE, ECHO, 0]);         // Traffic names the teammate
    expect(s.nodes.get(ALICE)).toMatchObject({ name: "Alice", lat: 47.61, lon: -122.33,
      team: { callsign: "Alpha-1", role: "Team lead", color: "#f44336", status: "OK", battery: 80, channel: 0 } });
    expect(s.nodes.get(ECHO)).toMatchObject({ name: "Echo-2", team: { callsign: "Echo-2", role: "Team member" } });
    expect(s.nodes.has(0x0bad0bad)).toBe(false);

    const alerts = () => out.filter((m) => m.type === "alert" && m.alert.kind === "team").map((m) => `${m.alert.kind}: ${m.alert.text}`);
    for (const nonce of [1, 2, 3]) radio.hear(team(teamAlert({ num: ECHO, id: 4, active: true, callsign: "Echo-2", note: "need a medic", nonce })));
    radio.hear(team(teamAlert({ num: ECHO, id: 4, active: false, callsign: "Echo-2", nonce: 9 })));
    await until(() => alerts().length === 2);
    await new Promise((r) => setTimeout(r, 100));                          // and no more
    expect(alerts()).toEqual(["team: 🆘 SOS / 911 from Echo-2: need a medic", "team: Echo-2 cancelled their SOS / 911 alert"]);

    // a text team beacon: a #TEL: position in a channel message from a node known by its name
    radio.hear(rawPacket({ type: 5, payload: sealChannelText(pub, `Alice: ${teamTel(47.7, -122.4, 202)}`) }));
    await until(() => s.nodes.get(ALICE)?.lat === 47.7);
    expect(s.nodes.get(ALICE)!.team).toMatchObject({ callsign: "Alpha-1", format: "text", battery: 72 });

    radio.drop();                                                           // kept with the radio's history
    await until(() => mgr.status.state === "reconnecting");
    await until(() => mgr.status.state === "connected");
    expect(mgr.state.nodes.get(ECHO)?.team).toMatchObject({ callsign: "Echo-2", color: "#00bcd4" });
  });

  it("keeps the pieces of an announced photo that someone fetches on a channel, and nothing else", async () => {
    const s = mgr.state, pub = new Uint8Array(16).fill(7), db = s.database!, SID = 0x1a2b3c4d;
    const piece = (index: number, data: number[], { sid = SID, magic = 0x56, secret = pub } = {}) => rawPacket({ type: 6,
      payload: sealChannelData(secret, 0x5643, Uint8Array.from([magic, sid >>> 24, (sid >> 16) & 255, (sid >> 8) & 255, sid & 255, index, ...data, ...(magic === 0x56 ? [] : [0x42])])) });
    const media = () => out.filter((m) => m.type === "media");
    radio.hear(piece(0, [1, 2]));                                          // before any message announced it: not kept
    await until(() => out.filter((m) => m.type === "packet").length === 1);
    radio.deliver({ kind: "channel", channel: 0, text: `Bob: VI1:${SID.toString(36)}:14:3:64 IMAGE camp` });
    await until(() => out.some((m) => m.type === "text" && m.text.startsWith("VI1:")));
    radio.hear(piece(0, [1, 2]));
    radio.hear(piece(0, [1, 2], { magic: 0x57 }));                         // the same piece again, salted: no news
    radio.hear(piece(2, [5], { magic: 0x58 }));
    radio.hear(piece(1, [0x72]));
    radio.hear(piece(7, [9]));                                             // past the clip's 3 pieces
    radio.hear(piece(1, [6], { sid: SID ^ 0x0f0dec0d }));                  // a repair piece (another session id)
    radio.hear(piece(1, [6], { secret: new Uint8Array(16).fill(3) }));     // not one of our channels
    radio.hear(rawPacket({ type: 6, payload: sealChannelData(pub, 0x5643, Uint8Array.from([0x72, 0x1a, 0x2b, 0x3c, 0x4d, 1, 1, 2, 3, 4, 5, 6, 0])) })); // a request
    await until(() => out.filter((m) => m.type === "packet").length === 9);
    expect(media()).toEqual([
      { type: "media", sid: "1a2b3c4d", have: 1, pieces: 3 },
      { type: "media", sid: "1a2b3c4d", have: 2, pieces: 3 },
      { type: "media", sid: "1a2b3c4d", have: 3, pieces: 3 },
    ]);
    expect([...db.mediaPieces("1a2b3c4d")].sort((a, b) => a[0] - b[0])).toEqual([[0, Uint8Array.of(1, 2)], [1, Uint8Array.of(0x72)], [2, Uint8Array.of(5)]]);
    expect(db.mediaPieceCounts()).toEqual(new Map([["1a2b3c4d", 3]]));
  });

  it("names who sent a photo's pieces (whoever announced it) and who asked for them, copies included", async () => {
    const pub = new Uint8Array(16).fill(7), A = 0x0a0b0c0d, B = 0x0e0f1011;
    const sidBytes = (sid: number) => [sid >>> 24, (sid >> 16) & 255, (sid >> 8) & 255, sid & 255];
    const piece = (sid: number, index: number, path: number[][] = [[0x7f]]) => rawPacket({ type: 6, path,
      payload: sealChannelData(pub, 0x5643, Uint8Array.from([0x57, ...sidBytes(sid), index, 1, 2, 3, index])) });
    const ask = (key6: number[]) => rawPacket({ type: 6, path: [[0x7f]],
      payload: sealChannelData(pub, 0x5643, Uint8Array.from([0x72, ...sidBytes(A), 0x0b, ...key6, 1, 0])) });
    const packets = () => out.filter((m) => m.type === "packet" && m.port === "GRP_DATA");
    radio.deliver({ kind: "channel", channel: 0, text: `Alice: VI1:${A.toString(36)}:14:3:64 IMAGE camp` });
    radio.deliver({ kind: "channel", channel: 0, text: `Bob: VI1:${B.toString(36)}:14:3:64 IMAGE trail` });  // not a node: by name
    await until(() => out.filter((m) => m.type === "text").length === 2);
    radio.hear(piece(A, 0));
    radio.hear(piece(A, 0, [[0x7f], [0x99]]));                                 // a copy another repeater passed on
    radio.hear(piece(B, 1));
    radio.hear(piece(0x55555555, 0));                                         // a photo no one announced: not known
    radio.hear(ask([0x2c, 0x4e, 0x6a, 0x81, 0x22, 0x22]));                     // Alice's key: Alice asked
    radio.hear(ask([0xaa, 0xbb, 0xcc, 0xdd, 0xee, 0xff]));                     // no node with that key: its start
    await until(() => packets().length === 6);
    const p = packets();
    expect(p[0]).toMatchObject({ from: ALICE, route: [RELAY], hops: 1 });     // the map draws Alice -> Ridge Relay -> here
    expect(p[1]).toMatchObject({ from: ALICE, repeat: true });
    expect(p[2]).toMatchObject({ from: 0, fromName: "Bob" });
    expect(p[3].from).toBe(0);
    expect(p[3].fromName).toBeUndefined();
    expect(p[4]).toMatchObject({ from: ALICE });
    expect(p[5]).toMatchObject({ from: 0, fromKey: "aa" });
    // each is marked as a photo piece or a request for pieces, and saved that way
    expect(p.map((x) => x.media)).toEqual(["piece", undefined, "piece", "piece", "ask", "ask"]); // [1]: a copy, counted on [0]
    expect(mgr.state.database!.allPackets().filter((x) => x.port === "GRP_DATA").map((x) => x.media)).toEqual(["piece", "piece", "piece", "ask", "ask"]);
  });

  it("keeps a picture MeshCore Open sends as channel data as its im3: message, from the node with that name", async () => {
    const s = mgr.state, pub = new Uint8Array(16).fill(7);
    const fx = JSON.parse(readFileSync(new URL("./fixtures/mcoimg/v3-js-decoder-fixtures.json", import.meta.url), "utf8")).fixtures[0];
    const app = Buffer.from(fx.appPayloadBase64, "base64");                // 0x13 | body
    const envelope = (name: string) => Uint8Array.from([name.length, ...Buffer.from(name), ...app]);
    radio.hear(rawPacket({ type: 6, path: [[0x7f]], payload: sealChannelData(pub, 0x0120, envelope("Alice")) }), 4.5);
    await until(() => out.some((m) => m.type === "text" && m.text.startsWith("im3:")));
    const m = out.find((x) => x.type === "text" && x.text.startsWith("im3:"));
    expect(m).toMatchObject({ from: ALICE, channel: 0, text: fx.text });   // exactly the app's own text form
    expect(m.path).toMatchObject({ hops: 1, snr: 4.5 });
    radio.hear(rawPacket({ type: 6, payload: sealChannelData(pub, 0x0120, Uint8Array.from([5, ...Buffer.from("Alice"), 0x21, 1, 2, 3, 4])) })); // another subtype
    radio.hear(rawPacket({ type: 6, payload: sealChannelData(pub, 0x0120, envelope("Nobody I know")) }));
    await until(() => out.filter((x) => x.type === "packet").length === 3);
    await new Promise((r) => setTimeout(r, 50));
    expect(out.filter((x) => x.type === "text" && x.text.startsWith("im")).map((x) => x.fromName ?? x.from)).toEqual([ALICE, "Nobody I know"]);
    expect(s.database!.mediaMessages(10).map((x) => x.text)).toEqual([fx.text, fx.text]);
  });

  it("sends a picture as channel data after the radio's name, on firmware that can", async () => {
    const s = mgr.state;
    const fx = JSON.parse(readFileSync(new URL("./fixtures/mcoimg/v3-js-decoder-fixtures.json", import.meta.url), "utf8")).fixtures[3];
    const app = Uint8Array.from(Buffer.from(fx.appPayloadBase64, "base64"));
    expect(s.snapshot()).toMatchObject({ channelData: false });            // the fake says firmware 8
    await expect(s.sendPicture(app, 1)).rejects.toThrow(/can't send channel data/);

    radio.opts.firmwareVer = 11;
    radio.drop();
    await until(() => mgr.status.state === "reconnecting");
    await until(() => mgr.status.state === "connected" && (s.snapshot() as { channelData?: boolean }).channelData === true);
    expect(out).toContainEqual({ type: "channelData", on: true });
    const before = radio.received.length;
    await s.sendPicture(app, 1);
    await until(() => out.some((m) => m.type === "textStatus" && m.ok));
    const frame = radio.received.slice(before).find((f) => f[0] === 62)!;
    const name = Buffer.from("Demo Base");
    expect(Array.from(frame)).toEqual([62, 1, 0xff, 0x20, 0x01, name.length, ...name, ...app]); // flood, type 0x0120
    expect(out.find((m) => m.type === "text" && m.text.startsWith("im3:"))).toMatchObject({ from: ME, channel: 1, text: fx.text });

    await expect(s.sendPicture(Uint8Array.from([0x13, ...new Uint8Array(160)]), 1)).rejects.toThrow(/bytes too big/);
    await expect(s.sendPicture(Uint8Array.of(0x21, 1, 2, 3, 4), 1)).rejects.toThrow("That isn't a picture");
    radio.refuse.add(62);
    await s.sendPicture(app, 0);
    await until(() => out.some((m) => m.type === "textStatus" && m.ok === false));
  });

  it("sends a photo on MediaMesh as the phone apps do: announced, pushed, and its missing pieces given to whoever asks", async () => {
    const s = mgr.state, payload = Uint8Array.from({ length: 200 }, (_, i) => i & 0xff);  // two pieces
    radio.opts.firmwareVer = 11;
    radio.drop();
    await until(() => mgr.status.state === "reconnecting");
    await until(() => mgr.status.state === "connected" && (s.snapshot() as { channelData?: boolean }).channelData === true);
    expect(s.snapshot()).toMatchObject({ caps: { photos: true } });
    // Only where photos go on radio2: the radio's command line says
    await expect(s.sendPhoto(1, payload, 1.5)).rejects.toThrow(/can't say whether photos and voice clips go out on MediaMesh/); // no command line
    radio.radioCli = () => "> tx.media radio; active=radio";
    await expect(s.sendPhoto(1, payload, 1.5)).rejects.toThrow(/^Photos and voice clips would go out on the main mesh, not MediaMesh \(the radio says “tx.media radio; active=radio”\)/);
    radio.radioCli = (cmd) => cmd === "get tx.media" ? "> tx.media radio2; active=radio2" : cmd === "get radio2" ? "> 911.150,250.000,7,5,rxtx,72 (auto)" : "Unknown command";
    await expect(s.sendPhoto(0, payload, 1.5)).rejects.toThrow(/Public channel/);
    expect(radio.sent).toEqual([]);

    const before = radio.received.length;
    const sid = await s.sendPhoto(1, payload, 1.5, "  camp   by the lake ");
    await until(() => radio.sent.length === 1);                                     // queued with the radio's commands
    expect(radio.sent.at(-1)).toEqual({ channel: 1, text: `VI1:${parseInt(sid, 16).toString(36)}:14:2:46 IMAGE camp by the lake` });
    expect(out).toContainEqual({ type: "media", sid, have: 2, pieces: 2 });
    const pieces = () => radio.received.slice(before).filter((f) => f[0] === 62).map((f) => ({ head: [...f.subarray(0, 5)], piece: mediaPiece(f.subarray(5)), magic: f[5] }));
    await until(() => pieces().length === 2, 6000);
    expect(pieces().map((p) => [p.head, p.magic, p.piece?.sid, p.piece?.index])).toEqual([
      [[62, 1, 0xff, 0x43, 0x56], 0x57, sid, 0], [[62, 1, 0xff, 0x43, 0x56], 0x57, sid, 1]]);  // flooded channel data, salted
    expect(Buffer.concat(pieces().map((p) => p.piece!.data))).toEqual(Buffer.from(payload));
    await until(() => out.some((m) => m.type === "mediaSend" && m.sid === sid && m.state === "sent"));
    // A listener asks for piece 1 on the channel: answered there, marked as the last of the answer
    radio.deliver({ kind: "channelData", channel: 1, dataType: 0x5643, data: mediaRequest(sid, Uint8Array.of(9, 9, 9, 9, 9, 9), [1], 3), pathLen: 0 });
    await until(() => pieces().length === 3, 4000);
    expect(pieces()[2]).toMatchObject({ magic: 0x58, piece: { sid, index: 1, left: 0 } });
    expect(s.database!.mediaPieces(sid).size).toBe(2);                              // kept with this radio's history
  });

  it("sends a voice clip on MediaMesh as the phone apps do (VE3), and keeps the pieces of others' Codec2 clips, not Mimi ones", async () => {
    const s = mgr.state, clip = Uint8Array.from({ length: 1200 / 8 * 2 }, (_, i) => i & 0xff);  // 2 s of 1200: 300 bytes, two pieces
    radio.opts.firmwareVer = 11;
    radio.drop();
    await until(() => mgr.status.state === "reconnecting");
    await until(() => mgr.status.state === "connected" && (s.snapshot() as { channelData?: boolean }).channelData === true);
    radio.radioCli = (cmd) => cmd === "get tx.media" ? "> tx.media radio2; active=radio2" : cmd === "get radio2" ? "> 911.150,250.000,7,5,rxtx,72 (auto)" : "Unknown command";
    await expect(s.sendVoice(0, clip, 2)).rejects.toThrow(/^Voice clips aren't sent on the Public channel/);
    await expect(s.sendVoice(1, clip.subarray(0, 299), 2)).rejects.toThrow(/whole Codec2 1200 frames/);
    await expect(s.sendVoice(1, clip, 21)).rejects.toThrow(/1 to 20 seconds/);
    await expect(s.sendVoice(1, new Uint8Array(3006), 20)).rejects.toThrow(/at most 3,000 bytes/);
    const before = radio.received.length;
    const sid = await s.sendVoice(1, clip, 2, " heading   up ");
    await until(() => radio.sent.length === 1);
    expect(radio.sent.at(-1)).toEqual({ channel: 1, text: `VE3:${parseInt(sid, 16).toString(36)}:1:2:2 heading up` });
    const pieces = () => radio.received.slice(before).filter((f) => f[0] === 62).map((f) => mediaPiece(f.subarray(5))!);
    await until(() => pieces().length === 2, 6000);
    expect(pieces().map((p) => [p.sid, p.index, p.data.length])).toEqual([[sid, 0, 156], [sid, 1, 144]]);
    // Someone asks for its second piece: answered, as for a photo
    radio.deliver({ kind: "channelData", channel: 1, dataType: 0x5643, data: mediaRequest(sid, Uint8Array.of(9, 9, 9, 9, 9, 9), [1], 3), pathLen: 0 });
    await until(() => pieces().length === 3, 4000);
    expect(pieces()[2]).toMatchObject({ sid, index: 1 });

    // Others' clips: a Codec2 one's pieces are kept, a Mimi one's aren't
    const pub = new Uint8Array(16).fill(7);
    const heard = (sidHex: string, index: number) => rawPacket({ type: 6, payload: sealChannelData(pub, 0x5643, Uint8Array.from([0x56, ...Buffer.from(sidHex, "hex"), index, 1, 2, 3, 4, 5, 6])) });
    radio.deliver({ kind: "channel", channel: 0, text: `Bob: VE3:${0x11112222.toString(36)}:1:3:3 on my way` });
    radio.deliver({ kind: "channel", channel: 0, text: `Bob: VM1:${0x33334444.toString(36)}:w:3:3 VOICE` });
    await until(() => out.filter((m) => m.type === "text" && m.channel === 0 && /^V[EM]\d:/.test(m.text)).length === 2); // Bob's two (ours went on 1)
    radio.hear(heard("11112222", 1));
    radio.hear(heard("33334444", 1));
    await until(() => out.some((m) => m.type === "media" && m.sid === "11112222"));
    await new Promise((r) => setTimeout(r, 100));
    expect(s.database!.mediaPieces("11112222").size).toBe(1);
    expect(s.database!.mediaPieces("33334444").size).toBe(0);
    await expect(s.fetchMedia("33334444")).rejects.toThrow("No message announced that clip");
  });

  it("sends a photo in a direct message as the phone apps do: announced, then sent along the route to its contact when asked", async () => {
    const s = mgr.state, payload = Uint8Array.from({ length: 156 * 2 + 40 }, (_, i) => i & 0xff);   // three pieces
    radio.opts.firmwareVer = 11;
    radio.drop();
    await until(() => mgr.status.state === "reconnecting");
    await until(() => mgr.status.state === "connected" && mgr.state.nodes.get(ALICE)?.contact === true);
    radio.radioCli = (cmd) => cmd === "get tx.media" ? "> tx.media radio2; active=radio2" : cmd === "get radio2" ? "> 911.150,250.000,7,5,rxtx,72 (auto)" : "Unknown command";
    const sid = await s.sendPhoto({ to: ALICE }, payload, 1.5, "  for   you ");
    await until(() => radio.sent.length === 1);
    expect(radio.sent.at(-1)).toEqual({ to: keyHex(fakeKey(ALICE, 0x22).subarray(0, 6)), text: `VI1:${parseInt(sid, 16).toString(36)}:14:3:46 IMAGE for you` });
    expect(out.filter((m) => m.type === "mediaSend").map((m) => m.state)).toEqual(["announcing", "offered"]);
    const raw = () => radio.received.filter((f) => f[0] === 25).map((f) => ({ len: f[1], path: [...f.subarray(2, 2 + (f[1]! & 63))], piece: mediaPiece(f.subarray(2 + (f[1]! & 63)))!, magic: f[2 + (f[1]! & 63)] }));
    await new Promise((r) => setTimeout(r, 300));
    expect(raw()).toEqual([]);                                                       // nothing pushed
    const alice6 = fakeKey(ALICE, 0x22).subarray(0, 6), sidBytes = Buffer.from(sid, "hex");
    // Someone else asks: not theirs, not answered
    radio.push(Uint8Array.of(0x84, 40, 0xb0, 0xff, ...mediaRequest(sid, fakeKey(RELAY, 0x33), [], 0)));
    // Alice asks along her route to us, through 7f: answered back the same way, salted
    radio.push(Uint8Array.of(0x84, 40, 0xb0, 0xff, 0x72, ...sidBytes, 0x02 | 0x04, ...alice6, 0, 1, 0x7f));
    await until(() => raw().length === 3, 8000);
    expect(raw().map((r) => [r.len, r.path, r.magic, r.piece.sid, r.piece.index, r.piece.data.length])).toEqual(
      [[1, [0x7f], 0x57, sid, 0, 156], [1, [0x7f], 0x57, sid, 1, 156], [1, [0x7f], 0x57, sid, 2, 40]]);
    // A VR3 text asking for piece 1: never shown; answered once the radio has a route to her (here, through 3c)
    const shown = out.filter((m) => m.type === "text").length;
    radio.deliver({ kind: "dm", from: fakeKey(ALICE, 0x22), text: `VR3:${parseInt(sid, 16).toString(36)}:m1:${keyHex(alice6)}` });
    await new Promise((r) => setTimeout(r, 400));
    const alice = radio.opts.contacts!.find((c) => numOfKey(c.key) === ALICE)!;
    alice.outPath = [0x3c]; alice.lastMod = Math.floor(Date.now() / 1000) + 5;
    radio.push(Uint8Array.of(0x81, ...fakeKey(ALICE, 0x22)));
    await until(() => raw().length === 4, 8000);
    expect(raw()[3]).toMatchObject({ len: 1, path: [0x3c], magic: 0x56, piece: { sid, index: 1 } });
    expect(out.filter((m) => m.type === "text").length).toBe(shown);
    expect(s.database!.allMessages().some((m) => m.text.startsWith("VR3:"))).toBe(false);
  });

  it("sends direct messages by the route chosen for the contact, and photo pieces along the path set for them", async () => {
    const s = mgr.state, alice = () => radio.opts.contacts!.find((c) => numOfKey(c.key) === ALICE)!;
    radio.opts.firmwareVer = 11;
    radio.drop();
    await until(() => mgr.status.state === "reconnecting");
    await until(() => mgr.status.state === "connected" && mgr.state.nodes.get(ALICE)?.contact === true);
    const say = async (text: string) => { const n = radio.dmRoutes.length; await s.sendText(text, ALICE, 0); await until(() => radio.dmRoutes.length > n); return radio.dmRoutes.at(-1); };
    alice().outPath = [0x55];
    expect(await say("by her saved path")).toEqual([0x55]);
    expect(radio.contactWrites).toEqual([]);                                         // nothing chosen: left alone
    s.setRepeaterRoute(ALICE, "path", "aa,bb");
    const was = { name: alice().name, type: alice().type, flags: alice().flags ?? 0 };
    expect(await say("by the path set")).toEqual([0xaa, 0xbb]);
    expect(radio.contactWrites.at(-1)).toMatchObject({ ...was, outPath: [0xaa, 0xbb] }); // only the path changed
    alice().outPath = [0x66];                                                        // the radio learned another path
    expect(await say("still by the path set")).toEqual([0xaa, 0xbb]);
    s.setRepeaterRoute(ALICE, "flood");
    expect(await say("flooded")).toBeNull();
    s.setRepeaterRoute(ALICE, "direct");

    // Photo pieces have their own path: it wins over the way the request came
    radio.radioCli = (cmd) => cmd === "get tx.media" ? "> tx.media radio2; active=radio2" : cmd === "get radio2" ? "> 911.150,250.000,7,5,rxtx,72 (auto)" : "Unknown command";
    expect(() => s.setMediaRoute(ALICE, "1,2")).toThrow(/isn't a repeater's key prefix/);
    expect(() => s.setMediaRoute(ALICE, "1a1a,2b2b,3c3c,4d4d,5e5e")).toThrow("at most 4 repeaters of 4 hex digits");
    s.setMediaRoute(ALICE, " C1 d2 ");
    expect(out.at(-1)).toEqual({ type: "mediaRoute", num: ALICE, path: "c1,d2" });
    const sid = await s.sendPhoto({ to: ALICE }, new Uint8Array(100).fill(5), 1);
    const ask = () => radio.push(Uint8Array.of(0x84, 40, 0xb0, 0xff, 0x72, ...Buffer.from(sid, "hex"), 0x02 | 0x04, ...fakeKey(ALICE, 0x22).subarray(0, 6), 0, 1, 0x7f));
    const raw = () => radio.received.filter((f) => f[0] === 25).map((f) => [...f.subarray(1, 2 + f[1]!)]);
    // Each answer is over, not just heard by the radio: a request during one joins it, and goes by its path
    const answered = (n: number) => until(() => raw().length === n && out.filter((m) => m.type === "mediaSend" && m.sid === sid && m.state === "sent").length === n, 8000);
    ask();
    await answered(1);
    expect(raw()).toEqual([[2, 0xc1, 0xd2]]);
    s.setMediaRoute(ALICE, "");                                                       // in direct range
    expect(s.snapshot()).toMatchObject({ mediaRoutes: [{ num: ALICE, path: "direct" }] });
    ask();
    await answered(2);
    expect(raw()[1]).toEqual([0]);
    s.setMediaRoute(ALICE, null);                                                     // back to the way each request came
    ask();
    await answered(3);
    expect(raw()[2]).toEqual([1, 0x7f]);
  });

  it("sends a channel's photo and voice pieces along the path set for it, its texts still by flood", async () => {
    const s = mgr.state;
    radio.opts.firmwareVer = 11;
    radio.drop();
    await until(() => mgr.status.state === "reconnecting");
    await until(() => mgr.status.state === "connected" && (s.snapshot() as { channelData?: boolean }).channelData === true);
    radio.radioCli = (cmd) => cmd === "get tx.media" ? "> tx.media radio2; active=radio2" : cmd === "get radio2" ? "> 911.150,250.000,7,5,rxtx,72 (auto)" : "Unknown command";
    const field = (i: number) => s.settings()!.fields.find((f) => f.key === `mediaPath.ch.${i}`);
    expect(field(0)).toBeUndefined();                                                // no photos on Public
    expect(field(1)).toMatchObject({ label: "Hikers: photo & voice path", value: "" });
    await expect(s.saveSettings({ "mediaPath.ch.1": "a1,b2,c3,d4,e5" })).rejects.toThrow("at most 4 repeaters of 2 hex digits");
    await s.saveSettings({ "mediaPath.ch.1": "A1 b2 c3 d4" });
    expect(field(1)!.value).toBe("a1,b2,c3,d4");
    const frames = () => radio.received.filter((f) => f[0] === 62);
    const sid = await s.sendPhoto(1, new Uint8Array(156).fill(5), 1);                // a full piece: the biggest frame
    await until(() => frames().length === 1, 6000);
    const f = frames()[0]!;
    expect([...f.subarray(0, 9)]).toEqual([62, 1, 4, 0xa1, 0xb2, 0xc3, 0xd4, 0x43, 0x56]);
    expect(mediaPiece(f.subarray(9))).toMatchObject({ sid, index: 0 });
    expect(f.length).toBe(172);                                                      // just fits the radio's frame
    await s.saveSettings({ "mediaPath.ch.1": "direct" });
    await s.sendPhoto(1, new Uint8Array(20), 1);
    await until(() => frames().length === 2, 6000);
    expect([...frames()[1]!.subarray(0, 5)]).toEqual([62, 1, 0, 0x43, 0x56]);
    await s.saveSettings({ "mediaPath.ch.1": "" });
    await s.sendPhoto(1, new Uint8Array(20), 1);
    await until(() => frames().length === 3, 6000);
    expect([...frames()[2]!.subarray(0, 5)]).toEqual([62, 1, 0xff, 0x43, 0x56]);     // flooded again
  }, 20_000);

  it("asks on the channel for the missing pieces of an announced photo, and stops once all are in", async () => {
    const s = mgr.state, pub = new Uint8Array(16).fill(7), SID = 0x1a2b3c4d, sid = "1a2b3c4d";
    const piece = (index: number, data: number[], magic = 0x56, tail: number[] = []) => rawPacket({ type: 6,
      payload: sealChannelData(pub, 0x5643, Uint8Array.from([magic, 0x1a, 0x2b, 0x3c, 0x4d, index, ...data, ...tail])) });
    radio.deliver({ kind: "channel", channel: 0, text: `Bob: VI1:${SID.toString(36)}:14:3:64 IMAGE camp` });
    radio.deliver({ kind: "dm", from: fakeKey(ALICE, 0x22), text: "VI1:abc:14:2:64 IMAGE just for you" });
    await until(() => out.filter((m) => m.type === "text" && m.text.startsWith("VI1:")).length === 2);
    radio.hear(piece(0, [1, 2]));
    await until(() => out.some((m) => m.type === "media"));
    await expect(s.fetchMedia(sid)).rejects.toThrow(/can't send channel data/);   // the fake says firmware 8
    expect(out.at(-1)).toMatchObject({ type: "mediaFetch", sid, state: "failed" });

    radio.opts.firmwareVer = 11;
    radio.drop();
    await until(() => mgr.status.state === "reconnecting");
    await until(() => mgr.status.state === "connected" && (s.snapshot() as { channelData?: boolean }).channelData === true);
    await expect(s.fetchMedia(parseInt("abc", 36).toString(16).padStart(8, "0"))).rejects.toThrow(/on a channel/);
    await expect(s.fetchMedia("nothex")).rejects.toThrow(/8 hex/);
    const before = radio.received.length;
    await s.fetchMedia(sid);
    const frame = radio.received.slice(before).find((f) => f[0] === 62)!;
    // flood on channel 0, type 0x5643, then [0x72][sid][flags 0x0b][our key's first 6][count][1, 2][a salt repeat or more]
    expect(Array.from(frame.subarray(0, 18))).toEqual([62, 0, 0xff, 0x43, 0x56, 0x72, 0x1a, 0x2b, 0x3c, 0x4d, 0x0b, ...radio.opts.key.subarray(0, 6), frame[17]]);
    expect(Array.from(frame.subarray(18, 20))).toEqual([1, 2]);
    expect(frame.length).toBe(18 + frame[17]!);
    expect((s.snapshot() as { mediaFetches: unknown[] }).mediaFetches).toEqual([expect.objectContaining({ sid, state: "asking", asked: 2 })]);

    radio.hear(piece(1, [3], 0x58, [0x41]));                                // an answer: one more to come
    radio.hear(piece(2, [4], 0x58, [0x00]));                                // and the last
    await until(() => out.some((m) => m.type === "mediaFetch" && m.state === "done"));
    expect(out.filter((m) => m.type === "mediaFetch").at(-1)).toMatchObject({ sid, state: "done", have: 3, pieces: 3, asks: 1 });
    expect(radio.received.slice(before).filter((f) => f[0] === 62)).toHaveLength(1);
    await expect(s.fetchMedia(sid)).rejects.toThrow(/already/);
  });

  it("keeps the full-size pieces the radio queues as channel data, which its packet log can't carry", async () => {
    const sid = "1a2b3c4d", sidBytes = [0x1a, 0x2b, 0x3c, 0x4d], full = Array.from({ length: 156 }, (_, i) => i & 255);
    const queued = (dataType: number, bytes: number[]) => radio.deliver({ kind: "channelData", channel: 1, dataType, data: Uint8Array.from(bytes) });
    radio.deliver({ kind: "channel", channel: 1, text: `Bob: VI1:${(0x1a2b3c4d).toString(36)}:14:3:1a IMAGE Test image` });
    await until(() => out.some((m) => m.type === "text" && m.text.startsWith("VI1:")));
    queued(0x5643, [0x56, ...sidBytes, 0, ...full]);
    queued(0x5643, [0x58, ...sidBytes, 1, ...full, 0x41]);                 // marked: the last byte isn't data
    queued(0x5643, [0x72, ...sidBytes, 0x0b, 1, 2, 3, 4, 5, 6, 1, 2]);     // someone's request: not a piece
    queued(0x1234, [0x56, ...sidBytes, 2, 9]);                              // another kind of data
    queued(0x5643, [0x57, ...sidBytes, 2, 7, 8, 0x33]);
    await until(() => out.filter((m) => m.type === "media").length === 3);
    const db = mgr.state.database!;
    expect([...db.mediaPieces(sid)].sort((a, b) => a[0] - b[0])).toEqual([[0, Uint8Array.from(full)], [1, Uint8Array.from(full)], [2, Uint8Array.of(7, 8)]]);
    expect(out.filter((m) => m.type === "media").at(-1)).toMatchObject({ sid, have: 3, pieces: 3 });
  });

  it("keeps the pieces of an announced photo sent straight to this radio (raw data)", async () => {
    const sidNum = parseInt("7c2ehp", 36), sid = sidNum.toString(16).padStart(8, "0"), sidBytes = Buffer.from(sid, "hex");
    const raw = (magic: number, index: number, data: number[], tail: number[] = []) =>
      radio.push(Uint8Array.of(0x84, 40, 0xb0, 0xff, magic, ...sidBytes, index, ...data, ...tail));
    raw(0x56, 0, [9]);                                                      // not announced yet: not kept
    radio.deliver({ kind: "channel", channel: 0, text: "Bob: VI1:7c2ehp:14:2:1a IMAGE Test image" });
    await until(() => out.some((m) => m.type === "text" && m.text.startsWith("VI1:7c2ehp")));
    expect(mgr.state.database!.mediaPieces(sid).size).toBe(0);
    raw(0x56, 0, [1, 2]);
    raw(0x57, 1, [3], [0x5a]);                                              // salted: the last byte isn't data
    raw(0x72, 0, [1]);                                                      // a request, not a piece
    await until(() => mgr.state.database!.mediaPieces(sid).size === 2);
    expect([...mgr.state.database!.mediaPieces(sid)].sort((a, b) => a[0] - b[0])).toEqual([[0, Uint8Array.of(1, 2)], [1, Uint8Array.of(3)]]);
  });

  it("explains a full contact list once, and quietly takes notice of contacts the radio drops (newer firmware)", async () => {
    const log = vi.spyOn(console, "log");
    try {
      radio.push(Uint8Array.of(0x90)); radio.push(Uint8Array.of(0x90));
      radio.push(Uint8Array.of(0x8f, ...fakeKey(ALICE, 0x22)));
      radio.push(Uint8Array.of(0x90));
      radio.deliver({ kind: "dm", from: fakeKey(ALICE, 0x22), text: "still here" }); // the radio keeps working
      await until(() => out.some((m) => m.type === "text" && m.text === "still here"));
      const lines = log.mock.calls.map((c) => c.join(" "));
      expect(lines.filter((l) => /unhandled frame/.test(l))).toEqual([]);
      expect(lines.filter((l) => /contact list is full/.test(l))).toHaveLength(1);
      expect(mgr.state.nodes.has(ALICE)).toBe(true);                    // dropped from the radio, kept in the app
    } finally { log.mockRestore(); }
  });

  describe("ping", () => {
    const FAR = 0x9a0b0c0d, pings = () => out.filter((m) => m.type === "ping");
    const saved = { ...MESHCORE };
    beforeEach(async () => {
      MESHCORE.pingCooldownMs = 0; MESHCORE.pingGraceMs = 150; MESHCORE.pingFloodMinWaitMs = 0;
      // a repeater two hops out, reached through Ridge Relay; and Ridge Relay itself in direct range
      radio.opts.contacts = radio.opts.contacts!.map((c) => (numOfKey(c.key) === RELAY ? { ...c, outPath: [] } : c));
      radio.opts.contacts.push({ key: fakeKey(FAR, 0x66), name: "Far Peak", type: 2, outPath: [0x7f] });
      mgr.state.refreshNodes(false);
      await until(() => mgr.state.nodes.has(FAR));
    });
    afterEach(() => { Object.assign(MESHCORE, saved); });

    it("traces a repeater along the radio's route to it and back, with the signal at each hop", async () => {
      radio.traceReply = () => ({ snrs: [5, -3.25, 4.5], last: 6 });
      expect(mgr.state.nodes.get(FAR)!.lastHeard).toBe(0);                     // never advertised
      mgr.state.ping(FAR);
      await until(() => pings().some((p) => p.state === "ok"));
      // it answered, and the relay passed the trace on: both heard just now (and the page told)
      for (const n of [FAR, RELAY]) expect(Date.now() - mgr.state.nodes.get(n)!.lastHeard).toBeLessThan(5000);
      expect(out.filter((m) => m.type === "node" && m.node.num === FAR).at(-1).node.lastHeard).toBeGreaterThan(Date.now() - 5000);
      const trace = radio.received.find((f) => f[0] === 36)!;
      expect(Array.from(trace.slice(10))).toEqual([0x7f, 0x9a, 0x7f]);           // relay, the repeater, relay again
      expect(pings()[0]).toMatchObject({ num: FAR, state: "sending" });
      expect(pings()[1]).toMatchObject({ num: FAR, state: "ok", route: [RELAY], routeBack: [RELAY], snrTowards: [5, -3.25], snrBack: [4.5, 6] });
      expect(pings()[1].rtt).toBeGreaterThanOrEqual(0);
      expect(mgr.state.database!.latestPings()).toEqual([expect.objectContaining({ num: FAR, ok: true, route: [RELAY] })]);
      radio.traceReply = (path) => ({ snrs: path.map(() => 5), last: 6.5 });
      mgr.state.ping(RELAY);                                                    // in direct range: just the repeater
      await until(() => pings().filter((p) => p.state === "ok").length === 2);
      expect(Array.from(radio.received.filter((f) => f[0] === 36)[1].slice(10))).toEqual([0x7f]);
      expect(pings().at(-1)).toMatchObject({ num: RELAY, route: [], routeBack: [], snrTowards: [5], snrBack: [6.5] });
    });

    it("asks a companion for its route there and back (path discovery)", async () => {
      radio.discoveryReply = { out: [0x7f], back: [0x7f, 0x99] };
      mgr.state.ping(ALICE);
      await until(() => pings().some((p) => p.state === "ok"));
      expect(Array.from(radio.received.find((f) => f[0] === 52)!.slice(2))).toEqual(Array.from(fakeKey(ALICE, 0x22)));
      expect(pings().at(-1)).toMatchObject({ num: ALICE, state: "ok", route: [RELAY], routeBack: [RELAY, 0xffffffff], snrTowards: [], snrBack: [] });
    });

    it("says why a ping got no answer, and keeps one ping at a time", async () => {
      radio.pingAnswers = false;
      mgr.state.ping(ALICE);
      mgr.state.ping(ALICE);                                                    // already pinging: ignored
      await until(() => pings().some((p) => p.state === "fail"));
      expect(pings().filter((p) => p.state === "sending")).toHaveLength(1);
      expect(pings().at(-1).error).toMatch(/^No answer within 0s: .*doesn't let it share telemetry/);
      mgr.state.ping(FAR);
      await until(() => pings().filter((p) => p.state === "fail").length === 2);
      expect(pings().at(-1).error).toMatch(/route the radio knows to it may no longer work/);
      expect(mgr.state.database!.latestPings().map((p) => p.ok)).toEqual([false, false]);
    });

    it("traces a repeater the radio knows no route to along the way its advert came in", async () => {
      const HILL = 0x5e0b0c0d;
      radio.opts.contacts!.push({ key: fakeKey(HILL, 0x67), name: "Hilltop", type: 2 }); // no route on the radio
      mgr.state.refreshNodes(false);
      await until(() => mgr.state.nodes.has(HILL));
      // its advert: from Hilltop through 0x99 (unknown), then Ridge Relay, then to us; a longer copy right after
      radio.hear(rawPacket({ type: 4, path: [[0x99], [0x7f]], payload: advertPayload(fakeKey(HILL, 0x67), "Hilltop", { type: 2 }) }));
      radio.hear(rawPacket({ type: 4, path: [[0x42], [0x99], [0x7f]], payload: advertPayload(fakeKey(HILL, 0x67), "Hilltop", { type: 2 }) }));
      await until(() => mgr.state.nodes.get(HILL)!.hopsAway === 2);
      mgr.state.ping(HILL);
      await until(() => pings().some((p) => p.state === "ok"));
      const trace = radio.received.find((f) => f[0] === 36)!;
      expect(Array.from(trace.slice(10))).toEqual([0x7f, 0x99, 0x5e, 0x99, 0x7f]); // there and back the same way
      expect(pings().at(-1)).toMatchObject({ num: HILL, state: "ok", route: [RELAY, 0xffffffff] });
      // kept with the radio's history, for after a restart
      expect(JSON.parse(mgr.state.database!.getMeta("advertRoutes")!)[HILL]).toMatchObject({ hops: ["7f", "99"] });
    });

    it("says why a repeater ping went no further than direct range", async () => {
      const LOST = 0x5f0b0c0d;
      radio.opts.contacts!.push({ key: fakeKey(LOST, 0x68), name: "Lost Peak", type: 2 });
      mgr.state.refreshNodes(false);
      await until(() => mgr.state.nodes.has(LOST));
      radio.pingAnswers = false;
      mgr.state.ping(LOST);
      await until(() => pings().some((p) => p.state === "fail"));
      expect(Array.from(radio.received.find((f) => f[0] === 36)!.slice(10))).toEqual([0x5f]);
      expect(pings().at(-1).error).toMatch(/knows no route to it and hasn't heard its advert/);
      expect(pings().at(-1)).toMatchObject({ route: [], routeBack: [], hops: [] }); // it was sent straight to it
    });

    it("tells the page the route a trace that got no answer was sent along, and saves it", async () => {
      radio.pingAnswers = false;
      mgr.state.ping(FAR);                                                      // the radio's route: through Ridge Relay
      await until(() => pings().some((p) => p.state === "fail"));
      expect(pings().at(-1)).toMatchObject({ num: FAR, state: "fail", route: [RELAY], routeBack: [RELAY], hops: ["7f"] });
      expect(mgr.state.database!.latestPings().at(-1)).toMatchObject({ num: FAR, ok: false, route: [RELAY], routeBack: [RELAY] });
      mgr.state.ping(ALICE);                                                    // a path discovery has no route to show
      await until(() => pings().filter((p) => p.state === "fail").length === 2);
      expect(pings().at(-1).route).toBeUndefined();
    });

    // Regression: disconnecting (or switching radios) never detached the driver, so a ping's timer fired later, on a
    // closed history ("database is not open"), and told the page about a radio no longer in use.
    it("ends a ping under way when the radio is disconnected", async () => {
      MESHCORE.pingGraceMs = 400;
      radio.pingAnswers = false;
      mgr.state.ping(FAR);
      await until(() => radio.received.some((f) => f[0] === 36));
      const db = mgr.state.database!, err = vi.spyOn(console, "error").mockImplementation(() => {});
      try {
        await mgr.disconnect(false);
        expect(pings().at(-1)).toMatchObject({ num: FAR, state: "fail", error: "Radio disconnected before the reply arrived" });
        const n = pings().length;
        await new Promise((res) => setTimeout(res, 700));
        expect(pings().length).toBe(n);                                           // nothing later
        expect(err.mock.calls.flat().join(" ")).not.toMatch(/database is not open/);
        expect(() => db.latestPings()).toThrow();                                 // (it is closed now)
      } finally { err.mockRestore(); }
    });

    it("gives a path discovery time to cross a large mesh", async () => {
      MESHCORE.pingFloodMinWaitMs = 1000;
      radio.pingAnswers = false;
      const t0 = Date.now();
      mgr.state.ping(ALICE);
      await until(() => pings().some((p) => p.state === "fail"));
      expect(Date.now() - t0).toBeGreaterThanOrEqual(950);
      expect(pings().at(-1).error).toMatch(/^No answer within 1s/);
    });

    it("refuses this radio, unknown nodes and pings too close together", async () => {
      mgr.state.ping(ME);
      mgr.state.ping(0x0badf00d);
      expect(pings()).toEqual([
        { type: "ping", num: ME, state: "fail", error: "That is this node" },
        expect.objectContaining({ num: 0x0badf00d, state: "fail", error: expect.stringMatching(/key isn't known yet/) }),
      ]);
      MESHCORE.pingCooldownMs = 30_000;
      mgr.state.ping(ALICE);
      mgr.state.ping(RELAY);
      expect(pings().at(-1)).toMatchObject({ num: RELAY, state: "fail", error: expect.stringMatching(/^Wait 30s: one ping every 30s/) });
    });
  });

  describe("repeaters and room servers", () => {
    const ROOM = 0x3c0ffee1, saved = { ...MESHCORE }, last = (t: string) => out.filter((m) => m.type === t).at(-1);
    beforeEach(async () => {
      MESHCORE.pingGraceMs = 150; MESHCORE.askMinWaitMs = 0;
      radio.opts.contacts!.push({ key: fakeKey(ROOM, 0x77), name: "Trail Room", type: 3 });
      mgr.state.refreshNodes(false);
      await until(() => mgr.state.nodes.has(ROOM));
    });
    afterEach(() => { Object.assign(MESHCORE, saved); });

    it("logs in as a guest or an admin, and never keeps the password", async () => {
      const s = mgr.state, logins = () => radio.received.filter((f) => f[0] === 26);
      await s.login(ROOM, "");
      expect(last("login")).toEqual({ type: "login", num: ROOM, state: "ok", admin: false, via: "flood" });   // no route known
      expect(Array.from(logins().at(-1)!)).toEqual([26, ...fakeKey(ROOM, 0x77)]);       // blank: as a guest
      await s.login(RELAY, "secret");
      expect(last("login")).toMatchObject({ type: "login", num: RELAY, state: "ok", admin: true });
      expect(new TextDecoder().decode(logins().at(-1)!.slice(33))).toBe("secret");
      expect(s.snapshot()).toMatchObject({ logins: [{ num: ROOM, admin: false }, { num: RELAY, admin: true }] });
      expect(JSON.stringify([s.snapshot(), out])).not.toContain("secret");
      await s.login(RELAY, "wrong");
      expect(last("login")).toMatchObject({ num: RELAY, state: "fail", error: "Wrong password" });
      radio.loginReply = () => "fail";
      await s.login(ROOM, "");
      expect(last("login")).toMatchObject({ state: "fail", error: "It doesn't take guests: enter a password" });
      await s.login(ALICE, "x");
      expect(last("login")).toMatchObject({ num: ALICE, state: "fail", error: "Only repeaters and room servers take a login" });
      await s.login(ROOM, "x".repeat(16));
      expect(last("login")).toMatchObject({ state: "fail", error: "MeshCore passwords are at most 15 characters" });
      radio.loginReply = () => null;
      await s.login(ROOM, "secret");
      expect(last("login")).toMatchObject({ state: "fail", error: "No answer within 0s: the password may be wrong (a repeater doesn't answer a wrong one), or it is out of reach" });
      await s.login(ROOM, "");
      expect(last("login")).toMatchObject({ state: "fail", error: expect.stringMatching(/: it may not take guests \(a repeater then doesn't answer: enter its password\)/) });
    });

    it("takes a node's answer to a login even when the radio is slow to say it sent the request", async () => {
      MESHCORE.commandTimeoutMs = 100; MESHCORE.pingMaxWaitMs = 2_000;
      radio.loginSentDelayMs = 300; // "sent" after the command time limit, the repeater's answer after that
      try {
        await mgr.state.login(RELAY, "secret");
        expect(last("login")).toMatchObject({ type: "login", num: RELAY, state: "ok", admin: true });
        radio.loginReply = () => null; // and no answer at all: it gives up after the longest wait, not at once
        const t0 = Date.now();
        await mgr.state.login(RELAY, "secret");
        expect(last("login")).toMatchObject({ state: "fail", error: expect.stringMatching(/^No answer within 2s: the password may be wrong/) });
        expect(Date.now() - t0).toBeGreaterThanOrEqual(1_900);
      } finally { radio.loginSentDelayMs = 0; }
    });

    it("shows a room server's posts with their authors", async () => {
      const ROOM_KEY = fakeKey(ROOM, 0x77);
      radio.deliver({ kind: "dm", from: ROOM_KEY, author: fakeKey(ALICE, 0x22), text: "Trail is muddy" });
      radio.deliver({ kind: "dm", from: ROOM_KEY, author: fakeKey(0x0fedcba9), text: "Who's up?" });
      radio.deliver({ kind: "dm", from: ROOM_KEY, author: fakeKey(ME), text: "me, earlier" });
      radio.deliver({ kind: "dm", from: fakeKey(ALICE, 0x22), text: "plain direct message" });
      await until(() => out.filter((m) => m.type === "text").length === 4);
      expect(out.filter((m) => m.type === "text").map(({ id, time, type, mid, path, react, ...m }) => m)).toEqual([
        { from: ROOM, to: ME, channel: 0, text: "Trail is muddy", fromName: "Alice" },
        { from: ROOM, to: ME, channel: 0, text: "Who's up?", fromName: "!0fedcba9" },
        { from: ROOM, to: ME, channel: 0, text: "me, earlier", fromName: "You" },
        { from: ALICE, to: ME, channel: 0, text: "plain direct message" },
      ]);
      expect(mgr.state.database!.recentMessages(10).map((m) => m.fromName ?? null)).toEqual(["Alice", "!0fedcba9", "You", null]);
    });

    it("asks a repeater for its status, keeps its battery in history, and forgets logins on reconnect", async () => {
      const s = mgr.state;
      await s.login(RELAY, "");
      await s.nodeStatus(RELAY);
      expect(last("status")).toEqual({ type: "status", num: RELAY, state: "ok", status: {
        voltage: 4.012, battery: 79, uptime: 90061, airTx: 3720, airRx: 5000, noise: -109, rssi: -84, snr: 6.5,
        received: 1200, sent: 800, receivedFlood: 900, receivedDirect: 300, sentFlood: 500, sentDirect: 300, queue: 2 } });
      expect(s.database!.telemetryFor(RELAY).at(-1)).toMatchObject({ voltage: 4.012, battery: 79, uptime: 90061 });
      expect(s.nodes.get(RELAY)).toMatchObject({ voltage: 4.01, battery: 79 });
      radio.statusAnswers = false;
      await s.nodeStatus(RELAY);
      expect(last("status")).toMatchObject({ state: "fail", error: expect.stringMatching(/^No answer/) });
      radio.drop();
      await until(() => mgr.status.state !== "connected");
      await until(() => mgr.status.state === "connected");
      expect(mgr.state.snapshot()).toMatchObject({ logins: [] });                      // log in again after a reconnect
    });

    it("sends logins, status requests and commands by the route chosen: its saved path, flood, or a path set here", async () => {
      const s = mgr.state, relay = radio.opts.contacts!.find((c) => c.name === "Ridge Relay")!;
      relay.outPath = [0x55];
      await s.login(RELAY, "secret");
      expect(radio.sentRoutes.at(-1)).toEqual([0x55]);                                 // direct: the radio's saved path
      expect(last("login")).toMatchObject({ state: "ok", via: "direct" });
      s.setRepeaterRoute(RELAY, "flood");
      expect(last("repeaterRoute")).toEqual({ type: "repeaterRoute", num: RELAY, mode: "flood" });
      await s.login(RELAY, "secret");
      expect(radio.pathResets).toBe(1);                                                  // cleared before it went
      expect(radio.sentRoutes.at(-1)).toBeNull();
      expect(last("login")).toMatchObject({ state: "ok", via: "flood" });
      relay.outPath = [0x66];                                                            // the radio learned a path from the answer...
      await s.nodeStatus(RELAY);
      expect(radio.sentRoutes.at(-1)).toBeNull();                                        // ...and it is cleared again: flood every time
      expect(await mgr.state.repeaterCommand(RELAY, "ver", 1)).toBeUndefined();
      expect(radio.sentRoutes.at(-1)).toBeNull();
      // A path set here: the radio's contact rewritten with only its path changed
      s.setRepeaterRoute(RELAY, "path", " AA, bb ");
      expect(last("repeaterRoute")).toEqual({ type: "repeaterRoute", num: RELAY, mode: "path", path: "aa,bb" });
      await s.login(RELAY, "secret");
      expect(radio.sentRoutes.at(-1)).toEqual([0xaa, 0xbb]);
      expect(radio.contactWrites.at(-1)).toMatchObject({ name: "Ridge Relay", type: 2, lastAdvert: 0, outPath: [0xaa, 0xbb], outPathLen: 2 });
      expect(s.nodes.get(RELAY)?.hopsAway).toBe(2);
      s.setRepeaterRoute(RELAY, "path", "a1b2 c3d4");                                    // two-byte hops
      await s.login(RELAY, "secret");
      expect(radio.contactWrites.at(-1)).toMatchObject({ outPath: [0xa1, 0xb2, 0xc3, 0xd4], outPathLen: 0x42 });
      s.setRepeaterRoute(RELAY, "path", "");                                             // none between: in direct range
      await s.login(RELAY, "secret");
      expect(radio.sentRoutes.at(-1)).toEqual([]);
      expect(() => s.setRepeaterRoute(RELAY, "path", "a1,zz")).toThrow(/"zz" isn't a repeater's key prefix/);
      expect(() => s.setRepeaterRoute(RELAY, "path", "a1,b2c3")).toThrow("Give every hop the same number of hex digits");
      expect(() => s.setRepeaterRoute(0x12345678, "flood")).toThrow("This node's key isn't known yet");
      expect(s.snapshot()).toMatchObject({ repeaterRoutes: [{ num: RELAY, mode: "path", path: "" }] });
      // Kept with the radio's history: still there after a reconnect
      radio.drop();
      await until(() => mgr.status.state !== "connected");
      await until(() => mgr.status.state === "connected");
      expect(mgr.state.snapshot()).toMatchObject({ repeaterRoutes: [{ num: RELAY, mode: "path", path: "" }] });
      mgr.state.setRepeaterRoute(RELAY, "direct");                                       // back to the radio's saved path
      expect(mgr.state.snapshot()).toMatchObject({ repeaterRoutes: [] });
      const resets = radio.pathResets, writes = radio.contactWrites.length;
      await mgr.state.login(RELAY, "secret");
      expect([radio.pathResets, radio.contactWrites.length]).toEqual([resets, writes]); // left alone
    });

    describe("managed as admin", () => {
      const cmd = async (text: string) => {
        const id = Math.floor(Math.random() * 1e9);
        await mgr.state.repeaterCommand(RELAY, text, id);
        return out.filter((m) => m.type === "repeaterCmd" && m.id === id).at(-1);
      };

      it("takes commands only once logged in as admin", async () => {
        expect(await cmd("ver")).toMatchObject({ state: "fail", error: expect.stringMatching(/^Log in to it as admin first/) });
        await mgr.state.login(RELAY, "");                                              // a guest
        expect(await cmd("ver")).toMatchObject({ state: "fail", error: expect.stringMatching(/^Log in to it as admin first/) });
        await mgr.state.login(RELAY, "secret");
        expect(await cmd("ver")).toMatchObject({ state: "ok", text: "ver", reply: "v1.11.0-fake (Build: 1 Jan 2026)" });
        expect(radio.cliCommands).toEqual(["ver"]);
        const sent = radio.received.filter((f) => f[0] === 2).at(-1)!;                  // a direct message, of the command type
        expect(sent[1]).toBe(1);
        expect(new TextDecoder().decode(sent.slice(13))).toMatch(/^[0-9A-F]{2}\|ver$/);
        expect(await cmd("   ")).toMatchObject({ state: "fail", error: "Enter a command" });
        expect(await cmd("x".repeat(151))).toMatchObject({ state: "fail", error: "Commands are at most 150 bytes" });
      });

      it("sends this PC's time for a clock sync; a restart isn't waited for", async () => {
        await mgr.state.login(RELAY, "secret");
        expect(await cmd("clock sync")).toMatchObject({ state: "ok", reply: "OK - clock set" });
        expect(radio.cliCommands[0]).toMatch(/^time \d{10}$/);
        expect(Math.abs(Number(radio.cliCommands[0].slice(5)) - Date.now() / 1000)).toBeLessThan(5);
        expect(await cmd("reboot")).toMatchObject({ state: "ok", reply: "Sent: it restarts now, without answering" });
      });

      it("matches replies to their command, also a late one; and firmware that doesn't tag replies", async () => {
        await mgr.state.login(RELAY, "secret");
        const answer = radio.cliAnswer;
        let late: (() => void) | undefined;
        radio.cliAnswer = (c) => {
          if (c !== "get tx") return answer(c);
          const tag = /^([0-9A-F]{2}\|)/.exec(new TextDecoder().decode(radio.received.filter((f) => f[0] === 2 && f[1] === 1).at(-1)!.slice(13)))![1];
          late = () => radio.deliver({ kind: "dm", from: fakeKey(RELAY, 0x33), text: `${tag}> 22`, txtType: 1 });
          return null;
        };
        expect(await cmd("get tx")).toMatchObject({ state: "fail", error: expect.stringMatching(/^No answer within/) });
        radio.cliAnswer = (c) => { if (c === "get name") late!(); return answer(c); };  // the late "> 22" arrives first
        expect(await cmd("get name")).toMatchObject({ state: "ok", reply: "> Ridge Relay" });
        radio.cliAnswer = answer; radio.cliTags = false;
        expect(await cmd("get repeat")).toMatchObject({ state: "ok", reply: "> on" });
        expect(out.some((m) => m.type === "text" && /Ridge|> 22|> on/.test(m.text))).toBe(false); // replies aren't chat
      });

      it("sends a command again when no answer comes, and takes a late answer to either try", async () => {
        await mgr.state.login(RELAY, "secret");
        const answer = radio.cliAnswer, tagOf = (f: Uint8Array) => /^([0-9A-F]{2}\|)/.exec(new TextDecoder().decode(f.slice(13)))![1];
        let n = 0;
        radio.cliAnswer = (c) => (++n === 2 ? answer(c) : null);                         // the first try is lost
        expect(await cmd("get name")).toMatchObject({ state: "ok", reply: "> Ridge Relay" });
        expect(radio.cliCommands).toEqual(["get name", "get name"]);
        const tries = radio.received.filter((f) => f[0] === 2 && f[1] === 1);
        expect(tagOf(tries[0])).not.toBe(tagOf(tries[1]));                               // each try its own tag
        expect(tries[1][2]).toBe(1);                                                     // the attempt number
        // The answer to the first try arrives while the second is waiting
        radio.cliCommands = [];
        radio.cliAnswer = (c) => {
          if (radio.cliCommands.length === 2) {
            const first = radio.received.filter((f) => f[0] === 2 && f[1] === 1).at(-2)!;
            radio.deliver({ kind: "dm", from: fakeKey(RELAY, 0x33), text: `${tagOf(first)}> 22`, txtType: 1 });
          }
          return null;
        };
        expect(await cmd("get tx")).toMatchObject({ state: "ok", reply: "> 22" });
        // No answer to either: given up, saying so
        radio.cliCommands = []; radio.cliAnswer = () => null;
        expect(await cmd("get tx")).toMatchObject({ state: "fail", error: expect.stringMatching(/^No answer within \d+s \(sent 2 times\)/) });
        expect(radio.cliCommands).toEqual(["get tx", "get tx"]);
      });

      it("takes an answer from firmware that sends the command type shifted, as older firmware does", async () => {
        await mgr.state.login(RELAY, "secret");
        const answer = radio.cliAnswer;
        radio.cliAnswer = (c) => {
          const tag = /^([0-9A-F]{2}\|)/.exec(new TextDecoder().decode(radio.received.filter((f) => f[0] === 2 && f[1] === 1).at(-1)!.slice(13)))![1];
          setTimeout(() => radio.deliver({ kind: "dm", from: fakeKey(RELAY, 0x33), text: `${tag}${answer(c)}`, txtType: 4 }), 20);
          return null;
        };
        expect(await cmd("get repeat")).toMatchObject({ state: "ok", reply: "> on" });
        expect(radio.cliCommands).toEqual(["get repeat"]);
        expect(out.some((m) => m.type === "text" && /> on/.test(m.text))).toBe(false);
      });

      it("reads its settings, one command each, and leaves out the ones its firmware doesn't have", async () => {
        await mgr.state.login(RELAY, "secret");
        delete radio.repeaterConfig["allow.read.only"];
        await mgr.state.repeaterSettings(RELAY);
        const msgs = out.filter((m) => m.type === "repeaterSettings"), done = msgs.at(-1);
        expect(done).toMatchObject({ state: "ok", failed: [] });
        expect(msgs.filter((m) => m.state === "loading").length).toBeGreaterThan(5);     // progress after each reply
        expect(radio.cliCommands).toEqual(["get name", "get owner.info", "get lat", "get lon", "get radio", "get tx", "get repeat", "get flood.max",
          "get advert.interval", "get flood.advert.interval", "get guest.password", "get allow.read.only"]);
        const v = Object.fromEntries(done.fields.map((f: any) => [f.key, f.value]));
        expect(v).toEqual({ name: "Ridge Relay", "owner.info": "", lat: 40.1, lon: -105.2, "radio.freq": 910.525, "radio.bw": 62.5, "radio.sf": 7, "radio.cr": 5,
          tx: 22, repeat: true, "flood.max": 64, "advert.interval": 120, "flood.advert.interval": 12, "guest.password": "" });
      });

      it("saves only the settings changed, the radio's four in one command, after checking them", async () => {
        await mgr.state.login(RELAY, "secret");
        await expect(mgr.state.saveRepeaterSettings(RELAY, { tx: 20 })).rejects.toThrow("Read its settings first");
        await mgr.state.repeaterSettings(RELAY);
        radio.cliCommands = [];
        await expect(mgr.state.saveRepeaterSettings(RELAY, { tx: 99 })).rejects.toThrow("Transmit power: from -9 to 30");
        await expect(mgr.state.saveRepeaterSettings(RELAY, { "advert.interval": 30 })).rejects.toThrow(/0 \(never\) or 60 to 240/);
        await expect(mgr.state.saveRepeaterSettings(RELAY, { "radio.sf": 13 })).rejects.toThrow(/choose one of the values/);
        expect(radio.cliCommands).toEqual([]);                                           // nothing sent
        await mgr.state.saveRepeaterSettings(RELAY, { "radio.sf": 8, tx: 20, repeat: false, name: "Ridge 2" });
        expect(radio.cliCommands).toEqual(["set name Ridge 2", "set radio 910.525,62.5,8,5", "set tx 20", "set repeat off"]);
        const saved = out.filter((m) => m.type === "repeaterSaved").at(-1);
        expect(saved).toMatchObject({ state: "ok", results: [
          { key: "name", ok: true, reply: "OK" }, { key: "radio", ok: true, reply: "OK - reboot to apply" }, { key: "tx", ok: true }, { key: "repeat", ok: true }] });
        expect(saved.fields.find((f: any) => f.key === "radio.sf").value).toBe(8);       // shown as saved
        expect(radio.repeaterConfig).toMatchObject({ name: "Ridge 2", radio: "910.525,62.5,8,5", tx: "20", repeat: "off" });
        radio.cliAnswer = (c) => c.startsWith("set tx") ? "Error: out of range" : "OK";
        await mgr.state.saveRepeaterSettings(RELAY, { tx: 25, "flood.max": 8 });
        expect(out.filter((m) => m.type === "repeaterSaved").at(-1)).toMatchObject({ state: "fail",
          results: [{ key: "tx", ok: false, reply: "Error: out of range" }, { key: "flood.max", ok: true }] });
      });

      it("fails a command still waiting when the radio disconnects", async () => {
        await mgr.state.login(RELAY, "secret");
        radio.cliAnswer = () => null;
        MESHCORE.pingGraceMs = 10_000;
        const p = cmd("get tx");
        await until(() => radio.cliCommands.length === 1);
        await mgr.disconnect(false);
        expect(await p).toMatchObject({ state: "fail", error: "Radio disconnected before the answer arrived" });
      });
    });
  });

  it("names the sender by the start of its key when several nodes share it, or it's a node not seen before", async () => {
    radio.advertNew({ key: fakeKey(0x2c000001, 0x44), name: "Alicia", type: 1 }); // also starts with 0x2c, like Alice
    await until(() => mgr.state.nodes.has(0x2c000001));
    const packets = () => out.filter((m) => m.type === "packet");
    radio.hear(rawPacket({ type: 2, payload: [0x1a, 0x2c, 0, 0] }));
    radio.hear(rawPacket({ type: 0, payload: [0xe7, 0xa3, 1, 1] }));            // a request between two nodes not seen before
    await until(() => packets().length === 2);
    expect(packets()[0]).toMatchObject({ from: 0, to: ME, hops: 0, fromKey: "2c" });
    expect(packets()[0]).not.toHaveProperty("toKey");                            // the recipient is known: us
    expect(packets()[1]).toMatchObject({ from: 0, to: 0, fromKey: "a3", toKey: "e7" });
    expect(mgr.state.database!.recentPackets().map((p) => [p.fromKey, p.toKey])).toEqual([["2c", undefined], ["a3", "e7"]]);
  });

  it("reconnects after the radio drops, and keeps its history", async () => {
    radio.drop();
    await until(() => mgr.status.state === "reconnecting");
    await until(() => mgr.status.state === "connected");
    expect(mgr.state.nodes.get(ALICE)?.name).toBe("Alice");
    expect(existsSync(join(dir, "radios", "1a2b3c01.db"))).toBe(true);
  });
});

describe("a device that isn't a companion radio", () => {
  it("says so at once when it just echoes what it is sent (a repeater's USB console)", async () => {
    const { createServer } = await import("node:net");
    const echo = createServer((s) => s.pipe(s));                       // sends every byte straight back
    const port = await new Promise<number>((r) => echo.listen(0, "127.0.0.1", () => r((echo.address() as any).port)));
    const dir = mkdtempSync(join(tmpdir(), "meshcore-echo-")), out: any[] = [];
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    const mgr = new RadioManager({ dataDir: dir, emit: (m) => out.push(m), linkOptions: { baseDelayMs: 5000, maxDelayMs: 5000 } },
      new AppConfig(join(dir, "app.json")));
    try {
      const t0 = Date.now();
      await mgr.connect({ kind: "meshcore", mode: "tcp", target: `127.0.0.1:${port}` });
      await until(() => mgr.status.state === "failed");
      expect(mgr.status.error).toMatch(/^This device sends back what it is sent, like a MeshCore repeater/);
      expect(Date.now() - t0).toBeLessThan(3000);                       // not after the connect time limit
      await new Promise((r) => setTimeout(r, 200));
      expect(mgr.status.state).toBe("failed");                           // and no retrying: it won't start answering
      expect(mgr.config.recent()).toEqual([]);                           // nor picked again on the next start
      expect(log.mock.calls.flat().join(" ")).not.toMatch(/unhandled frame/);
      expect(log.mock.calls.flat().join("\n")).toMatch(/\[meshcore\] couldn't connect over WiFi in \d+\.\ds — link: open the network connection \d+\.\ds, handshake \d+\.\ds \(failed\)/);
    } finally {
      log.mockRestore();
      await mgr.disconnect(false); echo.close(); rmSync(dir, { recursive: true, force: true });
    }
  });
});

// Regression: quitting (or switching radios) while the radio was still reading its channels closed the history
// first; the cut-short channel read then tried to save and logged "[db] saving channels failed … database is not open".
describe("disconnecting during setup", () => {
  it("doesn't write to the closed history when a channel read is cut short", async () => {
    const dir = mkdtempSync(join(tmpdir(), "meshcore-quit-"));
    const radio = new FakeMeshCore({ key: fakeKey(ME), name: "Pocket", channels: [{ name: "Public" }] });
    radio.silentChannels = true;
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    const mgr = new RadioManager({ dataDir: dir, emit: () => {} }, new AppConfig(join(dir, "app.json")));
    try {
      const port = await radio.listen();
      await mgr.connect({ kind: "meshcore", mode: "tcp", target: `127.0.0.1:${port}` });
      await until(() => radio.received.some((f) => f[0] === 31) && mgr.info().history != null); // waiting on channel 0
      const s = mgr.state;
      await mgr.disconnect(false);
      // The read gives up only after its time limit (15 s): do what it then does, now
      s.setChannel(0, null);
      s.touch(ALICE, { name: "Alice" }); s.flush();
      expect(err.mock.calls.filter((c) => String(c[0]).startsWith("[db]"))).toEqual([]);
    } finally {
      err.mockRestore(); log.mockRestore();
      await mgr.disconnect(false); await radio.close(); rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("connect timing", () => {
  let dir: string, radio: FakeMeshCore, mgr: RadioManager | undefined, log: ReturnType<typeof vi.spyOn>;
  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "meshcore-timing-"));
    radio = new FakeMeshCore({ key: fakeKey(ME), name: "Pocket", contacts: [{ key: fakeKey(ALICE, 0x22), name: "Alice", type: 1 }], channels: [{ name: "Public" }] });
    log = vi.spyOn(console, "log").mockImplementation(() => {});
  });
  afterEach(async () => { log.mockRestore(); await mgr?.disconnect(false); await radio.close(); rmSync(dir, { recursive: true, force: true }); });
  const line = () => (log.mock.calls.flat() as string[]).find((l) => typeof l === "string" && l.startsWith("[meshcore] connected over"));
  const SETUP = /; setup: its own details \d+\.\ds, device info \d+\.\ds, region \d+\.\ds, clock \d+\.\ds, channels \d+\.\ds \(1 slot\), battery \d+\.\ds$/;

  it("logs how long each stage took over WiFi", async () => {
    const port = await radio.listen();
    mgr = new RadioManager({ dataDir: dir, emit: () => {} }, new AppConfig(join(dir, "app.json")));
    await mgr.connect({ kind: "meshcore", mode: "tcp", target: `127.0.0.1:${port}` });
    await until(() => mgr!.status.state === "connected");
    expect(line()).toMatch(/^\[meshcore\] connected over WiFi in \d+\.\ds — link: open the network connection \d+\.\ds, handshake \d+\.\ds/);
    expect(line()).toMatch(SETUP);
  });

  it("logs how long each stage took over Bluetooth, the search included", async () => {
    const peripheral = radio.blePeripheral();
    mgr = new RadioManager({ dataDir: dir, emit: () => {},
      openMeshCore: (c) => new BleConnection(c.target, async () => { await new Promise((r) => setTimeout(r, 120)); return peripheral; }, 300) },
      new AppConfig(join(dir, "app.json")));
    await mgr.connect({ kind: "meshcore", mode: "ble", target: "MeshCore-Fake" });
    await until(() => mgr!.status.state === "connected");
    expect(line()).toMatch(/^\[meshcore\] connected over Bluetooth in \d+\.\ds — link: search 0\.[1-9]s, connect \d+\.\ds, find its services \d+\.\ds, subscribe \d+\.\ds, handshake \d+\.\ds/);
    expect(line()).toMatch(SETUP);
  });
});

describe("a MeshCore radio over Bluetooth", () => {
  let dir: string, radio: FakeMeshCore, mgr: RadioManager, out: any[], peripheral: any, found: string[];
  beforeEach(async () => {
    dir = mkdtempSync(join(tmpdir(), "meshcore-ble-"));
    radio = new FakeMeshCore({ key: fakeKey(ME), name: "Pocket", contacts: [{ key: fakeKey(ALICE, 0x22), name: "Alice", type: 1 }], channels: [{ name: "Public" }] });
    out = []; found = [];
    peripheral = radio.blePeripheral();
    mgr = new RadioManager({ dataDir: dir, emit: (m) => out.push(m), linkOptions: { baseDelayMs: 50, maxDelayMs: 100 },
      openMeshCore: (c) => new BleConnection(c.target, async (t) => { found.push(t); return peripheral; }, 300) }, new AppConfig(join(dir, "app.json")));
    await mgr.connect({ kind: "meshcore", mode: "ble", target: "MeshCore-Fake" });
    await until(() => mgr.status.state === "connected");
    await until(() => mgr.state.nodes.get(ALICE)?.contact === true); // contacts are read after connecting
  });
  afterEach(async () => { await mgr.disconnect(false); await radio.close(); rmSync(dir, { recursive: true, force: true }); });

  it("connects, loads the radio and its contacts, and exchanges messages one write at a time", async () => {
    expect(found).toEqual(["MeshCore-Fake"]);
    expect(mgr.info()).toMatchObject({ key: "meshcore:ble:MeshCore-Fake", label: "MeshCore Bluetooth MeshCore-Fake", nodeNum: ME });
    expect(mgr.state.nodes.get(ALICE)?.name).toBe("Alice");
    radio.deliver({ kind: "dm", from: fakeKey(ALICE, 0x22), text: "over bluetooth" });
    await until(() => out.some((m) => m.type === "text" && m.text === "over bluetooth"));
    await mgr.state.sendText("hi back", ALICE, 0);
    await until(() => out.some((m) => m.type === "textStatus"));
    expect(out.find((m) => m.type === "textStatus")).toMatchObject({ ok: true });
    expect(radio.sent).toEqual([{ to: Buffer.from(fakeKey(ALICE, 0x22).slice(0, 6)).toString("hex"), text: "hi back" }]);
    expect(peripheral.rx.writes[0][0]).toBe(22); // frames go as written, without a length header (22 = device query)
  });

  // Regression: a frame shorter than meshcore.js expects made its parser throw inside noble's native callback, which
  // stopped the whole server ("FATAL ERROR: Offset is outside the bounds of the DataView").
  it("skips a frame it can't read, and carries on", async () => {
    const { characteristics } = await peripheral.discoverSomeServicesAndCharacteristicsAsync();
    const tx = characteristics[1], warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      expect(() => tx.emit("data", Buffer.from([9, 1]))).not.toThrow();      // a "current time" answer cut short
      expect(warn.mock.calls.flat().join(" ")).toMatch(/^\[meshcore\] skipped a frame from the radio it couldn't read \(code 0x09, 2 bytes\): Offset is outside the bounds of the DataView/);
    } finally { warn.mockRestore(); }
    radio.deliver({ kind: "dm", from: fakeKey(ALICE, 0x22), text: "still here" });
    await until(() => out.some((m) => m.type === "text" && m.text === "still here"));
    expect(mgr.status.state).toBe("connected");
  });

  // Regression: on Windows a write to a radio it thinks has gone is dropped without an answer ("BLEManager::Write:
  // device not connected"). Every later write waited behind it, so nothing was sent or fetched, and the app never
  // reconnected because the radio's own data still arrived.
  it("reconnects when a Bluetooth write never finishes", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      peripheral.rx.dropWrites = 1;
      await mgr.state.sendText("anyone?", undefined, 0);
      await until(() => mgr.status.state !== "connected");
      await until(() => mgr.status.state === "connected");
      expect(found.length).toBe(2);
      expect(warn.mock.calls.flat().join(" ")).toMatch(/\[meshcore\] a Bluetooth write to the radio didn't finish within 0.3s: reconnecting/);
      expect(out.find((m) => m.type === "textStatus")).toMatchObject({ ok: false });
      radio.deliver({ kind: "dm", from: fakeKey(ALICE, 0x22), text: "back again" });       // and works after
      await until(() => out.some((m) => m.type === "text" && m.text === "back again"));
    } finally { warn.mockRestore(); }
  });

  it("reconnects when the radio goes out of range", async () => {
    await peripheral.disconnectAsync();
    await until(() => mgr.status.state === "reconnecting");
    await until(() => mgr.status.state === "connected");
    expect(found.length).toBe(2);
  });
});
