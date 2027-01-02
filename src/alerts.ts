// Alerts for favorite nodes, checked on the server so nothing is missed while no page is open.
// Kinds: quiet (not heard for N minutes), back (heard again after quiet), battery (below N%), message (a DM),
// and new (a node this radio had never heard before; not tied to favorites, one switch for all nodes).
// Radio-wide alerts (RadioAlertSettings): radio (the link to the radio is down for N minutes, and back), channel (this
// radio's channel use is above N%), keyword (a message anywhere contains one of your words). A message on a channel set
// to alert on every message is a "message" alert too.
import type { MeshDb, AlertKind, AlertRow, AlertSettings } from "./db.js";
import { codedMessage } from "./msg-label.js";
import { DEFAULT_ALERT_SETTINGS } from "./db.js";
import type { NodeState, Emit } from "./state.js";
import type { TeamAlert } from "./team.js";
import { MAX_CHANNEL } from "./drivers/types.js";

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
  /** A channel's display name, for keyword alerts ("on LongFast"). */
  channelName?: (index: number) => string | undefined;
  db?: MeshDb;
}

/** Alerts about the radio and the mesh as a whole (not one node). Stored per radio. */
export interface RadioAlertSettings {
  radio: boolean; radioMin: number;     // the link to the radio has been down this long (and when it's back)
  channel: boolean; channelPct: number; // this radio's channel use went above this
  keywords: string[];                   // a message from anyone contains one of these (whole words, any case)
  mutedChannels: number[];              // ...except broadcasts on these channels (the page doesn't count their unread either)
  notifyChannels: number[];             // every message on these channels alerts
  team: boolean;                        // a teammate's alert (SOS / 911, In contact...) and its cancel
}
export const DEFAULT_RADIO_ALERTS: RadioAlertSettings = { radio: true, radioMin: 2, channel: true, channelPct: 25, keywords: [], mutedChannels: [], notifyChannels: [], team: true };
export const KEYWORD_LIMITS = { count: 20, length: 40 };
/** How long a new node's alert waits for the node's name before going out with just its id. */
export const NEW_NODE_NAME_WAIT_MS = 60_000;
/** Channel use recovers (re-arming the alert) this many points below the threshold. */
export const CHANNEL_HYSTERESIS = 5;

/** Link states while the radio is trying to come back (not "none" or "stopped", which are on purpose). */
const RECONNECTING = new Set(["connecting", "configuring", "reconnecting"]);

