import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Protobuf } from "@meshtastic/core";
import {
  MeshState, NotConnectedError, adminU32, presetName, decodeSnr, packetHops, packetMessage, portName, routingError, varint,
  FAVORITE_SET, FAVORITE_REMOVE, PING_COOLDOWN_MS, PING_TIMEOUT_MS, REFRESH, encodeUser, deviceTelemetryRequest,
} from "../src/state.js";
import { Types } from "@meshtastic/core";
import { fromBinary, toBinary } from "@bufbuild/protobuf";
import { MeshDb } from "../src/db.js";

const hex = (u: Uint8Array) => Buffer.from(u).toString("hex");

describe("protobuf helpers", () => {
  it("encodes varints", () => {
    expect(varint(0)).toEqual([0]);
    expect(varint(127)).toEqual([0x7f]);
    expect(varint(128)).toEqual([0x80, 0x01]);
    expect(varint(300)).toEqual([0xac, 0x02]);
    expect(varint(0xffffffff)).toEqual([0xff, 0xff, 0xff, 0xff, 0x0f]);
  });
  it("builds the set/remove favorite admin message (fields 39/40, uint32)", () => {
    expect(hex(adminU32(FAVORITE_SET, 0x9b8c3d1f))).toBe("b8029ffab0dc09");
    expect(hex(adminU32(FAVORITE_REMOVE, 1))).toBe("c00201");
  });
  it("uses the field numbers from the real AdminMessage schema", () => {
    const f = Object.fromEntries(Protobuf.Admin.AdminMessageSchema.fields.map((x: any) => [x.localName, x.number]));
    expect(f.setFavoriteNode).toBe(FAVORITE_SET);
    expect(f.removeFavoriteNode).toBe(FAVORITE_REMOVE);
  });
});

describe("packet helpers", () => {
  it("decodes traceroute SNR (dB x4, -128 = unknown)", () => {
    expect(decodeSnr([20, -30, -128, 0])).toEqual([5, -7.5, null, 0]);
    expect(decodeSnr(undefined)).toEqual([]);
  });
  it("computes hops, or null when the firmware doesn't report hop_start", () => {
    expect(packetHops({ hopStart: 3, hopLimit: 3 })).toBe(0);
    expect(packetHops({ hopStart: 3, hopLimit: 1 })).toBe(2);
    expect(packetHops({ hopStart: 0, hopLimit: 3 })).toBeNull();
    expect(packetHops({})).toBeNull();
  });
  it("names ports", () => {
    expect(portName(1)).toBe("TEXT_MESSAGE_APP");
    expect(portName(70)).toBe("TRACEROUTE_APP");
    expect(portName(undefined)).toBe("ENCRYPTED");
    expect(portName(9999)).toBe("9999");
  });
  it("explains send failures", () => {
    expect(routingError({ error: Protobuf.Mesh.Routing_Error.NO_ROUTE })).toBe("No route to node");
    expect(routingError({ error: Protobuf.Mesh.Routing_Error.TIMEOUT })).toBe("No response");
    expect(routingError(new Error("boom"))).toBe("boom");
    expect(routingError(new NotConnectedError())).toMatch(/not connected/);
  });
  it("turns a MeshPacket into a browser message", () => {
    const m = packetMessage({
      id: 7, from: 1, to: 0xffffffff, rxSnr: 6.5, rxRssi: -90, hopStart: 3, hopLimit: 2, relayNode: 0x2c, viaMqtt: false,
      payloadVariant: { case: "decoded", value: { portnum: 3 } },
    }, 1000);
    expect(m).toEqual({ type: "packet", id: 7, from: 1, to: 0xffffffff, snr: 6.5, rssi: -90, hops: 1, relay: 0x2c, mqtt: false, port: "POSITION_APP", time: 1000 });
    expect(packetMessage({ from: 1, to: 2, payloadVariant: { case: "encrypted" }, relayNode: 0 }).relay).toBeNull();
  });
});

// ---- MeshState with a fake device ----

/** Minimal stand-in for MeshDevice: event dispatchers plus the three methods MeshState calls. */
function fakeDevice() {
  const handlers = new Map<string, ((x: any) => void)[]>();
  const events = new Proxy({}, {
    get: (_t, name: string) => ({ subscribe: (fn: (x: any) => void) => { handlers.set(name, [...(handlers.get(name) ?? []), fn]); } }),
  });
  return {
    events,
    emit: (name: string, payload: any) => (handlers.get(name) ?? []).forEach((fn) => fn(payload)),
    traceRoute: vi.fn(() => new Promise<number>(() => {})),
    sendPacket: vi.fn(async () => 1),
    sendText: vi.fn(async () => 1),
    configure: vi.fn(() => new Promise<number>(() => {})),
    requestPosition: vi.fn(async () => 1),
    calls: [] as string[],
    beginEditSettings: vi.fn(async function (this: any) { this.calls.push("begin"); return 1; }),
    setOwner: vi.fn(async function (this: any) { this.calls.push("owner"); return 1; }),
    setConfig: vi.fn(async function (this: any, c: any) { this.calls.push(c.payloadVariant.case); return 1; }),
    commitEditSettings: vi.fn(async function (this: any) { this.calls.push("commit"); return 1; }),
    setFixedPosition: vi.fn(async function (this: any) { this.calls.push("fixed"); return 1; }),
    removeFixedPosition: vi.fn(async function (this: any) { this.calls.push("unfixed"); return 1; }),
  };
}

