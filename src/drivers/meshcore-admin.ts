// Managing a MeshCore repeater (or room server) logged in to as admin: its settings, read and changed with its text
// commands ("get name", "set name Ridge"), which go to it over the mesh like a direct message.

import type { SettingField } from "./types.js";

/** Sends one command to the repeater and resolves with its reply ("> Ridge", "OK", "Error: ..."). */
export type RepeaterCommand = (text: string) => Promise<string>;

/** How a setting is read and changed. `get` is the command reading it; one `get` may fill several fields (radio). */
type Def = SettingField & { get: string; parse?: (reply: string) => string | number | boolean | null };

const onOff = (v: string) => v.trim().toLowerCase().startsWith("on");
const num = (v: string) => { const n = Number(v.trim()); return Number.isFinite(n) ? n : null; };

/**
 * The settings shown, in order. The radio's four values are read with one "get radio" (frequency, bandwidth,
 * spreading factor, coding rate) and saved with one "set radio", which takes effect when the repeater restarts.
 */
const DEFS: Def[] = [
  { key: "name", section: "Repeater", label: "Name", type: "text", value: null, maxBytes: 31, get: "name", help: "Sent in its adverts" },
  { key: "owner.info", section: "Repeater", label: "Owner info", type: "text", value: null, maxBytes: 119, optional: true, get: "owner.info",
    help: "Who runs it and how to reach them, for anyone who asks it" },
  { key: "lat", section: "Position it advertises", label: "Latitude", type: "number", value: null, min: -90, max: 90, step: 0.000001, get: "lat", parse: num },
  { key: "lon", section: "Position it advertises", label: "Longitude", type: "number", value: null, min: -180, max: 180, step: 0.000001, get: "lon", parse: num },
  { key: "radio.freq", section: "Radio", label: "Frequency", type: "number", value: null, min: 150, max: 2500, step: 0.001, unit: "MHz", restart: true, get: "radio",
    help: "The radio settings take effect when it restarts. If they no longer match your radio's, you lose contact with it" },
  { key: "radio.bw", section: "Radio", label: "Bandwidth", type: "select", value: null, unit: "kHz", restart: true, get: "radio",
    options: [7.8, 10.4, 15.6, 20.8, 31.25, 41.7, 62.5, 125, 250, 500].map((v) => ({ value: v, label: String(v) })) },
  { key: "radio.sf", section: "Radio", label: "Spreading factor", type: "select", value: null, restart: true, get: "radio",
    options: [5, 6, 7, 8, 9, 10, 11, 12].map((v) => ({ value: v, label: `SF${v}` })) },
  { key: "radio.cr", section: "Radio", label: "Coding rate", type: "select", value: null, restart: true, get: "radio",
    options: [5, 6, 7, 8].map((v) => ({ value: v, label: `4/${v}` })) },
  { key: "tx", section: "Radio", label: "Transmit power", type: "number", value: null, min: -9, max: 30, step: 1, unit: "dBm", get: "tx", parse: num },
  { key: "repeat", section: "Repeating", label: "Repeat packets", type: "bool", value: null, get: "repeat", parse: onOff,
    help: "Off: it still answers logins and commands, but passes nothing on" },
  { key: "flood.max", section: "Repeating", label: "Most hops for a flood", type: "number", value: null, min: 0, max: 64, step: 1, unit: "hops", get: "flood.max", parse: num,
    help: "Flood packets that have come further than this aren't passed on" },
  { key: "advert.interval", section: "Adverts", label: "Nearby advert every", type: "number", value: null, min: 0, max: 240, step: 1, unit: "min",
    get: "advert.interval", parse: num, help: "To nodes that hear it directly (zero hops). 0: never; else 60–240" },
  { key: "flood.advert.interval", section: "Adverts", label: "Flood advert every", type: "number", value: null, min: 0, max: 168, step: 1, unit: "hours",
    get: "flood.advert.interval", parse: num, help: "To the whole mesh. 0: never; else 3–168" },
  { key: "guest.password", section: "Access", label: "Guest password", type: "text", value: null, maxBytes: 15, optional: true, get: "guest.password",
    help: "Lets others log in to read its status. Blank: no guest password" },
  { key: "allow.read.only", section: "Access", label: "Guests without a password", type: "bool", value: null, get: "allow.read.only", parse: onOff,
    help: "Anyone may log in as a guest with a blank password" },
];

/** A reply that says the command failed (the firmware's "Error: ...", "unknown command", "??: ..."). */
export function failed(reply: string) {
  const r = reply.trim().toLowerCase();
  return r === "" || r.startsWith("error") || r.startsWith("err") || r.startsWith("unknown") || r.startsWith("??") || r.startsWith("can't")
    || r.startsWith("cannot") || r.startsWith("invalid") || r.startsWith("bad");
}

/** A "get" reply's value: "> Ridge" → "Ridge". */
const value = (reply: string) => reply.trim().replace(/^>\s?/, "");

export type RepeaterSettings = { fields: SettingField[]; failed: string[] };

