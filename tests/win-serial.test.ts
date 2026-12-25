// USB radios on Windows through Windows' own serial reader (a helper process): the port object Watch and the radio
// libraries see, tested with a stand-in helper on every platform, plus the real helper on Windows.
import { afterEach, describe, expect, it, vi } from "vitest";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { Readable, Writable } from "node:stream";
import { WinSerialPort, makeSerialPort, type SpawnHelper } from "../src/win-serial.js";
import { openSerial, serialErrorText } from "../src/connections.js";

const HELPER = fileURLToPath(new URL("./helpers/fake-serial-helper.mjs", import.meta.url));
const fake: SpawnHelper = (path) => spawn(process.execPath, [HELPER], { env: { ...process.env, WATCH_SERIAL_PORT: path } });
const opened = (p: WinSerialPort) => new Promise<Error | null>((r) => p.open(r));
const closed = (p: WinSerialPort) => new Promise<void>((r) => p.close(() => r()));
const until = async (ok: () => boolean, ms = 4000) => { const end = Date.now() + ms; while (!ok()) { if (Date.now() > end) throw new Error("timed out"); await new Promise((r) => setTimeout(r, 10)); } };

let ports: WinSerialPort[] = [];
afterEach(async () => { await Promise.all(ports.map(closed)); ports = []; });
const port = (path: string) => { const p = new WinSerialPort({ path, baudRate: 115200 }, fake); p.on("error", () => {}); ports.push(p); return p; };

describe("Windows' serial reader", () => {
  it("opens the port, passes bytes both ways, and closes cleanly", async () => {
    const p = port("COM9");
    expect(p.isOpen).toBe(false);
    expect(await opened(p)).toBeNull();
    expect(p.isOpen).toBe(true);
    const got: Buffer[] = [];
    p.on("data", (b: Buffer) => got.push(b));
    p.write(Uint8Array.of(0x3c, 2, 0, 1, 0xff));                     // binary, as a radio frame
    await until(() => Buffer.concat(got).length === 5);
    expect([...Buffer.concat(got)]).toEqual([0x3c, 2, 0, 1, 0xff]);
    let closeEvents = 0, errors = 0;
    p.on("close", () => closeEvents++); p.on("error", () => errors++);
    await closed(p);
    expect(p.isOpen).toBe(false);
    expect(closeEvents).toBe(1);
    expect(errors).toBe(0);                                           // closing on purpose is not an error
  });

  it("a port it can't open is an error Watch can explain", async () => {
    const err = await opened(port("missing"));
    expect(err?.message).toBe("The port 'missing' does not exist.");
    expect(serialErrorText(err!.message)).toBe("That USB port isn't there any more (was the radio unplugged?)");
    expect(serialErrorText("Access to the port 'COM9' is denied.")).toMatch(/This USB port is busy/); // Windows' wording
  });

  it("a radio that goes away (unplugged) is an error, then a close", async () => {
    for (const path of ["lose", "crash"]) {
      const p = port(path);
      const events: string[] = [];
      p.on("error", (e: Error) => events.push(`error: ${e.message}`)); p.on("close", () => events.push("close"));
      expect(await opened(p)).toBeNull();
      if (path === "lose") p.write(Uint8Array.of(1));
      await until(() => events.includes("close"));
      expect(events).toEqual([path === "lose" ? "error: The device does not recognize the command." : "error: Windows' serial reader stopped (exit 3)", "close"]);
      expect(p.isOpen).toBe(false);
    }
  });

  it("a helper that can't start is an error, not a crash", async () => {
    const p = new WinSerialPort({ path: "COM9", baudRate: 115200 }, () => spawn("no-such-program-here-xyz"));
    expect((await opened(p))?.message).toMatch(/^Couldn't start Windows' serial reader/);
  });

  it("works as a Node stream, the way the Meshtastic transport reads and writes it", async () => {
    const p = port("COM9");
    await opened(p);
    const reader = (Readable.toWeb(p) as ReadableStream<Uint8Array>).getReader();
    const writer = (Writable.toWeb(p) as WritableStream<Uint8Array>).getWriter();
    await writer.write(Uint8Array.of(0x94, 0xc3, 0, 1, 7));
    const { value } = await reader.read();
    expect([...value!]).toEqual([0x94, 0xc3, 0, 1, 7]);
    reader.releaseLock(); writer.releaseLock();
  });

  it("hands a Meshtastic radio's port to its transport", async () => {
    const t = await openSerial("COM9", (o) => port(o.path) as any);
    expect(t.toDevice).toBeDefined();
    await t.disconnect();
    await until(() => !ports[0].isOpen);
  });

  it("is used on Windows unless USB_READER=serialport, and serialport everywhere else", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    try {
      const o = { path: "COM9", baudRate: 115200, autoOpen: false as const };
      const { SerialPort } = await import("serialport");
      const onWindows = await makeSerialPort(o, "win32", {});
      // (PowerShell is only there on a real Windows machine; elsewhere it falls back, with a warning)
      if (process.platform === "win32") {
        expect(onWindows).toBeInstanceOf(WinSerialPort);
        expect(log).toHaveBeenCalledWith("[usb] COM9 through Windows' serial reader");
      }
      expect(await makeSerialPort(o, "win32", { USB_READER: "serialport" })).toBeInstanceOf(SerialPort);
      expect(await makeSerialPort(o, "linux", {})).toBeInstanceOf(SerialPort);
    } finally { log.mockRestore(); }
  });

  it.runIf(process.platform === "win32")("the real helper runs and reports a port that isn't there", async () => {
    const p = new WinSerialPort({ path: "COM250", baudRate: 115200 });
    expect((await opened(p))?.message).toBe("The port 'COM250' does not exist.");
  }, 15_000);
});