describe("MeshState", () => {
  let now = 1_000_000;
  let out: any[];
  let dev: ReturnType<typeof fakeDevice>;
  let current: any;
  let state: MeshState;
  beforeEach(() => {
    vi.useFakeTimers();
    now = 1_000_000; out = [];
    dev = fakeDevice(); current = dev;
    state = new MeshState((m) => out.push(m), () => current, () => now);
    state.attach(dev as any);
  });
  afterEach(() => vi.useRealTimers());
  const last = (type: string) => [...out].reverse().find((m) => m.type === type);

  it("tracks this node and node info, using the radio's last-heard time", () => {
    dev.emit("onMyNodeInfo", { myNodeNum: 42 });
    dev.emit("onNodeInfoPacket", { num: 7, user: { longName: "Hill", shortName: "HL" }, isFavorite: true, hopsAway: 2, lastHeard: 500,
      position: { latitudeI: 473000000, longitudeI: -1223000000 } });
    expect(state.myNode).toBe(42);
    expect(state.nodes.get(7)).toMatchObject({ name: "Hill", short: "HL", fav: true, hopsAway: 2, lastHeard: 500_000, lat: 47.3, lon: -122.3 });
    expect(state.snapshot()).toMatchObject({ me: 42, nodes: [{ num: 7 }] });
  });

  it("only takes SNR from packets heard directly (0 hops)", () => {
    dev.emit("onMeshPacket", { from: 5, to: 1, rxSnr: 9, hopStart: 3, hopLimit: 3, payloadVariant: { case: "encrypted" } });
    dev.emit("onMeshPacket", { from: 5, to: 1, rxSnr: -12, hopStart: 3, hopLimit: 1, payloadVariant: { case: "encrypted" } });
    expect(state.nodes.get(5)!.snr).toBe(9);
    expect(out.filter((m) => m.type === "packet")).toHaveLength(2);
  });

  it("ignores events from a device that has been replaced", () => {
    current = fakeDevice();                            // reconnected: a new device is live
    dev.emit("onMeshPacket", { from: 5, to: 1, payloadVariant: { case: "encrypted" } });
    dev.emit("onMyNodeInfo", { myNodeNum: 99 });
    expect(out).toEqual([]);
    expect(state.myNode).toBeUndefined();
  });

  describe("ping", () => {
    it("reports round trip time and the route", () => {
      state.ping(9);
      expect(dev.traceRoute).toHaveBeenCalledWith(9);
      expect(last("ping")).toMatchObject({ num: 9, state: "sending" });
      now += 4200;
      dev.emit("onTraceRoutePacket", { from: 9, data: { route: [3], routeBack: [], snrTowards: [24, 8], snrBack: [-128] } });
      expect(last("ping")).toEqual({ type: "ping", num: 9, state: "ok", rtt: 4200, route: [3], routeBack: [], snrTowards: [6, 2], snrBack: [null] });
    });

    it("enforces the 30s cooldown", () => {
      state.ping(9);
      dev.emit("onTraceRoutePacket", { from: 9, data: {} });
      now += 10_000;
      state.ping(8);
      expect(last("ping")).toMatchObject({ num: 8, state: "fail", error: expect.stringMatching(/Wait 20s/) });
      now += PING_COOLDOWN_MS;
      state.ping(8);
      expect(last("ping")).toMatchObject({ num: 8, state: "sending" });
    });

    it("times out after 60s without a reply", () => {
      state.ping(9);
      vi.advanceTimersByTime(PING_TIMEOUT_MS);
      expect(last("ping")).toMatchObject({ num: 9, state: "fail", error: "No response within 60s" });
    });

    it("reports a routing error from the radio", async () => {
      dev.traceRoute.mockReturnValueOnce(Promise.reject({ id: 1, error: Protobuf.Mesh.Routing_Error.NO_CHANNEL }));
      state.ping(9);
      await vi.runAllTicks(); await Promise.resolve(); await Promise.resolve();
      expect(last("ping")).toMatchObject({ num: 9, state: "fail", error: "Node is on a different channel" });
    });

    it("fails pending pings when the radio disconnects", () => {
      state.ping(9);
      state.detach();
      expect(last("ping")).toMatchObject({ num: 9, state: "fail", error: expect.stringMatching(/disconnected/) });
      vi.advanceTimersByTime(PING_TIMEOUT_MS);              // the old timeout must not fire a second failure
      expect(out.filter((m) => m.type === "ping" && m.state === "fail")).toHaveLength(1);
    });

    it("refuses to ping itself or without a radio", () => {
      dev.emit("onMyNodeInfo", { myNodeNum: 42 });
      state.ping(42);
      expect(last("ping")).toMatchObject({ state: "fail", error: "That is this node" });
      current = undefined;
      state.ping(9);
      expect(last("ping")).toMatchObject({ state: "fail", error: expect.stringMatching(/not connected/) });
    });
  });

  describe("channels", () => {
    it("names channels like the Meshtastic apps: own name, else the preset for the primary, else Channel N", () => {
      dev.emit("onChannelPacket", { index: 0, role: 1, settings: { name: "" } });
      dev.emit("onChannelPacket", { index: 1, role: 2, settings: { name: "Family" } });
      dev.emit("onChannelPacket", { index: 2, role: 2, settings: {} });
      expect(state.channels().map((c) => c.name)).toEqual(["Primary", "Family", "Channel 2"]);
      dev.emit("onConfigPacket", { payloadVariant: { case: "lora", value: { usePreset: true, modemPreset: 7 } } });
      expect(state.channels()[0].name).toBe("LongModerate");
      dev.emit("onConfigPacket", { payloadVariant: { case: "lora", value: { usePreset: false } } });
      expect(state.channels()[0].name).toBe("Custom");
      dev.emit("onChannelPacket", { index: 2, role: 0 }); // disabled
      expect(state.channels().map((c) => c.index)).toEqual([0, 1]);
      expect(last("channels").channels).toHaveLength(2);
      expect((state.snapshot() as any).channels).toHaveLength(2);
    });

    it("ignores out-of-range channel indexes and other config sections", () => {
      dev.emit("onChannelPacket", { index: 9, role: 2, settings: { name: "bad" } });
      dev.emit("onConfigPacket", { payloadVariant: { case: "position", value: {} } });
      expect(state.channels()).toEqual([]);
    });

    it("presetName formats modem presets", () => {
      expect([0, 4, 8].map(presetName)).toEqual(["LongFast", "MediumFast", "ShortTurbo"]);
      expect(presetName(undefined)).toBeUndefined();
    });
  });

  describe("sending text", () => {
    it("sends on the chosen channel and reports delivery as a textStatus", async () => {
      dev.sendText = vi.fn(async () => 777) as any;
      await state.sendText("hi", undefined, 2);
      expect(dev.sendText).toHaveBeenCalledWith("hi", "broadcast", true, 2, undefined, undefined);
      await Promise.resolve(); await Promise.resolve();
      expect(last("textStatus")).toEqual({ type: "textStatus", id: 777, ok: true });
    });

    it("refuses a message longer than 200 bytes, before it reaches the radio", async () => {
      dev.sendText = vi.fn(async () => 779) as any;
      await state.sendText("é".repeat(100), undefined, 0);                          // 200 bytes: fits
      await expect(state.sendText("é".repeat(100) + "!", undefined, 0)).rejects.toThrow("Too long: 1 byte over Meshtastic's 200-byte limit");
      expect(dev.sendText).toHaveBeenCalledTimes(1);
      expect(state.snapshot()).toMatchObject({ caps: { text: { maxBytes: 200 } } });
    });

    it("reports a failed delivery with a readable reason", async () => {
      dev.sendText = vi.fn(() => Promise.reject({ id: 778, error: Protobuf.Mesh.Routing_Error.MAX_RETRANSMIT })) as any;
      await state.sendText("hi", 42);
      await Promise.resolve(); await Promise.resolve();
      expect(last("textStatus")).toEqual({ type: "textStatus", id: 778, ok: false, error: "No response after retries" });
    });

    describe("replies and reactions", () => {
      /** A text packet as the library gives it: the whole packet first, then the message event (which drops the reply fields). */
      const textPacket = (p: { id: number; from: number; to?: number; channel?: number; text: string; replyId?: number; emoji?: number }) => {
        const to = p.to ?? 0xffffffff;
        dev.emit("onMeshPacket", { id: p.id, from: p.from, to, channel: p.channel ?? 0, hopStart: 3, hopLimit: 3,
          payloadVariant: { case: "decoded", value: { portnum: 1, replyId: p.replyId ?? 0, emoji: p.emoji ?? 0 } } });
        dev.emit("onMessagePacket", { id: p.id, from: p.from, to, channel: p.channel ?? 0, data: p.text });
        return [...out].reverse().find((m) => m.type === "text");
      };
      beforeEach(() => {
        dev.emit("onMyNodeInfo", { myNodeNum: 42 });
        dev.emit("onNodeInfoPacket", { num: 7, user: { longName: "Hill", shortName: "HL" } });
      });

      it("keeps how a message got here: hops, the node it was heard from, the signal, and MQTT", () => {
        const packet = (id: number, from: number, extra: object) => {
          dev.emit("onMeshPacket", { id, from, to: 0xffffffff, channel: 0, ...extra, payloadVariant: { case: "decoded", value: { portnum: 1 } } });
          dev.emit("onMessagePacket", { id, from, to: 0xffffffff, channel: 0, data: `text ${id}` });
          return last("text");
        };
        expect(packet(800, 9, { hopStart: 5, hopLimit: 3, relayNode: 7, rxSnr: 6.25, rxRssi: -97 }).path)
          .toEqual({ hops: 2, relay: { id: "07", num: 7 }, snr: 6.25, rssi: -97 });           // relay byte 7: Hill
        expect(packet(801, 9, { hopStart: 3, hopLimit: 3, relayNode: 0x5c, viaMqtt: true }).path)
          .toEqual({ hops: 0, relay: { id: "5c" }, mqtt: true });                             // no known node ends in 5c
        expect(packet(802, 9, {}).path).toEqual({ hops: null });                             // older firmware: nothing said
        expect(packet(803, 42, { hopStart: 3, hopLimit: 3 })).not.toHaveProperty("path");    // our own message
      });

      it("links a reply or a reaction from the mesh to the message it answers", () => {
        const orig = textPacket({ id: 500, from: 7, channel: 1, text: "Trail is muddy" });
        expect(orig).toMatchObject({ pktId: 500, mid: -1 });
        expect(textPacket({ id: 501, from: 9, channel: 1, text: "thanks", replyId: 500 }))
          .toMatchObject({ text: "thanks", replyTo: orig.mid, quote: { from: 7, text: "Trail is muddy" } });
        const r = textPacket({ id: 502, from: 9, channel: 1, text: "👍", replyId: 500, emoji: 1 });
        expect(r).toMatchObject({ replyTo: orig.mid, reaction: true });
        const lost = textPacket({ id: 503, from: 9, text: "re: something older", replyId: 12345 });
        expect(lost).not.toHaveProperty("replyTo");                         // the original isn't saved: kept as a plain message
        expect(lost).not.toHaveProperty("quote");
      });

      it("sends a reply where the message was, naming its packet, and a reaction as emoji 1", async () => {
        const chan = textPacket({ id: 600, from: 7, channel: 3, text: "Who's up?" });
        const dm = textPacket({ id: 601, from: 7, to: 42, text: "psst" });
        dev.sendText = vi.fn(async () => 1) as any;
        await state.sendText("me", undefined, 0, { replyTo: chan.mid });
        expect(dev.sendText).toHaveBeenLastCalledWith("me", "broadcast", true, 3, 600, undefined);  // its channel, not the one given
        await state.sendText("❤️", undefined, 0, { replyTo: dm.mid, reaction: true });
        expect(dev.sendText).toHaveBeenLastCalledWith("❤️", 7, true, 0, 601, 1);                     // a DM goes back to its sender
        await expect(state.sendText("nice one", undefined, 0, { replyTo: dm.mid, reaction: true })).rejects.toThrow("A reaction is one emoji");
        await expect(state.sendText("hi", undefined, 0, { replyTo: 99999 })).rejects.toThrow("That message is no longer in history");
      });

      it("links its own reply, echoed back while it is sent, even to a message with no packet id", async () => {
        state.recordMessage({ from: 7, to: 0xffffffff, channel: 0, text: "saved before replies were kept" });
        const old = last("text");
        dev.sendText = vi.fn(async (text: string) => { textPacket({ id: 700, from: 42, text }); return 700; }) as any;
        await state.sendText("👋", undefined, 0, { replyTo: old.mid, reaction: true });
        expect(dev.sendText).toHaveBeenLastCalledWith("👋", "broadcast", true, 0, undefined, undefined); // sent plain on air
        expect(last("text")).toMatchObject({ from: 42, text: "👋", replyTo: old.mid, reaction: true });
      });
    });

    it("rejects channels outside 0 to 7", async () => {
      await expect(state.sendText("hi", undefined, 8)).rejects.toThrow(/Channel must be 0 to 7/);
      await expect(state.sendText("hi", undefined, -1)).rejects.toThrow();
    });

    it("includes the packet id on messages so the page can match the delivery status", () => {
      dev.emit("onMessagePacket", { id: 777, from: 1, to: 0xffffffff, channel: 2, data: "hi" });
      expect(last("text")).toMatchObject({ id: 777, channel: 2, text: "hi" });
    });
  });

  describe("radio settings", () => {
    const R = Protobuf.Config.Config_DeviceConfig_Role, REG = Protobuf.Config.Config_LoRaConfig_RegionCode;
    const connect = () => {
      dev.emit("onMyNodeInfo", { myNodeNum: 42 });
      dev.emit("onNodeInfoPacket", { num: 42, user: { id: "!0000002a", longName: "Base Camp", shortName: "BASE", hwModel: 43 } });
      dev.emit("onConfigPacket", { payloadVariant: { case: "device", value: { role: R.CLIENT, rebroadcastMode: 0, nodeInfoBroadcastSecs: 10800 } } });
      dev.emit("onConfigPacket", { payloadVariant: { case: "lora", value: { usePreset: true, modemPreset: 0, region: REG.US, hopLimit: 3, txEnabled: true, txPower: 0, channelNum: 20 } } });
    };
    const value = (key: string) => state.settings()!.fields.find((f) => f.key === key)?.value;

    it("shows nothing until the radio sent its LoRa config, then owner, device and LoRa fields", () => {
      expect(state.snapshot().settings).toBeNull();
      connect();
      const st = state.snapshot().settings as any;
      expect(st.fields.map((f: any) => f.key)).toEqual(["owner.longName", "owner.shortName", "device.role", "device.rebroadcastMode",
        "device.nodeInfoBroadcastSecs", "lora.region", "lora.modemPreset", "lora.hopLimit", "lora.txPower", "lora.txEnabled"]);
      expect(value("owner.shortName")).toBe("BASE");
      expect(value("lora.region")).toBe(REG.US);
      const role = st.fields.find((f: any) => f.key === "device.role");
      expect(role.options).toContainEqual({ value: R.CLIENT_MUTE, label: "Client mute" });
      expect(role.options.some((o: any) => o.value === R.ROUTER_CLIENT)).toBe(false);   // deprecated: not offered
      expect(st.fields.find((f: any) => f.key === "lora.modemPreset").options[0]).toEqual({ value: 0, label: "LongFast" });
      expect(last("settings").settings.fields).toHaveLength(10);
    });

    it("sends only the parts that changed, in one edit, keeping the rest of each part as the radio has it", async () => {
      connect();
      await state.saveSettings({ "owner.shortName": "BC", "lora.hopLimit": 5 });
      expect(dev.calls).toEqual(["begin", "owner", "lora", "commit"]);
      const owner: any = (dev.setOwner.mock.calls[0] as any[])[0];
      expect(owner).toMatchObject({ id: "!0000002a", longName: "Base Camp", shortName: "BC", hwModel: 43 });
      const lora: any = (dev.setConfig.mock.calls[0] as any[])[0];
      expect(lora.payloadVariant.value).toMatchObject({ hopLimit: 5, region: REG.US, channelNum: 20, usePreset: true });
      // what goes to the radio encodes, and reads back the same
      const bytes = toBinary(Protobuf.Config.ConfigSchema, lora);
      expect(fromBinary(Protobuf.Config.ConfigSchema, bytes).payloadVariant.value).toMatchObject({ hopLimit: 5, channelNum: 20 });
      expect(value("lora.hopLimit")).toBe(5);
      expect(state.nodes.get(42)).toMatchObject({ short: "BC" });
      expect(last("settingsSaved")).toBeDefined();
    });

    it("turns presets back on when a preset is picked", async () => {
      connect();
      dev.emit("onConfigPacket", { payloadVariant: { case: "lora", value: { usePreset: false, modemPreset: 0, region: REG.US, hopLimit: 3 } } });
      await state.saveSettings({ "lora.modemPreset": 4 });
      expect((dev.setConfig.mock.calls[0] as any[])[0].payloadVariant.value).toMatchObject({ usePreset: true, modemPreset: 4 });
    });

    it("refuses bad values with a readable reason, sending nothing", async () => {
      connect();
      await expect(state.saveSettings({ "owner.shortName": "ABCDE" })).rejects.toThrow("Short name: at most 4 bytes");
      await expect(state.saveSettings({ "lora.hopLimit": 9 })).rejects.toThrow("Hop limit: at most 7");
      await expect(state.saveSettings({ "lora.region": 999 })).rejects.toThrow("Region: not one of the choices");
      await expect(state.saveSettings({ "device.nodeInfoBroadcastSecs": 60 })).rejects.toThrow("0 (the default) or at least 3600");
      await expect(state.saveSettings({ "lora.channelNum": 1 })).rejects.toThrow("Unknown setting");
      expect(dev.calls).toEqual([]);
    });

    describe("fixed position", () => {
      const withPosition = (fixedPosition: boolean) => {
        connect();
        dev.emit("onConfigPacket", { payloadVariant: { case: "position", value: { fixedPosition, positionBroadcastSecs: 900 } } });
      };

      it("shows whether it is on, and the radio's own position", () => {
        withPosition(false);
        dev.emit("onPositionPacket", { from: 42, data: { latitudeI: 473000000, longitudeI: -1223000000 } });
        const pos = state.settings()!.fields.filter((f) => f.section === "Fixed position");
        expect(pos.map((f) => [f.key, f.value])).toEqual([["position.fixed", false], ["position.lat", 47.3], ["position.lon", -122.3]]);
      });

      it("sets it from a new latitude and longitude, outside a settings edit (turning it on)", async () => {
        withPosition(false);
        await state.saveSettings({ "position.lat": 47.61, "position.lon": -122.33 });
        expect(dev.calls).toEqual(["fixed"]);
        expect(dev.setFixedPosition).toHaveBeenCalledWith(47.61, -122.33);
        expect(value("position.fixed")).toBe(true);
        expect(state.nodes.get(42)).toMatchObject({ lat: 47.61, lon: -122.33 });
        expect(last("settingsSaved")).toBeDefined();
      });

      it("goes back to the GPS when turned off, and sends both kinds of change together", async () => {
        withPosition(true);
        await state.saveSettings({ "position.fixed": false, "lora.hopLimit": 4 });
        expect(dev.calls).toEqual(["begin", "lora", "commit", "unfixed"]);
        expect(value("position.fixed")).toBe(false);
      });

      it("needs a position to fix", async () => {
        withPosition(false);
        await expect(state.saveSettings({ "position.fixed": true })).rejects.toThrow("Fixed position: enter a latitude and longitude");
        expect(dev.calls).toEqual([]);
      });
    });

    it("says the radio may have restarted when it doesn't confirm the change", async () => {
      connect();
      dev.commitEditSettings.mockRejectedValueOnce({ id: 1, error: Protobuf.Mesh.Routing_Error.TIMEOUT });
      await expect(state.saveSettings({ "lora.hopLimit": 4 })).rejects.toThrow(/No response\. The radio may have restarted/);
    });
  });

  describe("favorites", () => {
    it("sends the admin message to this radio and updates the node", async () => {
      dev.emit("onNodeInfoPacket", { num: 7, user: { longName: "Hill" } });
      await state.setFavorite(7, true);
      expect(dev.sendPacket).toHaveBeenCalledWith(adminU32(FAVORITE_SET, 7), Protobuf.Portnums.PortNum.ADMIN_APP, "self");
      expect(state.nodes.get(7)!.fav).toBe(true);
      expect(last("node").node).toMatchObject({ num: 7, fav: true });
      await state.setFavorite(7, false);
      expect(dev.sendPacket).toHaveBeenLastCalledWith(adminU32(FAVORITE_REMOVE, 7), Protobuf.Portnums.PortNum.ADMIN_APP, "self");
    });

    it("throws NotConnectedError without a radio", async () => {
      current = undefined;
      await expect(state.setFavorite(7, true)).rejects.toBeInstanceOf(NotConnectedError);
      await expect(state.sendText("hi")).rejects.toBeInstanceOf(NotConnectedError);
    });
  });
});

