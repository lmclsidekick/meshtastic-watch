import { describe, expect, it, vi } from "vitest";
import { MeshState, NotSupportedError, type RadioDriver } from "../src/state.js";
import { MeshtasticDriver } from "../src/drivers/meshtastic.js";

/** A driver for a radio that can only send texts (like MeshCore will be at first). */
function textOnly(): RadioDriver & { sendText: ReturnType<typeof vi.fn>; detach: ReturnType<typeof vi.fn> } {
  return {
    kind: "meshcore",
    caps: { traffic: false, neighbors: false, ping: false, favorites: false, refresh: false, scan: false },
    snapshot: () => ({ extra: 1 }),
    detach: vi.fn(),
    sendText: vi.fn(async () => {}),
  };
}

describe("radio drivers", () => {
  it("uses the Meshtastic driver by default", () => {
    const s = new MeshState(() => {}, () => undefined);
    expect(s.driver).toBeInstanceOf(MeshtasticDriver);
    expect(s.driver.caps.traffic).toBe(true);
    expect(s.snapshot()).toMatchObject({ scanReadyAt: 0 });
  });

  it("hands sending to the active driver and adds its snapshot fields", async () => {
    const out: any[] = [];
    const s = new MeshState((m) => out.push(m), () => undefined);
    const d = textOnly();
    s.useDriver(d);
    await s.sendText("hi", 0x1234, 2);
    expect(d.sendText).toHaveBeenCalledWith("hi", 0x1234, 2, undefined);
    await expect(s.sendText("hi", undefined, 9)).rejects.toThrow(/Channel must be/);
    expect(s.snapshot()).toMatchObject({ extra: 1 });
    expect(s.snapshot()).not.toHaveProperty("scanReadyAt");
  });

  it("says plainly when the radio can't do something", async () => {
    const out: any[] = [];
    const s = new MeshState((m) => out.push(m), () => undefined);
    s.useDriver(textOnly());
    await expect(s.setFavorite(1, true)).rejects.toBeInstanceOf(NotSupportedError);
    expect(() => s.refreshNodes()).toThrow(/Refreshing the node list isn't available/);
    expect(() => s.scanNodes()).toThrow(NotSupportedError);
    expect(() => s.refreshNode(5)).toThrow(NotSupportedError);
    s.ping(5);
    expect(out).toContainEqual({ type: "ping", num: 5, state: "fail", error: "Ping isn't available on this kind of radio" });
  });

  it("detaches the old driver when switching, and goes back to Meshtastic when a Meshtastic device attaches", () => {
    const s = new MeshState(() => {}, () => undefined);
    const d = textOnly();
    s.useDriver(d);
    s.detach();
    expect(d.detach).toHaveBeenCalledTimes(1);
    const events = new Proxy({}, { get: () => ({ subscribe: () => {} }) });
    s.attach({ events } as any);
    expect(d.detach).toHaveBeenCalledTimes(2);
    expect(s.driver).toBeInstanceOf(MeshtasticDriver);
  });

  it("records what any driver reports, the same way", () => {
    const out: any[] = [];
    const s = new MeshState((m) => out.push(m), () => undefined, () => 1000);
    s.useDriver(textOnly());
    s.setMyNode(7);
    s.recordMessage({ from: 9, to: 0xffffffff, channel: 0, text: "hello" });
    s.recordTelemetry(9, { battery: 55, voltage: 3.912 });
    s.setChannel(0, { role: "primary" });
    s.setPreset("Public");
    expect(s.myNode).toBe(7);
    expect(out).toContainEqual({ type: "text", time: 1000, from: 9, to: 0xffffffff, channel: 0, text: "hello", mid: -1, id: undefined });
    expect(s.nodes.get(9)).toMatchObject({ battery: 55, voltage: 3.91 });
    expect(s.channels()).toEqual([{ index: 0, role: "primary", named: false, name: "Public" }]);
  });
});
