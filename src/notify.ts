// Phone alerts: every alert the server raises (favorites, new nodes) can also be pushed to ntfy, Telegram or a webhook,
// so it reaches you with no page open. Configured with environment variables (see notifyConfigFromEnv and the README).
// Sending never blocks or breaks anything else: failures are logged, a slow service times out, and a burst is capped.
import type { AlertKind, AlertRow } from "./db.js";

export interface NotifyConfig {
  /** ntfy topic URL, e.g. https://ntfy.sh/my-secret-topic or https://ntfy.example.org/mesh */
  ntfyUrl?: string;
  /** Access token for a protected ntfy topic. */
  ntfyToken?: string;
  telegramToken?: string;
  telegramChat?: string;
  /** Any URL that accepts a JSON POST (Home Assistant, Node-RED, your own script...). */
  webhookUrl?: string;
  /** Only these kinds are pushed (default: all). */
  kinds?: AlertKind[];
  /** At most this many pushes a minute (default 20); the rest are summed up in one message. */
  maxPerMinute?: number;
}

export interface Pushed { title: string; text: string; alert: AlertRow }
export interface Channel { name: string; send: (p: Pushed) => Promise<void> }

export const ALL_KINDS: AlertKind[] = ["quiet", "back", "battery", "message", "new", "radio", "channel", "keyword", "team"];
const KIND_TITLE: Record<AlertKind, string> = { quiet: "Node quiet", back: "Node back", battery: "Low battery", message: "Message", new: "New node",
  radio: "Radio", channel: "Busy mesh", keyword: "Keyword", team: "Team alert" };
const NTFY_TAGS: Record<AlertKind, string> = { quiet: "zzz", back: "white_check_mark", battery: "battery", message: "speech_balloon", new: "new",
  radio: "warning", channel: "chart_with_upwards_trend", keyword: "mag", team: "sos" };
const HIGH_PRIORITY = new Set<AlertKind>(["message", "battery", "radio", "keyword", "team"]);
const TIMEOUT_MS = 10_000;
const hex = (n: number) => "!" + (n >>> 0).toString(16).padStart(8, "0");

export function notifyConfigFromEnv(env: Record<string, string | undefined> = process.env): NotifyConfig {
  const v = (k: string) => env[k]?.trim() || undefined;
  const kinds = v("NOTIFY_KINDS")?.split(",").map((k) => k.trim().toLowerCase()).filter(Boolean);
  const bad = kinds?.filter((k) => !ALL_KINDS.includes(k as AlertKind));
  if (bad?.length) throw new Error(`NOTIFY_KINDS: unknown kind ${bad.join(", ")} (use ${ALL_KINDS.join(", ")})`);
  const max = v("NOTIFY_MAX_PER_MINUTE");
  if (max !== undefined && !/^\d+$/.test(max)) throw new Error("NOTIFY_MAX_PER_MINUTE must be a whole number");
  if (!!v("NOTIFY_TELEGRAM_TOKEN") !== !!v("NOTIFY_TELEGRAM_CHAT")) throw new Error("Telegram needs both NOTIFY_TELEGRAM_TOKEN and NOTIFY_TELEGRAM_CHAT");
  for (const k of ["NOTIFY_NTFY_URL", "NOTIFY_WEBHOOK_URL"]) {
    const u = v(k);
    if (u && !/^https?:\/\/[^\s]+$/i.test(u)) throw new Error(`${k} must be an http:// or https:// address`);
  }
  return {
    ntfyUrl: v("NOTIFY_NTFY_URL"), ntfyToken: v("NOTIFY_NTFY_TOKEN"),
    telegramToken: v("NOTIFY_TELEGRAM_TOKEN"), telegramChat: v("NOTIFY_TELEGRAM_CHAT"),
    webhookUrl: v("NOTIFY_WEBHOOK_URL"),
    kinds: kinds as AlertKind[] | undefined, maxPerMinute: max === undefined ? undefined : Number(max),
  };
}

async function post(url: string, init: RequestInit) {
  const res = await fetch(url, { ...init, method: "POST", signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!res.ok) throw new Error(`HTTP ${res.status} ${(await res.text().catch(() => "")).slice(0, 200)}`.trim());
}

/** Where alerts go, from the configuration. `telegramApi` is for tests. */
export function channelsFor(c: NotifyConfig, telegramApi = "https://api.telegram.org"): Channel[] {
  const out: Channel[] = [];
  if (c.ntfyUrl) out.push({
    name: "ntfy",
    send: (p) => post(c.ntfyUrl!, {
      // ntfy reads the title and tags from headers; header values must be plain ASCII, so the title stays simple
      headers: { "Title": p.title, "Tags": NTFY_TAGS[p.alert.kind] ?? "bell", "Content-Type": "text/plain; charset=utf-8",
        ...(HIGH_PRIORITY.has(p.alert.kind) ? { "Priority": "high" } : {}),
        ...(c.ntfyToken ? { "Authorization": `Bearer ${c.ntfyToken}` } : {}) },
      body: p.text,
    }),
  });
  if (c.telegramToken && c.telegramChat) out.push({
    name: "Telegram",
    send: (p) => post(`${telegramApi}/bot${c.telegramToken}/sendMessage`, {
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: c.telegramChat, text: `${p.title}\n${p.text}`, disable_web_page_preview: true }),
    }),
  });
  if (c.webhookUrl) out.push({
    name: "webhook",
    send: (p) => post(c.webhookUrl!, {
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: p.title, text: p.text, kind: p.alert.kind, node: hex(p.alert.num), num: p.alert.num, time: p.alert.time }),
    }),
  });
  return out;
}