describe("refreshing nodes", () => {
  const DAY = 86_400_000, ME = 42;
  let now: number, out: any[], dev: ReturnType<typeof fakeDevice>, current: any, state: MeshState, db: MeshDb;
  const of = (type: string) => out.filter((m) => m.type === type);
  const configured = () => dev.emit("onDeviceStatus", Types.DeviceStatusEnum.DeviceConfigured);
  const me = { id: "!0000002a", longName: "Base", shortName: "BS", publicKey: new Uint8Array([9, 9, 9]) };
  beforeEach(() => {
    vi.useFakeTimers();
    now = 100 * DAY; out = [];
    db = new MeshDb(":memory:");
    dev = fakeDevice(); current = dev;
    state = new MeshState((m) => out.push(m), () => current, () => now, db);
    state.attach(dev as any);
    dev.emit("onMyNodeInfo", { myNodeNum: ME });
    dev.emit("onNodeInfoPacket", { num: ME, user: me, lastHeard: now / 1000 });
  });
  afterEach(() => { vi.useRealTimers(); db.close(); });

  describe("from the radio", () => {
    it("asks the radio for its node list again and reports when it is done", () => {
      state.refreshNodes();
      expect(dev.configure).toHaveBeenCalledTimes(1);
      expect(of("nodesRefresh")).toEqual([{ type: "nodesRefresh", state: "running" }]);
      state.refreshNodes(); // already running
      expect(dev.configure).toHaveBeenCalledTimes(1);
      dev.emit("onNodeInfoPacket", { num: 7, user: { longName: "Hill" }, lastHeard: now / 1000 });
      configured();
      expect(of("nodesRefresh").at(-1)).toEqual({ type: "nodesRefresh", state: "done", nodes: 2, added: 1, removed: 0 });
      configured(); // later "configured" events don't repeat it
      expect(of("nodesRefresh")).toHaveLength(2);
    });

    it("fails when the radio doesn't answer in time, or isn't connected", () => {
      state.refreshNodes();
      vi.advanceTimersByTime(REFRESH.resyncTimeoutMs);
      expect(of("nodesRefresh").at(-1)).toMatchObject({ state: "fail", error: expect.stringMatching(/within 120s/) });
      current = undefined;
      expect(() => state.refreshNodes()).toThrow(/not connected/);
    });

    it("fails when the radio refuses the request", async () => {
      dev.configure.mockReturnValueOnce(Promise.reject(new Error("write failed")));
      state.refreshNodes();
      await vi.advanceTimersByTimeAsync(0);
      expect(of("nodesRefresh").at(-1)).toEqual({ type: "nodesRefresh", state: "fail", error: "write failed" });
    });

    it("keeps the radio's last-heard time for stored positions instead of treating them as heard now", () => {
      dev.emit("onNodeInfoPacket", { num: 7, user: { longName: "Hill" }, lastHeard: (now - 9 * DAY) / 1000 });
      dev.emit("onPositionPacket", { from: 7, to: 7, data: { latitudeI: 470000000, longitudeI: -1220000000 } }); // stored, sent along
      expect(state.nodes.get(7)).toMatchObject({ lastHeard: now - 9 * DAY, lat: 47 });
      dev.emit("onPositionPacket", { from: 7, to: 0xffffffff, data: { latitudeI: 480000000, longitudeI: -1220000000 } }); // heard
      expect(state.nodes.get(7)!.lastHeard).toBe(now);
    });

    it("keeps this app's last-heard time when it is newer than the radio's", () => {
      dev.emit("onMeshPacket", { from: 7, to: 1, payloadVariant: { case: "encrypted" } });
      dev.emit("onNodeInfoPacket", { num: 7, user: { longName: "Hill" }, lastHeard: (now - DAY) / 1000 });
      expect(state.nodes.get(7)!.lastHeard).toBe(now);
    });
  });

  describe("clearing stale nodes", () => {
    beforeEach(() => {
      const heard = (num: number, daysAgo: number, extra: any = {}) =>
        dev.emit("onNodeInfoPacket", { num, user: { longName: "N" + num }, lastHeard: (now - daysAgo * DAY) / 1000, ...extra });
      heard(1, 1); heard(2, 8); heard(3, 30, { isFavorite: true }); heard(4, 8);
      state.flush();
      db.addTelemetry({ time: now - 8 * DAY, num: 2, battery: 50 });
      db.addMessage({ time: now - 8 * DAY, from: 2, to: 0xffffffff, channel: 0, text: "hi" });
      db.addMessage({ time: now - DAY, from: 1, to: 0xffffffff, channel: 0, text: "stays" });
      db.noteLink(2, ME, now - 8 * DAY);
      state.neighbors.set(1, { time: now, interval: null, neighbors: [{ num: 2, snr: 3 }, { num: ME, snr: 1 }] });
    });

    it("lists nodes not heard for the set number of days, never favorites or this radio", () => {
      expect(state.staleNodes().sort()).toEqual([2, 4]);
      state.setStaleDays(31);
      expect(state.staleNodes()).toEqual([]);
      expect(db.getMeta("staleDays")).toBe("31");
      expect(() => state.setStaleDays(0)).toThrow(/1 to 365/);
      expect(() => state.setStaleDays(2.5)).toThrow();
    });

    it("clears them after a refresh, with their history, when asked", () => {
      state.refreshNodes(true);
      dev.emit("onNodeInfoPacket", { num: 4, user: { longName: "N4" }, lastHeard: now / 1000 }); // the radio heard 4 recently
      configured();
      expect([...state.nodes.keys()].sort()).toEqual([1, 3, 4, ME].sort());
      expect(of("nodesRemoved")).toEqual([{ type: "nodesRemoved", nums: [2] }]);
      expect(of("nodesRefresh").at(-1)).toMatchObject({ state: "done", removed: 1 });
      expect(state.neighbors.get(1)!.neighbors).toEqual([{ num: ME, snr: 1 }]);
      expect(db.loadNodes().map((n) => n.num)).not.toContain(2);
      expect(db.telemetryFor(2)).toEqual([]);
      expect(db.allMessages().map((m) => m.text)).toEqual(["stays"]);
      expect(db.recentLinks(0)).toEqual([]);
    });

    it("leaves them when not asked", () => {
      state.refreshNodes();
      configured();
      expect(state.nodes.has(2)).toBe(true);
      expect(of("nodesRemoved")).toEqual([]);
    });

    it("uses the saved number of days after a restart", () => {
      state.setStaleDays(3);
      const again = new MeshState(() => {}, () => undefined, () => now, db);
      expect(again.staleDays).toBe(3);
    });
  });

  describe("scanning the mesh", () => {
    it("broadcasts this radio's own details asking for replies, and counts new nodes", () => {
      state.scanNodes();
      const [payload, port, to, channel, wantAck, wantResponse] = dev.sendPacket.mock.calls[0] as any[];
      expect([port, to, channel, wantAck, wantResponse]).toEqual([Protobuf.Portnums.PortNum.NODEINFO_APP, "broadcast", 0, false, true]);
      const sent = fromBinary(Protobuf.Mesh.UserSchema, payload);
      expect(sent).toMatchObject({ id: "!0000002a", longName: "Base", shortName: "BS" });
      expect([...sent.publicKey]).toEqual([9, 9, 9]); // keeps our key on other nodes
      expect(of("scan")).toEqual([{ type: "scan", state: "sent", readyAt: now + REFRESH.scanCooldownMs }]);

      dev.emit("onUserPacket", { from: 77, to: ME, data: { longName: "Newcomer", shortName: "NC", hwModel: 43 } });
      expect(state.nodes.get(77)).toMatchObject({ name: "Newcomer", short: "NC", lastHeard: now });
      vi.advanceTimersByTime(REFRESH.scanWindowMs);
      expect(of("scan").at(-1)).toEqual({ type: "scan", state: "done", added: 1, readyAt: now + REFRESH.scanCooldownMs });
    });

    it("allows one scan every 10 minutes", () => {
      state.scanNodes();
      now += REFRESH.scanCooldownMs - 60_000;
      expect(() => state.scanNodes()).toThrow(/Wait 1 min/);
      now += 60_000;
      expect(() => state.scanNodes()).not.toThrow();
      expect(dev.sendPacket).toHaveBeenCalledTimes(2);
    });

    it("needs this radio's own details first", () => {
      const fresh = new MeshState(() => {}, () => current, () => now);
      fresh.attach(dev as any);
      expect(() => fresh.scanNodes()).toThrow(/own details/);
    });

    it("reports a failure to send, but not a missing acknowledgement", async () => {
      dev.sendPacket.mockReturnValueOnce(Promise.reject({ id: 1, error: Protobuf.Mesh.Routing_Error.TIMEOUT }) as any);
      state.scanNodes();
      await vi.advanceTimersByTimeAsync(0);
      expect(of("scan").map((m) => m.state)).toEqual(["sent"]);
      now += REFRESH.scanCooldownMs;
      vi.advanceTimersByTime(REFRESH.scanWindowMs);
      dev.sendPacket.mockReturnValueOnce(Promise.reject(new Error("Device connection lost")) as any);
      state.scanNodes();
      await vi.advanceTimersByTimeAsync(0);
      expect(of("scan").at(-1)).toMatchObject({ state: "fail", error: "Device connection lost" });
    });
  });

  describe("one node", () => {
    it("asks the node for its details, position and telemetry, and reports the answer", () => {
      state.refreshNode(7);
      const P = Protobuf.Portnums.PortNum;
      expect(dev.sendPacket).toHaveBeenCalledWith(encodeUser(me), P.NODEINFO_APP, 7);
      expect(dev.sendPacket).toHaveBeenCalledWith(deviceTelemetryRequest(), P.TELEMETRY_APP, 7);
      expect(dev.requestPosition).toHaveBeenCalledWith(7);
      expect(of("nodeRefresh")).toEqual([{ type: "nodeRefresh", num: 7, state: "sending", readyAt: now + REFRESH.nodeCooldownMs }]);
      dev.emit("onTelemetryPacket", { from: 7, data: { variant: { case: "deviceMetrics", value: { batteryLevel: 64 } } } });
      expect(of("nodeRefresh").at(-1)).toEqual({ type: "nodeRefresh", num: 7, state: "ok", time: now });
      expect(state.nodes.get(7)!.battery).toBe(64);
    });

    it("reports no answer after 60s, and a routing error right away", async () => {
      state.refreshNode(7);
      vi.advanceTimersByTime(REFRESH.nodeTimeoutMs);
      expect(of("nodeRefresh").at(-1)).toMatchObject({ num: 7, state: "fail", error: "No response within 60s" });
      dev.requestPosition.mockReturnValueOnce(Promise.reject({ id: 1, error: Protobuf.Mesh.Routing_Error.NO_ROUTE }) as any);
      state.refreshNode(8);
      await vi.advanceTimersByTimeAsync(0);
      expect(of("nodeRefresh").at(-1)).toMatchObject({ num: 8, state: "fail", error: "No route to node" });
    });

    it("refuses this radio, and the same node again within 60s", () => {
      expect(() => state.refreshNode(ME)).toThrow(/this node/);
      state.refreshNode(7);
      dev.emit("onUserPacket", { from: 7, to: ME, data: { longName: "Hill" } });
      expect(() => state.refreshNode(7)).toThrow(/Wait 60s/);
      now += REFRESH.nodeCooldownMs;
      expect(() => state.refreshNode(7)).not.toThrow();
    });

    it("fails what is waiting when the radio goes away", () => {
      state.refreshNode(7);
      state.refreshNodes();
      state.detach();
      expect(of("nodeRefresh").at(-1)).toMatchObject({ num: 7, state: "fail", error: expect.stringMatching(/disconnected/) });
      expect(of("nodesRefresh").at(-1)).toMatchObject({ state: "fail" });
    });
  });
});
