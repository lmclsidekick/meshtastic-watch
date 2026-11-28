import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Protobuf } from "@meshtastic/core";
import {
  MeshState, NotConnectedError, adminU32, presetName, decodeSnr, packetHops, packetMessage, portName, routingError, varint,
  FAVORITE_SET, FAVORITE_REMOVE, PING_COOLDOWN_MS, PING_TIMEOUT_MS,
} from "../src/state.js";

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
      expect(dev.sendText).toHaveBeenCalledWith("hi", "broadcast", true, 2);
      await Promise.resolve(); await Promise.resolve();
      expect(last("textStatus")).toEqual({ type: "textStatus", id: 777, ok: true });
    });

    it("reports a failed delivery with a readable reason", async () => {
      dev.sendText = vi.fn(() => Promise.reject({ id: 778, error: Protobuf.Mesh.Routing_Error.MAX_RETRANSMIT })) as any;
      await state.sendText("hi", 42);
      await Promise.resolve(); await Promise.resolve();
      expect(last("textStatus")).toEqual({ type: "textStatus", id: 778, ok: false, error: "No response after retries" });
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
