import { afterEach, describe, expect, it, vi } from "vitest";
import { TransportNode } from "@meshtastic/transport-node";
import { SerialPortMock } from "serialport";
import { RadioLink, backoffMs, setupId, type LinkStatus } from "../src/device.js";
import { varint } from "../src/drivers/meshtastic-proto.js";
import { openSerial } from "../src/connections.js";
import { FakeNode } from "./helpers/fake-node.js";

describe("backoffMs", () => {
  it("doubles from 2s and caps at 60s", () => {
    expect([1, 2, 3, 4, 5, 6, 7, 20].map((a) => backoffMs(a))).toEqual([2000, 4000, 8000, 16000, 32000, 60000, 60000, 60000]);
  });
  it("treats attempt 0 like attempt 1", () => {
    expect(backoffMs(0)).toBe(2000);
  });
  it("honours custom base and max", () => {
    expect([1, 2, 3, 4].map((a) => backoffMs(a, 100, 300))).toEqual([100, 200, 300, 300]);
  });
});

// ---- RadioLink against a fake node over real TCP ----

const FAST = { baseDelayMs: 50, maxDelayMs: 200, connectTimeoutMs: 2000, configTimeoutMs: 1500, heartbeatMs: 60_000 };
let link: RadioLink | undefined;
let node: FakeNode | undefined;
afterEach(async () => { await link?.stop(); await node?.close(); link = node = undefined; });

/** Resolve with the first status matching `pred` (including the current one). */
function waitFor(l: RadioLink, pred: (s: LinkStatus) => boolean, ms = 5000): Promise<LinkStatus> {
  if (pred(l.status)) return Promise.resolve(l.status);
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => { l.off("status", on); reject(new Error(`timed out; last status ${JSON.stringify(l.status)}`)); }, ms);
    const on = (s: LinkStatus) => { if (pred(s)) { clearTimeout(t); l.off("status", on); resolve(s); } };
    l.on("status", on);
  });
}

async function startNode(opts = {}) {
  node = new FakeNode(opts);
  const port = await node.listen();
  link = new RadioLink(() => TransportNode.create("127.0.0.1", port), `tcp test:${port}`, FAST);
  return { node, link, port };
}

describe("setupId", () => {
  it("never picks an id the library would read as the start of a new frame", () => {
    expect(varint(24980).slice(0, 2)).toEqual([0x94, 0xc3]);  // the bytes that made setup stall
    const ids = [24980, 24980, 7];
    expect(setupId(() => ids.shift()!)).toBe(7);
    for (let i = 0; i < 2000; i++) {
      const b = varint(setupId());
      expect(b.some((x, j) => x === 0x94 && b[j + 1] === 0xc3)).toBe(false);
    }
  });
});

