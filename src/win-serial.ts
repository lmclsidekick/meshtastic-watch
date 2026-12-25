// USB radios on Windows, read through Windows' own serial reader (.NET System.IO.Ports) in a small PowerShell helper.
// On Windows, opening an ESP32-S3 board's own USB port (driver usbser.sys) with the serialport library sets its control
// lines in a way that restarts the board, and it can come back silent until it is reset again; its reads can also
// stall, with the radio's data only arriving when the app next writes or closes the port. Either way connecting times
// out or crawls, and every reconnect does it again. This helper opens the port with DTR on and RTS off, which leaves
// the board running, and .NET's reader gets every byte. Linux, Docker and Mac keep using serialport;
// USB_READER=serialport uses it on Windows too.
import { Duplex } from "node:stream";
import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";

/**
 * The helper: opens the port (name and speed from the environment), says OPEN (or ERR <why>) on stderr, then copies
 * raw bytes port -> stdout and stdin -> port until stdin closes (exit 0) or the port fails (LOST <why>, exit 1).
 */
export const HELPER_SCRIPT = String.raw`
$err = [Console]::Error
function Why($e) { $x = $e.Exception; while ($x.InnerException) { $x = $x.InnerException }; ($x.Message -replace '\s+', ' ').Trim() }
try {
  $p = New-Object System.IO.Ports.SerialPort $env:WATCH_SERIAL_PORT, ([int]$env:WATCH_SERIAL_BAUD)
  $p.DtrEnable = $true; $p.RtsEnable = $false
  $p.Open()
} catch { $err.WriteLine('ERR ' + (Why $_)); $err.Flush(); exit 2 }
$err.WriteLine('OPEN'); $err.Flush()
$in = [Console]::OpenStandardInput(); $out = [Console]::OpenStandardOutput(); $ps = $p.BaseStream
$pb = New-Object byte[] 4096; $ib = New-Object byte[] 4096
try {
  $pt = $ps.ReadAsync($pb, 0, $pb.Length); $it = $in.ReadAsync($ib, 0, $ib.Length)
  while ($true) {
    $i = [System.Threading.Tasks.Task]::WaitAny([System.Threading.Tasks.Task[]]@($pt, $it))
    if ($i -eq 0) {
      $n = $pt.Result; if ($n -le 0) { throw 'the port closed' }
      $out.Write($pb, 0, $n); $out.Flush(); $pt = $ps.ReadAsync($pb, 0, $pb.Length)
    } else {
      $n = $it.Result; if ($n -le 0) { break }
      $ps.Write($ib, 0, $n); $it = $in.ReadAsync($ib, 0, $ib.Length)
    }
  }
} catch { $err.WriteLine('LOST ' + (Why $_)); $err.Flush(); try { $p.Close() } catch {}; exit 1 }
try { $p.Close() } catch {}
exit 0
`;

const POWERSHELL = join(process.env.SystemRoot ?? "C:\\Windows", "System32", "WindowsPowerShell", "v1.0", "powershell.exe");

/** Start the helper for a port. Tests pass a stand-in that speaks the same protocol. */
export type SpawnHelper = (path: string, baudRate: number) => ChildProcessWithoutNullStreams;
export const spawnPowerShell: SpawnHelper = (path, baudRate) =>
  spawn(POWERSHELL, ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-EncodedCommand", Buffer.from(HELPER_SCRIPT, "utf16le").toString("base64")], {
    env: { ...process.env, WATCH_SERIAL_PORT: path, WATCH_SERIAL_BAUD: String(baudRate) }, windowsHide: true,
  });

/**
 * A serial port with the parts of serialport's SerialPort that Watch and the radio libraries use: open(cb), close(cb),
 * write, "data", "error" and "close" events, isOpen; and a Node stream, as the Meshtastic transport needs.
 */
export class WinSerialPort extends Duplex {
  readonly path: string;
  readonly baudRate: number;
  isOpen = false;
  private child?: ChildProcessWithoutNullStreams;
  private closing = false;
  private exited = false;
  constructor(o: { path: string; baudRate: number }, private spawnHelper: SpawnHelper = spawnPowerShell) {
    super({ emitClose: false, allowHalfOpen: false });
    this.path = o.path; this.baudRate = o.baudRate;
  }

  open(cb?: (err: Error | null) => void) {
    let settled = false, lost = "", errText = "";
    const done = (e: Error | null) => { if (settled) return; settled = true; if (!e) { this.isOpen = true; this.emit("open"); } cb?.(e); };
    let child: ChildProcessWithoutNullStreams;
    try { child = this.spawnHelper(this.path, this.baudRate); }
    catch (e) { done(new Error(`Couldn't start Windows' serial reader: ${(e as Error).message}`)); return; }
    this.child = child;
    child.stdin.on("error", () => {}); // writing as the helper exits; its exit is reported below
    child.stdout.on("data", (b: Buffer) => this.push(b));
    let buf = "";
    child.stderr.setEncoding("utf8");
    child.stderr.on("data", (s: string) => {
      buf += s;
      for (let i = buf.indexOf("\n"); i >= 0; i = buf.indexOf("\n")) {
        const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
        if (line === "OPEN") done(null);
        else if (line.startsWith("ERR ")) errText = line.slice(4);
        else if (line.startsWith("LOST ")) lost = line.slice(5);
      }
    });
    child.on("error", (e) => { if (!settled) done(new Error(`Couldn't start Windows' serial reader: ${e.message}`)); });
    child.on("close", (code) => {
      this.exited = true;
      if (!settled) { done(new Error(errText || `Windows' serial reader stopped before opening the port (exit ${code})`)); return; }
      const wasOpen = this.isOpen;
      this.isOpen = false;
      if (wasOpen && !this.closing) this.emit("error", new Error(lost || `Windows' serial reader stopped (exit ${code})`));
      this.push(null);
      if (wasOpen) this.emit("close");
    });
  }

  _read() { /* data is pushed as the helper sends it */ }
  _write(chunk: Buffer, _enc: BufferEncoding, cb: (e?: Error | null) => void) {
    const stdin = this.child?.stdin;
    if (!this.isOpen || !stdin?.writable) { cb(new Error("Port is not open")); return; }
    stdin.write(chunk, (e) => cb(e ?? null));
  }

  close(cb?: (err: Error | null) => void) {
    const child = this.child;
    if (!child || this.exited) { cb?.(null); return; }
    this.closing = true;
    const kill = setTimeout(() => child.kill(), 2000);
    child.once("close", () => { clearTimeout(kill); cb?.(null); });
    child.stdin.end(); // the helper closes the port and exits
  }
}

/** Opened the way the radio links expect: autoOpen off, then open(cb). */
type PortOptions = { path: string; baudRate: number; autoOpen: false };

/**
 * A port for a USB radio: Windows' own reader on Windows (unless USB_READER=serialport, or PowerShell isn't there),
 * serialport everywhere else.
 */
export async function makeSerialPort(o: PortOptions, platform: string = process.platform, env: NodeJS.ProcessEnv = process.env): Promise<any> {
  if (platform === "win32" && env.USB_READER?.trim().toLowerCase() !== "serialport") {
    if (existsSync(POWERSHELL)) { console.log(`[usb] ${o.path} through Windows' serial reader`); return new WinSerialPort(o); }
    console.warn(`[usb] Windows PowerShell isn't at ${POWERSHELL}: using the serialport library for ${o.path}`);
  }
  return new (await import("serialport")).SerialPort(o);
}
