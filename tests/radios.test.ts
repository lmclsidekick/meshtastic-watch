// Switching radios: per-radio history, recent list, connection parsing, legacy migration.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { existsSync, mkdtempSync, mkdirSync, renameSync, rmSync, writeFileSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { RadioManager, migrateLegacyDb, hexId } from "../src/radios.js";
import { AppConfig, replaceFile } from "../src/app-config.js";
import { MeshDb } from "../src/db.js";
import { connKey, connLabel, parseTcpTarget, validConnection, openSerial, serialErrorText, isLikelyRadioPort, quietOnAbort, isAbort, listSerialPorts } from "../src/connections.js";
import { SerialPortMock } from "serialport";
import { FakeNode } from "./helpers/fake-node.js";

const until = async (cond: () => boolean, ms = 4000) => {
  const end = Date.now() + ms;
  while (!cond()) { if (Date.now() > end) throw new Error("timed out"); await new Promise((r) => setTimeout(r, 20)); }
};
let dir: string;
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), "radios-")); });
afterEach(() => rmSync(dir, { recursive: true, force: true }));

describe("connections", () => {
  it("lists USB radios on Linux even without udevadm (as in a container)", async () => {
    const noUdev = async () => { throw new Error("spawn udevadm ENOENT"); };
    expect(await listSerialPorts({ list: noUdev, platform: "linux", devices: () => ["/dev/ttyACM0", "/dev/ttyUSB1"] }))
      .toEqual([{ path: "/dev/ttyACM0", likely: true }, { path: "/dev/ttyUSB1", likely: true }]);
    expect(await listSerialPorts({ list: noUdev, platform: "linux", devices: () => [] })).toEqual([]);
    // udevadm's list wins for ports it knows (with details); ports it missed are added
    expect(await listSerialPorts({ list: async () => [{ path: "/dev/ttyACM0", manufacturer: "RAK", vendorId: "239a" }, { path: "/dev/ttyS0" }],
      platform: "linux", devices: () => ["/dev/ttyACM0", "/dev/ttyUSB0"] })).toEqual([
      { path: "/dev/ttyACM0", manufacturer: "RAK", vendorId: "239a", likely: true },
      { path: "/dev/ttyUSB0", likely: true },
      { path: "/dev/ttyS0", likely: false },
    ]);
    // elsewhere a failed listing is still an error, and /dev isn't read
    await expect(listSerialPorts({ list: noUdev, platform: "win32", devices: () => { throw new Error("read /dev"); } })).rejects.toThrow(/udevadm/);
  });

  it("parses WiFi targets with optional port", () => {
    expect(parseTcpTarget("192.168.1.50")).toEqual({ host: "192.168.1.50", port: 4403 });
    expect(parseTcpTarget("node.local:1234")).toEqual({ host: "node.local", port: 1234 });
    expect(parseTcpTarget("[fe80::1]:99")).toEqual({ host: "fe80::1", port: 99 });
  });
  it("validates connections from untrusted input", () => {
    expect(validConnection({ mode: "ble", target: " Meshtastic_dd24 " })).toEqual({ mode: "ble", target: "Meshtastic_dd24" });
    expect(validConnection({ mode: "ble" })).toEqual({ mode: "ble", target: "" }); // first radio found
    expect(() => validConnection({ mode: "usb", target: "x" })).toThrow(/one of/);
    expect(() => validConnection({ mode: "tcp", target: "" })).toThrow(/WiFi address/);
    expect(() => validConnection({ mode: "tcp", target: "bad host;rm" })).toThrow(/doesn't look right/);
    expect(() => validConnection({ mode: "tcp", target: "host:70000" })).toThrow(/Port/);
    expect(() => validConnection({ mode: "serial", target: "" })).toThrow(/USB port/);
    expect(() => validConnection({ mode: "ble", target: "x\ny" })).toThrow(); // control characters inside
  });
  it("labels and keys", () => {
    expect(connLabel({ mode: "ble", target: "" })).toBe("Bluetooth (first radio found)");
    expect(connLabel({ mode: "serial", target: "/dev/ttyACM0" })).toBe("USB /dev/ttyACM0");
    expect(connKey({ mode: "tcp", target: "10.0.0.2" })).toBe("tcp:10.0.0.2");
  });
});

describe("USB serial", () => {
  // serialport's built-in fake driver: ports exist only once created here
  const mockPort = (o: any) => new SerialPortMock(o);
  beforeEach(() => { SerialPortMock.binding.reset(); SerialPortMock.binding.createPort("/dev/tty.usbmodem2101", { echo: false }); });

  it("a port that can't be opened is a clear error, not a crash", async () => {
    // TransportNodeSerial.create crashed the server here (close() on a port that never opened)
    await expect(openSerial("/dev/tty.nothing-here", mockPort)).rejects.toThrow("That USB port isn't there any more (was the radio unplugged?)");
  });

  it("a busy port says so", async () => {
    const first = await openSerial("/dev/tty.usbmodem2101", mockPort);
    await expect(openSerial("/dev/tty.usbmodem2101", mockPort)).rejects.toThrow(/This USB port is busy/);
    await first.disconnect();
  });

  it("opens a port and hands it to the Meshtastic transport", async () => {
    const t = await openSerial("/dev/tty.usbmodem2101", mockPort);
    expect(t.toDevice).toBeDefined();
    expect(t.fromDevice).toBeDefined();
    await t.disconnect();
  });

  it("a deliberate close (AbortError) ends the radio's stream quietly; a real failure still errors it", async () => {
    const streamOf = (fail: Error) => quietOnAbort({ toDevice: new WritableStream(), disconnect: async () => {},
      // (the failure comes a moment later, as from a real port: an error at once would discard what is still queued)
      fromDevice: new ReadableStream({ start(c) { c.enqueue({ type: "status" }); setTimeout(() => c.error(fail), 20); } }) } as any).fromDevice;
    const drain = async (s: ReadableStream) => { const r = s.getReader(), got = []; for (;;) { const x = await r.read(); if (x.done) return got; got.push(x.value); } };
    const abort = Object.assign(new Error("This operation was aborted"), { name: "AbortError" });
    expect(isAbort(abort)).toBe(true);
    await expect(drain(streamOf(abort))).resolves.toEqual([{ type: "status" }]);          // what came before still arrives
    await expect(drain(streamOf(new Error("cable unplugged")))).rejects.toThrow("cable unplugged");
  });

  it("still reports a real port error (only the deliberate abort is silenced)", async () => {
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      let port: any;
      const t = await openSerial("/dev/tty.usbmodem2101", (o) => (port = new SerialPortMock(o)));
      port.emit("error", Object.assign(new Error("x"), { name: "AbortError" }));
      port.emit("error", new Error("device reports readiness to read but returned no data"));
      expect(errors.mock.calls.map((c) => String(c[1] ?? c[0]))).toEqual(["Error: device reports readiness to read but returned no data"]);
      await t.disconnect();
    } finally { errors.mockRestore(); }
  });

  it("explains common open errors", () => {
    expect(serialErrorText("Error Resource temporarily unavailable Cannot lock port")).toMatch(/busy/);
    expect(serialErrorText("Error: No such file or directory, cannot open /dev/x")).toMatch(/isn't there/);
    expect(serialErrorText("Error: Permission denied, cannot open /dev/x")).toMatch(/No permission/);
    expect(serialErrorText("something else")).toBe("something else");
  });

  it("tells radio ports from the computer's own ports", () => {
    const likely = (path: string, vendorId?: string) => isLikelyRadioPort({ path, vendorId });
    expect(likely("/dev/tty.usbmodem2101")).toBe(true);
    expect(likely("/dev/tty.usbserial-0001")).toBe(true);
    expect(likely("/dev/ttyACM0")).toBe(true);
    expect(likely("COM3")).toBe(true);
    expect(likely("/dev/tty.SomethingElse", "239a")).toBe(true);   // has a USB vendor id
    expect(likely("/dev/tty.debug-console")).toBe(false);
    expect(likely("/dev/tty.Bluetooth-Incoming-Port")).toBe(false);
    expect(likely("/dev/tty.BriansBeatsStudio")).toBe(false);      // Bluetooth headphones
  });
});

describe("AppConfig (recent radios)", () => {
  it("remembers radios most-recent first, with their node number, across restarts", () => {
    let t = 1;
    const c = new AppConfig(join(dir, "app.json"), () => t++);
    c.remember({ mode: "ble", target: "A" });
    c.remember({ mode: "tcp", target: "10.0.0.2" }, { nodeNum: 0xfedcba98, name: "Ridge" });
    c.remember({ mode: "ble", target: "A" }, { nodeNum: 5 });
    const again = new AppConfig(join(dir, "app.json"));
    expect(again.recent().map((r) => r.target)).toEqual(["A", "10.0.0.2"]);
    expect(again.last()).toEqual({ mode: "ble", target: "A" });
    expect(again.nodeFor({ mode: "tcp", target: "10.0.0.2" })).toBe(0xfedcba98);
    expect(again.find({ mode: "tcp", target: "10.0.0.2" })?.name).toBe("Ridge");
    again.forget({ mode: "ble", target: "A" });
    expect(new AppConfig(join(dir, "app.json")).recent()).toHaveLength(1);
  });
  it("keeps at most 10 and survives a damaged file", () => {
    const c = new AppConfig(join(dir, "app.json"));
    for (let i = 0; i < 12; i++) c.remember({ mode: "tcp", target: `10.0.0.${i}` });
    expect(c.recent()).toHaveLength(10);
    writeFileSync(join(dir, "app.json"), "{not json");
    expect(new AppConfig(join(dir, "app.json")).recent()).toEqual([]);
    writeFileSync(join(dir, "app.json"), JSON.stringify({ recent: [{ mode: "bogus", target: "x" }, { mode: "ble", target: "ok", lastUsed: 3 }] }));
    expect(new AppConfig(join(dir, "app.json")).recent().map((r) => r.target)).toEqual(["ok"]);
  });
  it("saves even while another program (OneDrive, antivirus) holds the file, and never breaks connecting", () => {
    const busy = () => Object.assign(new Error("EPERM: operation not permitted, rename"), { code: "EPERM" });
    const path = join(dir, "app.json"), tmp = path + ".tmp";
    // busy twice, then free: replaced by the rename
    let calls = 0;
    writeFileSync(tmp, "new"); writeFileSync(path, "old");
    replaceFile(tmp, path, "new", 5, (a, b) => { if (++calls <= 2) throw busy(); renameSync(a, b); });
    expect([calls, readFileSync(path, "utf8"), existsSync(tmp)]).toEqual([3, "new", false]);
    // busy every time: written in place instead
    writeFileSync(tmp, "newer");
    replaceFile(tmp, path, "newer", 3, () => { throw busy(); });
    expect([readFileSync(path, "utf8"), existsSync(tmp)]).toEqual(["newer", false]);
    // any other error is not retried
    calls = 0;
    expect(() => replaceFile(tmp, path, "x", 5, () => { calls++; throw Object.assign(new Error("nope"), { code: "ENOENT" }); })).toThrow("nope");
    expect(calls).toBe(1);
    // the app's list: a save that fails is logged, not thrown
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      writeFileSync(join(dir, "blocked"), "a file where its folder should be");
      const c = new AppConfig(join(dir, "blocked", "app.json"));
      expect(() => c.remember({ mode: "ble", target: "A" })).not.toThrow();
      expect(c.recent().map((r) => r.target)).toEqual(["A"]);                // still remembered for this run
      expect(warn).toHaveBeenCalledWith(expect.stringMatching(/^\[config\] couldn't save the recent radios list/));
    } finally { warn.mockRestore(); }
  });
});

describe("legacy data/mesh.db migration", () => {
  it("moves the old single database to its radio's file once", () => {
    const legacy = new MeshDb(join(dir, "mesh.db"));
    legacy.myNode = 0x8fcbdd24; legacy.saveNodes([{ num: 7, name: "kept", lastHeard: 1 }]); legacy.close();
    const moved = migrateLegacyDb(dir);
    expect(moved).toBe(join(dir, "radios", "8fcbdd24.db"));
    expect(existsSync(join(dir, "mesh.db"))).toBe(false);
    const db = new MeshDb(moved!); expect(db.loadNodes()[0].name).toBe("kept"); db.close();
    expect(migrateLegacyDb(dir)).toBeUndefined(); // nothing left to move
  });
  it("leaves a database alone when its radio is unknown", () => {
    new MeshDb(join(dir, "mesh.db")).close();
    expect(migrateLegacyDb(dir)).toBeUndefined();
    expect(existsSync(join(dir, "mesh.db"))).toBe(true);
  });
});

describe("RadioManager with two fake radios", () => {
  const A = 0xaaaa0001, B = 0xbbbb0002, X = 0x12345678;
  let nodeA: FakeNode, nodeB: FakeNode, portA: number, portB: number, out: any[], mgr: RadioManager;
  beforeEach(async () => {
    nodeA = new FakeNode({ nodeNum: A }); nodeB = new FakeNode({ nodeNum: B });
    portA = await nodeA.listen(); portB = await nodeB.listen();
    out = [];
    mgr = new RadioManager({ dataDir: dir, emit: (m) => out.push(m), linkOptions: { baseDelayMs: 50, heartbeatMs: 60_000 } },
      new AppConfig(join(dir, "app.json")));
  });
  afterEach(async () => { await mgr.disconnect(false); await nodeA.close(); await nodeB.close(); });
  const connA = () => ({ mode: "tcp" as const, target: `127.0.0.1:${portA}` });
  const connB = () => ({ mode: "tcp" as const, target: `127.0.0.1:${portB}` });
  const snapshots = () => out.filter((m) => m.type === "snapshot");

  it("keeps a separate history per radio and restores it when switching back", async () => {
    expect(mgr.info()).toMatchObject({ key: null, label: "No radio selected" });
    expect(mgr.status.state).toBe("none");

    await mgr.connect(connA());
    await until(() => mgr.status.state === "connected" && mgr.state.myNode === A);
    await until(() => existsSync(join(dir, "radios", `${hexId(A)}.db`)));
    expect(mgr.info()).toMatchObject({ key: connKey(connA()), nodeNum: A, history: join(dir, "radios", "aaaa0001.db") });
    nodeA.sendText(X, 0xffffffff, "heard on radio A");
    await until(() => (mgr.db?.recentMessages().length ?? 0) === 1);

    await mgr.connect(connB());
    expect(snapshots().at(-1).radio.key).toBe(connKey(connB())); // pages learn about the switch (and reload)
    await until(() => mgr.status.state === "connected" && mgr.state.myNode === B);
    await until(() => mgr.info().history === join(dir, "radios", "bbbb0002.db"));
    expect(mgr.db!.recentMessages()).toEqual([]);                  // B doesn't see A's history

    await mgr.connect(connA());
    // A's history is open immediately, before the radio has even reconnected
    expect(mgr.info().history).toBe(join(dir, "radios", "aaaa0001.db"));
    expect(mgr.state.myNode).toBe(A);
    expect((mgr.state.snapshot() as any).messages.map((m: any) => m.text)).toEqual(["heard on radio A"]);
    expect(nodeA.sessions).toBe(1);                                // (snapshot came from disk)
    await until(() => mgr.status.state === "connected");
    expect(nodeA.sessions).toBe(2);

    const recent = mgr.config.recent();
    expect(recent.map((r) => [r.target, r.nodeNum])).toEqual([[connA().target, A], [connB().target, B]]);
  });

  // Regression: a disconnect still running when the next connect arrived closed the same history db twice
  // ("database is not open") and left the radio half switched.
  it("overlapping disconnect/connect requests run one at a time", async () => {
    await mgr.connect(connA());
    await until(() => mgr.status.state === "connected" && mgr.state.myNode === A);
    await until(() => existsSync(join(dir, "radios", `${hexId(A)}.db`)));

    await Promise.all([mgr.disconnect(), mgr.connect(connB()), mgr.disconnect(), mgr.connect(connA())]);
    expect(mgr.info().key).toBe(connKey(connA()));
    await until(() => mgr.status.state === "connected" && mgr.state.myNode === A);
    expect(out.filter((m) => m.type === "error")).toEqual([]);
  });

  it("alerts when the radio has been unreachable for a while, and when it's back", async () => {
    let t = Date.now();
    const got: any[] = [];
    const m = new RadioManager({ dataDir: dir, emit: (x) => got.push(x), now: () => t,
      linkOptions: { baseDelayMs: 50, maxDelayMs: 100, heartbeatMs: 60_000 } }, new AppConfig(join(dir, "app3.json")));
    const radio = () => got.filter((x) => x.type === "alert" && x.alert.kind === "radio").map((x) => x.alert.text);
    try {
      await m.connect(connA());
      await until(() => m.status.state === "connected");
      await nodeA.close();                                         // the radio goes away and stays away
      await until(() => m.status.state === "reconnecting");
      m.alerts.check();
      expect(radio()).toEqual([]);                                 // not yet
      t += 3 * 60_000;
      m.alerts.check();
      expect(radio()).toEqual([`WiFi 127.0.0.1:${portA} has been disconnected for 3 min: ${m.status.error}`]);
      nodeA = new FakeNode({ nodeNum: A });                         // back, on the same address
      await new Promise<void>((r) => (nodeA as any).server.listen(portA, "127.0.0.1", () => r()));
      await until(() => m.status.state === "connected", 8000);
      expect(radio()[1]).toBe(`WiFi 127.0.0.1:${portA} is connected again after 3 min`);
    } finally { await m.disconnect(false); }
  });

  it("disconnect releases the radio and returns to 'no radio'", async () => {
    await mgr.connect(connA());
    await until(() => mgr.status.state === "connected");
    await mgr.disconnect();
    expect(mgr.status.state).toBe("none");
    expect(mgr.info().key).toBeNull();
    expect(snapshots().at(-1).radio.key).toBeNull();
    await new Promise((r) => setTimeout(r, 200));
    expect(nodeA.sessions).toBe(1);                                // no reconnect after disconnect
  });

  it("removes a radio from the list, and its history only when asked and nothing else uses it", async () => {
    const fileA = join(dir, "radios", `${hexId(A)}.db`);
    await mgr.connect(connA());
    await until(() => mgr.status.state === "connected" && mgr.state.myNode === A);
    await until(() => existsSync(fileA));
    await mgr.connect(connB());
    await until(() => mgr.status.state === "connected" && mgr.state.myNode === B);
    const a = () => mgr.recentRadios().find((r) => r.target === connA().target);
    expect(a()).toMatchObject({ nodeNum: A, historyShared: false });
    expect(a()!.historyBytes).toBeGreaterThan(0);
    expect(mgr.recentRadios().find((r) => r.target === connB().target)).toMatchObject({ historyShared: true }); // in use

    await expect(mgr.forget(connB(), true)).rejects.toThrow(/in use/);
    await expect(mgr.forget({ mode: "tcp", target: "10.9.9.9:4403" })).rejects.toThrow(/isn't in your list/);

    // The same radio known by another connection: its history stays
    const other = { mode: "ble" as const, target: "radio-a-bt" };
    mgr.config.remember(other, { nodeNum: A, name: "A over Bluetooth" });
    expect(a()).toMatchObject({ historyShared: true });
    expect(await mgr.forget(other, true)).toEqual({ deleted: null });
    expect(existsSync(fileA)).toBe(true);
    expect(mgr.config.find(other)).toBeUndefined();

    // Kept unless asked
    mgr.config.remember(other, { nodeNum: A });
    expect(await mgr.forget(other)).toEqual({ deleted: null });
    expect(existsSync(fileA)).toBe(true);

    expect(await mgr.forget(connA(), true)).toEqual({ deleted: fileA });
    expect(existsSync(fileA)).toBe(false);
    expect(mgr.recentRadios().map((r) => r.target)).toEqual([connB().target]);
    expect(mgr.status.state).toBe("connected");                     // the radio in use carries on
  });

  it("ignores events from the previous radio after switching", async () => {
    await mgr.connect(connA());
    await until(() => mgr.status.state === "connected");
    const oldState = mgr.state;
    await mgr.connect(connB());
    expect(mgr.state).not.toBe(oldState);
    nodeA.sendText(X, 0xffffffff, "late packet from A"); // A's connection is closed; nothing reaches B's history
    await until(() => mgr.status.state === "connected");
    await new Promise((r) => setTimeout(r, 150));
    expect(mgr.db?.recentMessages() ?? []).toEqual([]);
  });

  it("reports a damaged history file clearly and keeps running (no half switch)", async () => {
    mkdirSync(join(dir, "radios"), { recursive: true });
    writeFileSync(join(dir, "radios", `${hexId(A)}.db`), "this is not a database, it is a damaged file".repeat(50));
    await mgr.connect(connA());
    await until(() => mgr.status.state === "connected" && mgr.state.myNode === A);
    await until(() => out.some((m) => m.type === "error"));
    expect(out.find((m) => m.type === "error").text).toMatch(/^Could not open the history for radio aaaa0001/);
    expect(mgr.info().history).toBeNull();          // still no history, rather than a broken one
    expect(mgr.status.state).toBe("connected");     // the radio itself keeps working
    nodeA.sendText(X, 0xffffffff, "still live");
    await until(() => out.some((m) => m.type === "text" && m.text === "still live"));
  });

  it("uses one fixed database for every radio when DB_PATH is set", async () => {
    const fixed = join(dir, "one.db");
    const m2 = new RadioManager({ dataDir: dir, emit: () => {}, fixedDbPath: fixed, linkOptions: { baseDelayMs: 50 } }, new AppConfig(join(dir, "app2.json")));
    await m2.connect(connA());
    await until(() => m2.status.state === "connected" && m2.state.myNode === A);
    expect(m2.info().history).toBe(fixed);
    expect(existsSync(join(dir, "radios"))).toBe(false);
    await m2.disconnect(false);
    expect(JSON.parse(readFileSync(join(dir, "app2.json"), "utf8")).recent[0].nodeNum).toBe(A);
  });
});