export function validRadioAlerts(s: Partial<RadioAlertSettings>, base: RadioAlertSettings = DEFAULT_RADIO_ALERTS): RadioAlertSettings {
  const clamp = (v: unknown, lo: number, hi: number, d: number) =>
    (v != null && v !== "" && Number.isFinite(Number(v)) ? Math.min(hi, Math.max(lo, Math.round(Number(v)))) : d);
  const words = Array.isArray(s.keywords) ? s.keywords : base.keywords;
  const keywords = [...new Set(words.map((w) => String(w).replace(/\s+/g, " ").trim().slice(0, KEYWORD_LIMITS.length)).filter(Boolean))]
    .slice(0, KEYWORD_LIMITS.count);
  const channels = (v: unknown, d: number[]) => [...new Set((Array.isArray(v) ? v : d).map(Number).filter((c) => Number.isInteger(c) && c >= 0 && c <= MAX_CHANNEL))].sort((a, b) => a - b);
  const mutedChannels = channels(s.mutedChannels, base.mutedChannels);
  return {
    radio: typeof s.radio === "boolean" ? s.radio : base.radio, radioMin: clamp(s.radioMin, 1, 120, base.radioMin),
    channel: typeof s.channel === "boolean" ? s.channel : base.channel, channelPct: clamp(s.channelPct, 5, 90, base.channelPct),
    keywords,
    mutedChannels, notifyChannels: channels(s.notifyChannels, base.notifyChannels).filter((c) => !mutedChannels.includes(c)),
    team: typeof s.team === "boolean" ? s.team : base.team,
  };
}

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** The first keyword found in `text` as a whole word or phrase (any case, any language), or undefined. */
export function keywordHit(text: string, keywords: string[]): string | undefined {
  for (const k of keywords) {
    if (new RegExp(`(?<![\\p{L}\\p{N}])${escapeRegExp(k)}(?![\\p{L}\\p{N}])`, "iu").test(text)) return k;
  }
  return undefined;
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
  radioAlerts: RadioAlertSettings = DEFAULT_RADIO_ALERTS;
  /** Teammates' alerts heard, by sender and alert id: whether each is active (so repeats alert once). */
  private teamAlerts = new Map<string, boolean>();
  /** This radio's channel use is above the threshold (so each busy spell alerts once, also across restarts). */
  channelHigh = false;
  private everConnected = false;
  private down?: { since: number; label: string; error?: string; alerted: boolean };
  /** New nodes whose alert is waiting for their name. */
  private readonly waitingForName = new Map<number, NodeJS.Timeout>();
  private timer?: NodeJS.Timeout;

  constructor(private d: AlertDeps) { this.load(); }

  /** Switch to another radio's database (its settings and "already alerted" state). */
  useDb(db: MeshDb) { this.d.db = db; this.settings.clear(); this.quiet.clear(); this.lowBattery.clear(); this.load(); }

  private load() {
    const d = this.d;
    if (d.db) {
      this.newNodes = d.db.getMeta("alertNewNodes") !== "0";
      try { this.radioAlerts = validRadioAlerts(JSON.parse(d.db.getMeta("alertRadio") ?? "{}")); } catch { this.radioAlerts = DEFAULT_RADIO_ALERTS; }
      this.channelHigh = d.db.getMeta("alertChannelHigh") === "1";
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
   * A new node's first packet usually comes before its name, so an unnamed node's alert waits (up to
   * NEW_NODE_NAME_WAIT_MS) for the name; without one it goes out with just the id.
   */
  newNode(num: number) {
    if (!this.newNodes || num === this.d.myNode() || this.d.listeningSince() == null || this.waitingForName.has(num)) return;
    if (this.label(num)) return this.raiseNewNode(num);
    const t = setTimeout(() => { this.waitingForName.delete(num); this.raiseNewNode(num); }, NEW_NODE_NAME_WAIT_MS);
    t.unref?.();
    this.waitingForName.set(num, t);
  }

  /** Nodes were cleared from the list: drop what is remembered about them. */
  forget(nums: number[]) {
    for (const n of nums) {
      this.settings.delete(n >>> 0); this.quiet.delete(n); this.lowBattery.delete(n);
      const t = this.waitingForName.get(n); if (t) { clearTimeout(t); this.waitingForName.delete(n); }
    }
  }

  /** A node's name became known: a new-node alert waiting for it goes out now. */
  nodeNamed(num: number) {
    const t = this.waitingForName.get(num);
    if (!t || !this.label(num)) return;
    clearTimeout(t); this.waitingForName.delete(num);
    this.raiseNewNode(num);
  }

  private label(num: number) { const n = this.d.node(num); return n?.name || n?.short; }
  private raiseNewNode(num: number) {
    const label = this.label(num);
    this.raise(num, "new", `New node heard: ${label ? `${label} (${hex(num)})` : hex(num)}`);
  }

  setRadioAlerts(s: Partial<RadioAlertSettings>) {
    this.radioAlerts = validRadioAlerts(s, this.radioAlerts);
    this.d.db?.setMeta("alertRadio", JSON.stringify(this.radioAlerts));
    this.d.emit({ type: "radioAlerts", settings: this.radioAlerts });
    return this.radioAlerts;
  }

  /**
   * The link to the radio changed. An outage starts when a connected radio starts retrying, and is measured from then
   * (the state flips between connecting and reconnecting on every retry). Disconnecting or switching radios on
   * purpose is not an outage.
   */
  linkChanged(s: { state: string; label: string; error?: string }) {
    if (s.state === "connected") {
      const d = this.down;
      this.down = undefined; this.everConnected = true;
      if (d?.alerted && this.radioAlerts.radio) {
        const min = Math.max(1, Math.round((this.d.now() - d.since) / 60_000));
        this.raise(this.d.myNode() ?? 0, "radio", `${s.label || d.label} is connected again after ${duration(min)}`);
      }
    } else if (RECONNECTING.has(s.state)) {
      if (!this.everConnected) return;            // still connecting for the first time: nothing was lost yet
      if (!this.down) this.down = { since: this.d.now(), label: s.label, alerted: false };
      if (s.error) this.down.error = s.error;
    } else this.down = undefined;                 // none / stopped: on purpose
  }

  /** This radio's own channel use, from its device telemetry. */
  channelUse(num: number, pct: number) {
    if (num !== this.d.myNode() || !Number.isFinite(pct)) return;
    const s = this.radioAlerts;
    const setHigh = (v: boolean) => { this.channelHigh = v; this.d.db?.setMeta("alertChannelHigh", v ? "1" : "0"); };
    if (pct < s.channelPct - CHANNEL_HYSTERESIS) { if (this.channelHigh) setHigh(false); return; }
    if (!s.channel || pct < s.channelPct || this.channelHigh) return;
    setHigh(true);
    this.raise(num, "channel", `The mesh is busy: channel use on your radio is ${Math.round(pct)}% (above ${s.channelPct}%), so messages may be delayed or lost`);
  }

  start(everyMs = 30_000) { this.timer = setInterval(() => this.check(), everyMs); this.timer.unref?.(); return this; }
  /** Stop checking. New-node alerts still waiting for a name go out now (with whatever is known). */
  stop() {
    clearInterval(this.timer);
    for (const [num, t] of this.waitingForName) { clearTimeout(t); this.raiseNewNode(num); }
    this.waitingForName.clear();
  }
  /** Stop using the history before it closes: a late alert is still sent to pages and phones, just not saved. */
  releaseDb() { this.d.db = undefined; }

  /** Periodic check: a radio outage that has lasted long enough, and favorites that went quiet. */
  check() {
    const d = this.down;
    if (d && !d.alerted && this.radioAlerts.radio && this.d.now() - d.since >= this.radioAlerts.radioMin * 60_000) {
      d.alerted = true;
      const min = Math.max(1, Math.round((this.d.now() - d.since) / 60_000));
      this.raise(this.d.myNode() ?? 0, "radio", `${d.label} has been disconnected for ${duration(min)}${d.error ? `: ${d.error}` : ""}`);
    }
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

  /**
   * A text message arrived: direct messages from favorites, keywords in anyone's messages, and everything on a channel
   * set to alert on every message.
   * @param answersMe it replies or reacts to one of this radio's messages, so it counts as a message to it
   */
  message(m: { from: number; fromName?: string; to: number; text: string; channel?: number; reaction?: boolean }, answersMe = false) {
    const me = this.d.myNode();
    // a voice clip, photo or marker sent as code alerts as what it is; a team beacon isn't a message
    const coded = codedMessage(m.text);
    if (coded?.kind === "beacon") return;
    const said = coded?.label ?? m.text;
    const text = said.length > 100 ? said.slice(0, 99) + "…" : said;
    if (me != null && (m.to === me || answersMe) && this.d.node(m.from)?.fav && this.settingsFor(m.from).message) {
      const what = answersMe ? (m.reaction ? `${this.name(m.from)} reacted to your message:` : `Reply from ${this.name(m.from)}:`) : `Message from ${this.name(m.from)}:`;
      this.raise(m.from, "message", `${what} ${text}`);
      return;                                     // already alerted: no second alert for a keyword in it
    }
    const s = this.radioAlerts;
    if (m.from === me) return;
    const direct = m.to >>> 0 !== 0xffffffff;
    const channel = m.channel ?? 0;
    if (!direct && s.mutedChannels.includes(channel)) return;
    const hit = keywordHit(said, s.keywords), who = m.fromName ?? this.name(m.from); // MeshCore: a sender may be known by name only
    const where = direct ? "in a direct message" : `on ${this.d.channelName?.(channel) ?? `channel ${channel}`}`, on = direct ? undefined : channel;
    if (hit) this.raise(m.from, "keyword", `“${hit}” ${where} from ${who}: ${text}`, on);
    else if (!direct && !m.reaction && s.notifyChannels.includes(channel)) this.raise(m.from, "message", `${who} ${where}: ${text}`, on);
  }

  /** A channel was taken off the radio: the next one in its place starts with the usual alerts. */
  channelRemoved(index: number) {
    const s = this.radioAlerts, not = (c: number) => c !== index;
    if (s.mutedChannels.includes(index) || s.notifyChannels.includes(index))
      this.setRadioAlerts({ mutedChannels: s.mutedChannels.filter(not), notifyChannels: s.notifyChannels.filter(not) });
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
      radioAlerts: this.radioAlerts,
      alertSettings: [...this.settings].map(([num, s]) => ({ num, ...s })),
      alerts: this.d.db?.unseenAlerts() ?? [],
    };
  }

  /**
   * A teammate's alert from a team beacon: raised and cancelled once each, however often it is
   * repeated. Not muted with the channel it came on: an SOS matters more than a quiet channel.
   */
  teamAlert(num: number, a: TeamAlert) {
    const key = `${num >>> 0}:${a.id}`, was = this.teamAlerts.get(key);
    if (was === a.active || (was === undefined && !a.active)) return; // a repeat, or a cancel of one never heard
    this.teamAlerts.set(key, a.active);
    if (this.teamAlerts.size > 200) this.teamAlerts.delete(this.teamAlerts.keys().next().value!);
    if (!this.radioAlerts.team) return;
    const who = a.callsign || this.name(num);
    this.raise(num, "team", a.active ? `🆘 ${a.type} from ${who}${a.note ? `: ${a.note}` : ""}` : `${who} cancelled their ${a.type} alert`);
  }

  private name(num: number) { const n = this.d.node(num); return n?.name || n?.short || hex(num); }

  /** @param channel the channel a message came on, for the page to open */
  private raise(num: number, kind: AlertKind, text: string, channel?: number) {
    const a: AlertRow = { time: this.d.now(), num: num >>> 0, kind, text };
    let id: number | undefined;
    try { id = this.d.db?.addAlert(a); } catch (e) { console.error("[db] saving alert failed", e); }
    console.log(`[alert] ${text}`);
    this.d.emit({ type: "alert", alert: { id, ...a, seen: false, ...(channel != null ? { channel } : {}) } });
  }
}