describe("RadioLink", () => {
  // Regression: on a real USB radio MeshDevice.disconnect() hangs in toDevice.close() and never reaches
  // transport.disconnect(), so the serial port stayed open and switching back to the radio was refused.
  // Regression: disconnecting a USB radio on purpose printed "Serial port connection error: AbortError" and an
  // "[unhandled] AbortError": closing the port aborts its streams, and those aborts were reported as failures.
  it("stops a USB radio on purpose without logging errors or leaving an unhandled rejection", async () => {
    SerialPortMock.binding.reset();
    SerialPortMock.binding.createPort("/dev/tty.usbmodem9", { echo: false });
    const unhandled: unknown[] = [];
    const onUnhandled = (e: unknown) => unhandled.push(e);
    process.on("unhandledRejection", onUnhandled);
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      link = new RadioLink(() => openSerial("/dev/tty.usbmodem9", (o) => new SerialPortMock(o)), "USB test", FAST);
      link.start();
      await waitFor(link, (s) => s.state === "configuring");   // the mock never answers, which is fine: we only stop it
      await link.stop();
      await new Promise((r) => setTimeout(r, 200));               // let any late rejection surface
      // (the library may also log "Error sending packet" for the setup request this test leaves unanswered; not checked)
      const logged = errors.mock.calls.map((c) => c.map(String).join(" "));
      expect(logged.filter((l) => /Serial port connection error/.test(l))).toEqual([]);
      expect(unhandled).toEqual([]);
    } finally {
      errors.mockRestore();
      process.off("unhandledRejection", onUnhandled);
      link = undefined;
    }
  });

  it("closes the transport itself when MeshDevice.disconnect() hangs", async () => {
    node = new FakeNode();
    const port = await node.listen();
    let transportDisconnects = 0;
    link = new RadioLink(async () => {
      const real = await TransportNode.create("127.0.0.1", port);
      const toDevice = new Proxy(real.toDevice, {
        get(t, p) {
          if (p === "close") return () => new Promise<void>(() => {}); // never settles
          const v = Reflect.get(t, p, t);
          return typeof v === "function" ? v.bind(t) : v;
        },
      });
      return { toDevice, fromDevice: real.fromDevice, disconnect: () => { transportDisconnects++; return real.disconnect(); } } as any;
    }, `tcp test:${port}`, FAST);
    link.start();
    await waitFor(link, (s) => s.state === "connected");

    const t0 = Date.now();
    await link.stop();
    expect(transportDisconnects).toBeGreaterThan(0);
    expect(Date.now() - t0).toBeLessThan(2000); // doesn't wait out the hung MeshDevice.disconnect() timeout
  });

  it("connects and reports connected once the node finishes setup", async () => {
    const { link, node } = await startNode();
    const states: string[] = [];
    link.on("status", (s) => states.push(s.state));
    link.start();
    await waitFor(link, (s) => s.state === "connected");
    expect(states).toEqual(["connecting", "configuring", "connected"]);
    expect(link.ready).toBe(true);
    expect(node.configRequests).toBe(1);
  });

  it("emits the device before setup so its events can be subscribed in time", async () => {
    const { link, node } = await startNode();
    let myNode: number | undefined;
    link.on("device", (d) => d.events.onMyNodeInfo.subscribe((i: any) => { myNode = i.myNodeNum; }));
    link.start();
    await waitFor(link, (s) => s.state === "connected");
    expect(myNode).toBe(node.nodeNum);
  });

  // Regression: configure() only settles after a 60s queue timeout. Awaiting it hid disconnects.
  it("detects a drop after a good session and reconnects quickly", async () => {
    const { link, node } = await startNode();
    const lost: string[] = [];
    link.on("lost", (r) => lost.push(r));
    link.start();
    await waitFor(link, (s) => s.state === "connected");

    node.dropAll();
    const down = await waitFor(link, (s) => s.state === "reconnecting");
    expect(down.attempt).toBe(1);                       // a good session resets the backoff
    expect(down.error).toMatch(/lost/i);
    expect(down.retryAt! - Date.now()).toBeLessThanOrEqual(FAST.baseDelayMs);

    await waitFor(link, (s) => s.state === "connected");
    expect(node.sessions).toBe(2);
    expect(lost.length).toBe(1);
  });

  it("backs off with growing waits while the radio is unreachable", async () => {
    const { link, node, port } = await startNode();
    await node.close();                                 // nothing listening on the port any more
    link.start();
    const attempts: number[] = [];
    const delays: number[] = [];
    link.on("status", (s) => { if (s.state === "reconnecting") { attempts.push(s.attempt); delays.push(s.retryAt! - Date.now()); } });
    await waitFor(link, (s) => s.state === "reconnecting" && s.attempt >= 3);
    expect(attempts.slice(0, 3)).toEqual([1, 2, 3]);
    expect(link.status.error).toMatch(/ECONNREFUSED/);
    expect(delays[1]).toBeGreaterThan(delays[0]);       // 50ms, 100ms, 200ms...
    expect(port).toBeGreaterThan(0);
  });

  it("gives up on a radio that never finishes setup and retries", async () => {
    const { link, node } = await startNode({ neverConfigure: true });
    link.start();
    const s = await waitFor(link, (s) => s.state === "reconnecting", FAST.configTimeoutMs + 3000);
    expect(s.error).toMatch(/did not finish setup/);
    expect(node.configRequests).toBe(1);
  });

  it("stop() ends the loop and releases the connection", async () => {
    const { link, node } = await startNode();
    link.start();
    await waitFor(link, (s) => s.state === "connected");
    await link.stop();
    expect(link.status.state).toBe("stopped");
    expect(link.device).toBeUndefined();
    await new Promise((r) => setTimeout(r, 300));
    expect(node.sessions).toBe(1);                      // no reconnect after stop
  });
});
