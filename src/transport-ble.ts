// Node.js Bluetooth LE transport for Meshtastic (uses @abandonware/noble).
// Same GATT protocol as the official Web Bluetooth transport:
//   write ToRadio protobufs to toRadio, read fromRadio until it returns empty,
//   and re-read whenever fromNum notifies.
import noble from "@abandonware/noble";
import { Types } from "@meshtastic/core";

const norm = (u: string) => u.replace(/-/g, "").toLowerCase();
const SERVICE = norm("6ba1b218-15a8-461f-9fa8-5dcae273eafd");
const TO_RADIO = norm("f75c76d2-129e-4dad-a1dd-7866124401e7");
const FROM_RADIO = norm("2c55e69e-4993-11ed-b878-0242ac120002");
const FROM_NUM = norm("ed9da18c-a800-4f66-a670-aa7547e34453");

type Peripheral = any;
type Characteristic = any;

/** MeshCore companion radios: the Nordic UART service (write frames to RX, frames arrive as TX notifications). */
export const MESHCORE_BLE = {
  service: norm("6E400001-B5A3-F393-E0A9-E50E24DCCA9E"),
  rx: norm("6E400002-B5A3-F393-E0A9-E50E24DCCA9E"),
  tx: norm("6E400003-B5A3-F393-E0A9-E50E24DCCA9E"),
};
const serviceFor = (kind?: string) => (kind === "meshcore" ? MESHCORE_BLE.service : SERVICE);

/**
 * Scan for a radio advertising `service` and stop at the first that matches `target`.
 * @param target optional name, id or MAC address (partial, case-insensitive). Empty = first radio found.
 */
export async function findPeripheral(service: string, target: string, scanTimeoutMs: number, what: string): Promise<Peripheral> {
  await waitPoweredOn();
  const want = target.toLowerCase();
  console.log(`Scanning for ${what} over Bluetooth${want ? ` matching "${target}"` : ""}...`);
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      noble.removeListener("discover", onDiscover);
      noble.stopScanning();
      reject(new Error(`No ${what} Bluetooth device found${want ? ` matching "${target}"` : ""} within ${scanTimeoutMs / 1000}s`));
    }, scanTimeoutMs);
    const onDiscover = (p: Peripheral) => {
      const name: string = p.advertisement?.localName ?? "";
      const hay = [name, p.id, p.address].filter(Boolean).join(" ").toLowerCase();
      console.log(`  found ${name || "(no name)"}  id=${p.id}`);
      if (want && !hay.includes(want)) return;
      clearTimeout(timer);
      noble.removeListener("discover", onDiscover);
      noble.stopScanning();
      resolve(p);
    };
    noble.on("discover", onDiscover);
    noble.startScanning([service], false);
  });
}

export class TransportNodeBle implements Types.Transport {
  private readonly _toDevice: WritableStream<Uint8Array>;
  private readonly _fromDevice: ReadableStream<Types.DeviceOutput>;
  private ctrl?: ReadableStreamDefaultController<Types.DeviceOutput>;
  private lastStatus = Types.DeviceStatusEnum.DeviceDisconnected;
  private closingByUser = false;
  private reading = false;
  private readAgain = false;

  /**
   * Scan for a Meshtastic node and connect.
   * @param target optional name, id or MAC address (partial, case-insensitive). Empty = first node found.
   * @param scanTimeoutMs how long to scan before giving up.
   */
  static async create(target = "", scanTimeoutMs = 20000): Promise<TransportNodeBle> {
    const peripheral = await findPeripheral(SERVICE, target, scanTimeoutMs, "Meshtastic");

    console.log(`Connecting to ${peripheral.advertisement?.localName ?? peripheral.id}...`);
    await peripheral.connectAsync();
    const { characteristics } = await peripheral.discoverSomeServicesAndCharacteristicsAsync(
      [SERVICE], [TO_RADIO, FROM_RADIO, FROM_NUM]);
    const find = (u: string) => characteristics.find((c: Characteristic) => c.uuid === u);
    const toRadio = find(TO_RADIO), fromRadio = find(FROM_RADIO), fromNum = find(FROM_NUM);
    if (!toRadio || !fromRadio || !fromNum) {
      await peripheral.disconnectAsync();
      throw new Error("Device is missing the Meshtastic Bluetooth characteristics");
    }
    return new TransportNodeBle(peripheral, toRadio, fromRadio, fromNum);
  }

