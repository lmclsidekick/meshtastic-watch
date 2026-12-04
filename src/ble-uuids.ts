// Bluetooth UUIDs, in noble's form (no dashes, lower case). Kept apart from transport-ble.ts so using them doesn't load noble.
export const bleUuid = (u: string) => u.replace(/-/g, "").toLowerCase();

/** MeshCore companion radios: the Nordic UART service (write frames to RX, frames arrive as TX notifications). */
export const MESHCORE_BLE = {
  service: bleUuid("6E400001-B5A3-F393-E0A9-E50E24DCCA9E"),
  rx: bleUuid("6E400002-B5A3-F393-E0A9-E50E24DCCA9E"),
  tx: bleUuid("6E400003-B5A3-F393-E0A9-E50E24DCCA9E"),
};