/**
 * Read the repeater's settings, one command each (the radio's four values with one). `progress` is told after each
 * reply. A setting the firmware doesn't know is left out; one that got no answer stays empty and is listed in `failed`.
 * Two missed answers in a row stop the reading: the repeater is out of reach, or no longer has you logged in.
 */
export async function readRepeaterSettings(cmd: RepeaterCommand, progress?: (s: RepeaterSettings, read: number, of: number) => void): Promise<RepeaterSettings> {
  const gets = [...new Set(DEFS.map((d) => d.get))];
  const values = new Map<string, string | number | boolean | null>(), unknown = new Set<string>(), missed: string[] = [];
  const result = (): RepeaterSettings => ({
    fields: DEFS.filter((d) => !unknown.has(d.get)).map(({ get: _g, parse: _p, ...f }) => ({ ...f, value: values.has(f.key) ? values.get(f.key)! : null })),
    failed: missed,
  });
  let misses = 0;
  for (const [i, get] of gets.entries()) {
    let reply: string;
    try { reply = await cmd(`get ${get}`); misses = 0; } catch (e) {
      missed.push(get);
      if (++misses >= 2) { missed.push(...gets.slice(i + 1)); throw Object.assign(new Error((e as Error)?.message ?? String(e)), { partial: result() }); }
      continue;
    }
    if (failed(reply)) unknown.add(get);
    else if (get === "radio") {
      const [f, bw, sf, cr] = value(reply).split(",").map((s) => Number(s.trim()));
      if ([f, bw, sf, cr].every(Number.isFinite)) {
        values.set("radio.freq", f); values.set("radio.bw", bw); values.set("radio.sf", sf); values.set("radio.cr", cr);
      } else unknown.add(get);
    } else for (const d of DEFS.filter((x) => x.get === get)) values.set(d.key, d.parse ? d.parse(value(reply)) : value(reply));
    progress?.(result(), i + 1, gets.length);
  }
  return result();
}

export type SaveResult = { key: string; label: string; ok: boolean; reply: string };

/**
 * Check changed settings against what the fields allow; the commands that save them, in order. Throws a message
 * naming the first setting that isn't right.
 */
export function settingCommands(fields: SettingField[], changes: Record<string, unknown>): { key: string; label: string; text: string }[] {
  const byKey = new Map(fields.map((f) => [f.key, f])), out: { key: string; label: string; text: string }[] = [];
  const val = (f: SettingField) => {
    const v = f.key in changes ? changes[f.key] : f.value;
    if (f.type === "bool") { if (typeof v !== "boolean") throw new Error(`${f.label}: on or off`); return v ? "on" : "off"; }
    if (f.type === "number" || f.type === "select") {
      const n = Number(v);
      if (v === "" || v == null || !Number.isFinite(n)) throw new Error(`${f.label}: enter a number`);
      if (f.options && !f.options.some((o) => Number(o.value) === n)) throw new Error(`${f.label}: choose one of the values listed`);
      if ((f.min != null && n < f.min) || (f.max != null && n > f.max)) throw new Error(`${f.label}: from ${f.min} to ${f.max}`);
      return String(n);
    }
    const s = String(v ?? "");
    if (/[\r\n]/.test(s)) throw new Error(`${f.label}: one line only`);
    if (!s.trim() && !f.optional) throw new Error(`${f.label}: can't be blank`);
    if (f.maxBytes && Buffer.byteLength(s, "utf8") > f.maxBytes) throw new Error(`${f.label}: at most ${f.maxBytes} bytes`);
    return s;
  };
  for (const key of Object.keys(changes)) if (!byKey.has(key)) throw new Error(`Unknown setting: ${key}`);
  let radio = false;
  for (const f of fields) {
    if (!(f.key in changes)) continue;
    if (f.key === "advert.interval") { const n = Number(changes[f.key]); if (n !== 0 && (n < 60 || n > 240)) throw new Error(`${f.label}: 0 (never) or 60 to 240 minutes`); }
    if (f.key === "flood.advert.interval") { const n = Number(changes[f.key]); if (n !== 0 && (n < 3 || n > 168)) throw new Error(`${f.label}: 0 (never) or 3 to 168 hours`); }
    if (f.key.startsWith("radio.")) {
      if (radio) continue;
      radio = true;
      const r = ["radio.freq", "radio.bw", "radio.sf", "radio.cr"].map((k) => byKey.get(k)!);
      out.push({ key: "radio", label: "Radio", text: `set radio ${r.map(val).join(",")}` });
    } else out.push({ key: f.key, label: f.label, text: `set ${f.key} ${val(f)}` });
  }
  return out;
}

/** Save changed settings, one command each; every one is tried, and each one's reply is kept. */
export async function saveRepeaterSettings(cmd: RepeaterCommand, fields: SettingField[], changes: Record<string, unknown>): Promise<SaveResult[]> {
  const results: SaveResult[] = [];
  for (const c of settingCommands(fields, changes)) {
    try {
      const reply = value(await cmd(c.text));
      results.push({ key: c.key, label: c.label, ok: !failed(reply), reply });
    } catch (e) {
      results.push({ key: c.key, label: c.label, ok: false, reply: (e as Error)?.message ?? String(e) });
    }
  }
  return results;
}
