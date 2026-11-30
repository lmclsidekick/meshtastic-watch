// Alerts for favorite nodes, checked on the server so nothing is missed while no page is open.
// Kinds: quiet (not heard for N minutes), back (heard again after quiet), battery (below N%), message (a DM),
// and new (a node this radio had never heard before; not tied to favorites, one switch for all nodes).
import type { MeshDb, AlertKind, AlertRow, AlertSettings } from "./db.js";
import { DEFAULT_ALERT_SETTINGS } from "./db.js";
import type { NodeState, Emit } from "./state.js";

export interface AlertDeps {
  emit: Emit;
  now: () => number;
  nodes: () => Iterable<NodeState>;
  node: (num: number) => NodeState | undefined;
  myNode: () => number | undefined;
  /**
   * When the radio last became connected, or undefined while it is not. Silence only counts while listening,
   * so a radio outage (or a restart) doesn't make every favorite look "quiet".
   */
  listeningSince: () => number | undefined;
  db?: MeshDb;
}

/** Battery recovers (re-arming the low alert) this many points above the threshold. */
export const BATTERY_HYSTERESIS = 5;
/** Meshtastic reports battery level 101 for "on external power". */
export const POWERED = 101;

export function validSettings(s: Partial<AlertSettings>): AlertSettings {
  const clamp = (v: unknown, lo: number, hi: number, d: number) => (Number.isFinite(Number(v)) ? Math.min(hi, Math.max(lo, Math.round(Number(v)))) : d);
  return {
    quiet: s.quiet ?? DEFAULT_ALERT_SETTINGS.quiet, quietMin: clamp(s.quietMin, 5, 7 * 24 * 60, DEFAULT_ALERT_SETTINGS.quietMin),
    back: s.back ?? DEFAULT_ALERT_SETTINGS.back,
    battery: s.battery ?? DEFAULT_ALERT_SETTINGS.battery, batteryPct: clamp(s.batteryPct, 1, 99, DEFAULT_ALERT_SETTINGS.batteryPct),
    message: s.message ?? DEFAULT_ALERT_SETTINGS.message,
  };
}

const hex = (n: number) => "!" + (n >>> 0).toString(16).padStart(8, "0");
const duration = (min: number) => (min % 60 === 0 ? `${min / 60} h` : min > 60 ? `${Math.floor(min / 60)} h ${min % 60} min` : `${min} min`);

export class AlertMonitor {
  settings = new Map<number, AlertSettings>();
  /** Favorites currently flagged quiet / low battery (so each episode alerts once). */
  readonly quiet = new Set<number>();
  readonly lowBattery = new Set<number>();
  /** Alert when a never-before-heard node shows up (one switch for the whole radio, on by default). */
  newNodes = true;
  private timer?: NodeJS.Timeout;

  constructor(private d: AlertDeps) { this.load(); }

  /** Switch to another radio's database (its settings and "already alerted" state). */
  useDb(db: MeshDb) { this.d.db = db; this.settings.clear(); this.quiet.clear(); this.lowBattery.clear(); this.load(); }

  private load() {
    const d = this.d;
    if (d.db) {
      this.newNodes = d.db.getMeta("alertNewNodes") !== "0";
      this.settings = d.db.alertSettings();
      // Restore "already alerted" state so a restart doesn't repeat alerts
      for (const a of d.db.lastAlerts(["quiet", "back"])) if (a.kind === "quiet") this.quiet.add(a.num);
      for (const a of d.db.lastAlerts(["battery"])) {
        const b = d.node(a.num)?.battery;
        if (b == null || b < this.settingsFor(a.num).batteryPct + BATTERY_HYSTERESIS) this.lowBattery.add(a.num);
      }
    }
  }

  settingsFor(num: number): AlertSettings { return this.settings.get(num >>> 0) ?? DEFAULT_ALERT_SETTINGS; }

  setSettings(num: number, s: Partial<AlertSettings>) {
    const v = validSettings({ ...this.settingsFor(num), ...s });
    this.settings.set(num >>> 0, v);
    this.d.db?.saveAlertSettings(num, v);
    this.d.emit({ type: "alertSettings", num: num >>> 0, settings: v });
    return v;
  }