/** Where an address is safe to print: the host only (topic names and bot tokens are secrets). */
export function describe(c: NotifyConfig) {
  const host = (u: string) => { try { return new URL(u).host; } catch { return "?"; } };
  return [
    c.ntfyUrl && `ntfy (${host(c.ntfyUrl)})`, c.telegramToken && "Telegram", c.webhookUrl && `webhook (${host(c.webhookUrl)})`,
  ].filter(Boolean).join(", ");
}

export class Notifier {
  private sentThisMinute = 0;
  private minuteStart = 0;
  private held = 0;
  private flushTimer?: NodeJS.Timeout;
  /** Only these kinds, when NOTIFY_KINDS is set; otherwise every kind (including ones added later). */
  private readonly kinds?: Set<AlertKind>;
  private readonly max: number;

  constructor(private channels: Channel[], c: NotifyConfig = {}, private now = () => Date.now(), private log = console) {
    this.kinds = c.kinds?.length ? new Set(c.kinds) : undefined;
    this.max = c.maxPerMinute ?? 20;
  }

  get enabled() { return this.channels.length > 0; }

  /** An alert was raised: push it (without waiting). Returns the send, for tests. */
  alert(a: AlertRow): Promise<void> {
    if (!this.enabled || (this.kinds && !this.kinds.has(a.kind))) return Promise.resolve();
    const t = this.now();
    if (t - this.minuteStart >= 60_000) { this.minuteStart = t; this.sentThisMinute = 0; }
    if (this.max > 0 && this.sentThisMinute >= this.max) {
      this.held++;
      this.flushTimer ??= setTimeout(() => this.flushHeld(), 60_000 - (t - this.minuteStart));
      this.flushTimer.unref?.();
      return Promise.resolve();
    }
    this.sentThisMinute++;
    return this.push({ title: KIND_TITLE[a.kind] ?? "Alert", text: a.text, alert: a });
  }

  /** After a burst: one message saying how many were not pushed. */
  flushHeld() {
    this.flushTimer = undefined;
    if (!this.held) return Promise.resolve();
    const n = this.held; this.held = 0;
    this.minuteStart = this.now(); this.sentThisMinute = 1;
    return this.push({ title: "More alerts", text: `${n} more alert${n === 1 ? " was" : "s were"} not pushed (limit ${this.max} a minute). Open the page to see them.`,
      alert: { time: this.now(), num: 0, kind: "new", text: "" } });
  }

  /** A test message to every channel; resolves with what happened to each. */
  async test(): Promise<{ name: string; ok: boolean; error?: string }[]> {
    const p: Pushed = { title: "Meshtastic Watch", text: "Test alert: phone alerts are working.", alert: { time: this.now(), num: 0, kind: "message", text: "" } };
    return Promise.all(this.channels.map((ch) => ch.send(p).then(() => ({ name: ch.name, ok: true }), (e) => ({ name: ch.name, ok: false, error: errText(e) }))));
  }

  stop() { clearTimeout(this.flushTimer); }

  private async push(p: Pushed) {
    await Promise.all(this.channels.map((ch) => ch.send(p).catch((e) => this.log.error(`[notify] ${ch.name} failed: ${errText(e)}`))));
  }
}

const NET_ERRORS: Record<string, string> = {
  ECONNREFUSED: "nothing is listening at that address", ENOTFOUND: "that address was not found (check the spelling)",
  EAI_AGAIN: "that address could not be looked up (offline?)", ECONNRESET: "the connection was cut",
  ETIMEDOUT: "no answer", CERT_HAS_EXPIRED: "the server's certificate has expired",
};
export const errText = (e: unknown) => {
  const err = e as Error & { cause?: { code?: string } };
  if (err?.name === "TimeoutError") return `no answer within ${TIMEOUT_MS / 1000}s`;
  const code = err?.cause?.code;
  if (code) return `${NET_ERRORS[code] ?? "could not connect"} (${code})`;
  const why = (err?.cause as Error | undefined)?.message;
  return why ? `${err.message}: ${why}` : String(err?.message ?? e);
};