  constructor(
    private peripheral: Peripheral,
    private toRadio: Characteristic,
    private fromRadio: Characteristic,
    private fromNum: Characteristic,
  ) {
    this.peripheral.once("disconnect", () => {
      if (!this.closingByUser) this.emitStatus(Types.DeviceStatusEnum.DeviceDisconnected, "ble-disconnected");
    });

    this._fromDevice = new ReadableStream({
      start: async (ctrl) => {
        this.ctrl = ctrl;
        this.emitStatus(Types.DeviceStatusEnum.DeviceConnecting);
        try {
          this.fromNum.on("data", () => this.readFromRadio());
          await this.fromNum.subscribeAsync();
          this.emitStatus(Types.DeviceStatusEnum.DeviceConnected);
          this.readFromRadio();
        } catch {
          this.emitStatus(Types.DeviceStatusEnum.DeviceDisconnected, "notify-failed");
        }
      },
    });

    this._toDevice = new WritableStream({
      write: async (chunk) => {
        try {
          await this.toRadio.writeAsync(Buffer.from(chunk), false);
          this.readFromRadio();
        } catch (error) {
          this.emitStatus(Types.DeviceStatusEnum.DeviceDisconnected, "write-error");
          throw error;
        }
      },
    });
  }

  get toDevice() { return this._toDevice; }
  get fromDevice() { return this._fromDevice; }

  async disconnect(): Promise<void> {
    this.closingByUser = true;
    try {
      this.emitStatus(Types.DeviceStatusEnum.DeviceDisconnected, "user");
      try { await this.fromNum.unsubscribeAsync(); } catch {}
      this.fromNum.removeAllListeners("data");
      await this.peripheral.disconnectAsync();
    } finally {
      this.closingByUser = false;
    }
  }

  // Drain fromRadio until it returns an empty value.
  private async readFromRadio() {
    if (this.reading) { this.readAgain = true; return; }
    this.reading = true;
    try {
      do {
        this.readAgain = false;
        while (true) {
          const value: Buffer = await this.fromRadio.readAsync();
          if (!value || value.length === 0) break;
          this.ctrl?.enqueue({ type: "packet", data: new Uint8Array(value) });
        }
      } while (this.readAgain);
    } catch (error) {
      if (!this.closingByUser) {
        console.error("Bluetooth read failed", error);
        this.emitStatus(Types.DeviceStatusEnum.DeviceDisconnected, "read-error");
      }
    } finally {
      this.reading = false;
    }
  }

  private emitStatus(next: Types.DeviceStatusEnum, reason?: string) {
    if (next === this.lastStatus) return;
    this.lastStatus = next;
    try { this.ctrl?.enqueue({ type: "status", data: { status: next, reason } }); } catch {}
  }
}

/** Scan for nearby Meshtastic (or MeshCore) radios over Bluetooth for `ms`; returns what was found (strongest signal first). */
export async function scanBle(ms = 6000, kind?: string): Promise<{ name: string; id: string; rssi: number }[]> {
  await waitPoweredOn();
  const found = new Map<string, { name: string; id: string; rssi: number }>();
  const onDiscover = (p: Peripheral) => {
    found.set(p.id, { name: p.advertisement?.localName || "(no name)", id: p.id, rssi: p.rssi ?? -127 });
  };
  noble.on("discover", onDiscover);
  try {
    await noble.startScanningAsync([serviceFor(kind)], false);
    await new Promise((r) => setTimeout(r, ms));
  } finally {
    noble.removeListener("discover", onDiscover);
    await noble.stopScanningAsync().catch(() => {});
  }
  return [...found.values()].sort((a, b) => b.rssi - a.rssi);
}

function waitPoweredOn(timeoutMs = 10000): Promise<void> {
  if ((noble as any)._state === "poweredOn" || (noble as any).state === "poweredOn") return Promise.resolve();
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(
      `Bluetooth is not available (state: ${(noble as any).state}). Turn Bluetooth on and allow your terminal app Bluetooth access in System Settings > Privacy & Security > Bluetooth.`)), timeoutMs);
    const onState = (s: string) => {
      if (s !== "poweredOn") return;
      clearTimeout(timer);
      noble.removeListener("stateChange", onState);
      resolve();
    };
    noble.on("stateChange", onState);
  });
}