  setNewNodes(on: boolean) {
    this.newNodes = on;
    this.d.db?.setMeta("alertNewNodes", on ? "1" : "0");
    this.d.emit({ type: "newNodeAlerts", on });
    return on;
  }

  /**
   * A node this radio had never heard of was just added. Only counts while listening: the radio's own node list
   * arrives during setup, and those nodes are not new, just new to this app.
   */
  newNode(num: number) {
    if (!this.newNodes || num === this.d.myNode() || this.d.listeningSince() == null) return;
    const n = this.d.node(num);
    const label = n?.name || n?.short;
    this.raise(num, "new", `New node heard: ${label ? `${label} (${hex(num)})` : hex(num)}`);
  }

  start(everyMs = 30_000) { this.timer = setInterval(() => this.check(), everyMs); this.timer.unref?.(); return this; }
  stop() { clearInterval(this.timer); }

  /** Periodic check for favorites that went quiet. */
  check() {
    const since = this.d.listeningSince();
    if (since == null) return; // radio not connected: silence says nothing about the nodes
    const now = this.d.now();
    for (const n of this.d.nodes()) {
      if (!n.fav || n.num === this.d.myNode() || this.quiet.has(n.num)) continue;
      const s = this.settingsFor(n.num);
      if (!s.quiet) continue;
      const silentFrom = Math.max(n.lastHeard || 0, since);
      if (now - silentFrom >= s.quietMin * 60_000) {
        this.quiet.add(n.num);
        this.raise(n.num, "quiet", `${this.name(n.num)} has not been heard for ${duration(s.quietMin)}`);
      }
    }
  }

  /** A packet from `num` was just heard. */
  heard(num: number) {
    if (!this.quiet.delete(num)) return;
    if (this.d.node(num)?.fav && this.settingsFor(num).back) this.raise(num, "back", `${this.name(num)} is back`);
    // Not notified, but recorded (already seen) so the quiet flag isn't restored after a restart
    else this.d.db?.addAlert({ time: this.d.now(), num, kind: "back", text: `${this.name(num)} is back`, seen: true });
  }

  /** A battery reading arrived. */
  battery(num: number, pct: number) {
    const s = this.settingsFor(num);
    if (pct >= POWERED || pct >= s.batteryPct + BATTERY_HYSTERESIS) { this.lowBattery.delete(num); return; }
    if (!this.d.node(num)?.fav || !s.battery || pct >= s.batteryPct || this.lowBattery.has(num)) return;
    this.lowBattery.add(num);
    this.raise(num, "battery", `${this.name(num)} battery is low: ${Math.round(pct)}%`);
  }

  /** A text message arrived; alerts on direct messages from favorites. */
  message(m: { from: number; to: number; text: string }) {
    const me = this.d.myNode();
    if (me == null || m.to !== me || !this.d.node(m.from)?.fav || !this.settingsFor(m.from).message) return;
    const text = m.text.length > 100 ? m.text.slice(0, 99) + "…" : m.text;
    this.raise(m.from, "message", `Message from ${this.name(m.from)}: ${text}`);
  }

  markSeen(upTo: number) {
    this.d.db?.markAlertsSeen(upTo);
    this.d.emit({ type: "alertsSeen", upTo });
  }

  /** For the page snapshot: settings of every node that has custom ones, the defaults, and unseen alerts. */
  snapshot() {
    return {
      alertDefaults: DEFAULT_ALERT_SETTINGS,
      newNodeAlerts: this.newNodes,
      alertSettings: [...this.settings].map(([num, s]) => ({ num, ...s })),
      alerts: this.d.db?.unseenAlerts() ?? [],
    };
  }

  private name(num: number) { const n = this.d.node(num); return n?.name || n?.short || hex(num); }

  private raise(num: number, kind: AlertKind, text: string) {
    const a: AlertRow = { time: this.d.now(), num: num >>> 0, kind, text };
    let id: number | undefined;
    try { id = this.d.db?.addAlert(a); } catch (e) { console.error("[db] saving alert failed", e); }
    console.log(`[alert] ${text}`);
    this.d.emit({ type: "alert", alert: { id, ...a, seen: false } });
  }
}
