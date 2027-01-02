import { beforeEach, describe, expect, it, vi } from "vitest";
import { AlertMonitor, BATTERY_HYSTERESIS, POWERED, validSettings, validRadioAlerts, keywordHit, DEFAULT_RADIO_ALERTS, CHANNEL_HYSTERESIS, KEYWORD_LIMITS,
  NEW_NODE_NAME_WAIT_MS } from "../src/alerts.js";
import { MeshDb, DEFAULT_ALERT_SETTINGS, SCHEMA_VERSION } from "../src/db.js";
import type { NodeState } from "../src/state.js";

const MIN = 60_000, ME = 1, FAV = 0xfedcba98, OTHER = 7;
let now: number, listening: number | undefined, out: any[], nodes: Map<number, NodeState>, db: MeshDb, mon: AlertMonitor;

function monitor() {
  return new AlertMonitor({
    emit: (m) => out.push(m), now: () => now, db, myNode: () => ME,
    nodes: () => nodes.values(), node: (n) => nodes.get(n), listeningSince: () => listening,
  });
}
const alerts = () => out.filter((m) => m.type === "alert").map((m) => `${m.alert.kind}: ${m.alert.text}`);

beforeEach(() => {
  now = 1_000 * MIN; listening = now; out = [];
  nodes = new Map<number, NodeState>([
    [ME, { num: ME, name: "Me", lastHeard: now }],
    [FAV, { num: FAV, name: "Ridge", lastHeard: now, fav: true }],
    [OTHER, { num: OTHER, name: "Valley", lastHeard: now }],
  ]);
  db = new MeshDb(":memory:");
  mon = monitor();
});

describe("quiet / back", () => {
  it("alerts once when a favorite goes quiet, and once when it is back", () => {
    now += 59 * MIN; mon.check();
    expect(alerts()).toEqual([]);
    now += 1 * MIN; mon.check(); mon.check();
    expect(alerts()).toEqual(["quiet: Ridge has not been heard for 1 h"]);
    mon.heard(FAV); mon.heard(FAV);
    expect(alerts()).toEqual(["quiet: Ridge has not been heard for 1 h", "back: Ridge is back"]);
  });

  it("ignores non-favorites and this radio", () => {
    nodes.get(ME)!.fav = true;
    now += 5 * 60 * MIN; mon.check();
    expect(alerts()).toEqual(["quiet: Ridge has not been heard for 1 h"]);
  });

  it("only counts silence while the radio is listening (no alerts during or right after an outage)", () => {
    listening = undefined;                    // radio down for 3 h
    now += 3 * 60 * MIN; mon.check();
    expect(alerts()).toEqual([]);
    listening = now;                          // reconnected: Ridge's last packet is 3 h old, but we only just started listening
    mon.check();
    expect(alerts()).toEqual([]);
    now += 60 * MIN; mon.check();             // a full hour of listening without hearing it
    expect(alerts()).toEqual(["quiet: Ridge has not been heard for 1 h"]);
  });

  it("respects per-node settings", () => {
    mon.setSettings(FAV, { quietMin: 15, back: false });
    now += 15 * MIN; mon.check();
    mon.heard(FAV);
    expect(alerts()).toEqual(["quiet: Ridge has not been heard for 15 min"]);
    mon.setSettings(FAV, { quiet: false });
    now += 60 * MIN; mon.check();
    expect(alerts()).toHaveLength(1);
  });

  it("does not repeat a quiet alert after a restart, and a silent 'back' isn't shown as unseen", () => {
    now += 60 * MIN; mon.check();
    out = [];
    const restarted = monitor();
    now += 10 * MIN; restarted.check();
    expect(alerts()).toEqual([]);             // still the same quiet episode
    restarted.setSettings(FAV, { back: false });
    restarted.heard(FAV);                     // back, not notified
    expect(alerts()).toEqual([]);
    expect(db.unseenAlerts().map((a) => a.kind)).toEqual(["quiet"]);
    const again = monitor();                  // after another restart it is not considered quiet any more
    expect(again.quiet.has(FAV)).toBe(false);
  });
});

describe("battery", () => {
  it("alerts once below the threshold and re-arms only after recovering by the hysteresis", () => {
    mon.battery(FAV, 25); mon.battery(FAV, 19); mon.battery(FAV, 15);
    expect(alerts()).toEqual(["battery: Ridge battery is low: 19%"]);
    mon.battery(FAV, 20 + BATTERY_HYSTERESIS - 1); mon.battery(FAV, 18);  // wobble near the line: no new alert
    expect(alerts()).toHaveLength(1);
    mon.battery(FAV, 20 + BATTERY_HYSTERESIS); mon.battery(FAV, 17);      // recovered, then low again
    expect(alerts()).toHaveLength(2);
  });

  it("treats 101 as external power, and ignores non-favorites", () => {
    mon.battery(FAV, POWERED);
    mon.battery(OTHER, 3);
    expect(alerts()).toEqual([]);
  });

  it("remembers a low battery across a restart until it recovers", () => {
    mon.battery(FAV, 10);
    nodes.get(FAV)!.battery = 10;
    out = [];
    const restarted = monitor();
    restarted.battery(FAV, 9);
    expect(alerts()).toEqual([]);
    expect(restarted.lowBattery.has(FAV)).toBe(true);
  });
});

describe("messages", () => {
  it("alerts on direct messages from favorites only", () => {
    mon.message({ from: FAV, to: 0xffffffff, text: "broadcast" });
    mon.message({ from: OTHER, to: ME, text: "not a favorite" });
    mon.message({ from: FAV, to: ME, text: "x".repeat(150) });
    expect(alerts()).toEqual([`message: Message from Ridge: ${"x".repeat(99)}…`]);
    mon.setSettings(FAV, { message: false });
    mon.message({ from: FAV, to: ME, text: "muted" });
    expect(alerts()).toHaveLength(1);
  });

  it("counts a favorite's reply or reaction to one of this radio's messages as a message to it", () => {
    mon.message({ from: FAV, to: 0xffffffff, text: "on my way" }, true);
    mon.message({ from: FAV, to: 0xffffffff, text: "👍", reaction: true }, true);
    mon.message({ from: OTHER, to: 0xffffffff, text: "not a favorite" }, true);
    expect(alerts()).toEqual(["message: Reply from Ridge: on my way", "message: Ridge reacted to your message: 👍"]);
  });

  it("says what a voice clip or photo is, and doesn't alert on team beacons", () => {
    mon.message({ from: FAV, to: ME, text: "VE3:1ps9wxb:0:5:5" });
    mon.message({ from: FAV, to: ME, text: "VI1:11um4ka:14:h:3p IMAGE the trailhead" });
    mon.message({ from: FAV, to: ME, text: "#TEL:HGr2AbmKcwDsZA" });
    expect(alerts()).toEqual(["message: Message from Ridge: 🎤 Voice message", "message: Message from Ridge: 📷 Photo: the trailhead"]);
  });
});

describe("new nodes", () => {
  const NEW = 0xabcd, NEWBIE = { num: NEW, name: "Newbie", lastHeard: 0 };

  it("alerts right away for a new node that already has a name", () => {
    nodes.set(NEW, NEWBIE);
    mon.newNode(NEW);
    expect(alerts()).toEqual(["new: New node heard: Newbie (!0000abcd)"]);
    expect(db.unseenAlerts().map((a) => [a.kind, a.num])).toEqual([["new", NEW]]);
  });

  it("waits up to a minute for an unnamed node's name, and alerts as soon as it arrives", () => {
    vi.useFakeTimers();
    try {
      nodes.set(0xff, { num: 0xff, lastHeard: 0 });
      mon.newNode(0xff); mon.newNode(0xff);
      expect(alerts()).toEqual([]);                               // waiting for the name
      vi.advanceTimersByTime(20_000);
      nodes.get(0xff)!.name = "Late Name";
      mon.nodeNamed(0xff);
      expect(alerts()).toEqual(["new: New node heard: Late Name (!000000ff)"]);
      vi.advanceTimersByTime(NEW_NODE_NAME_WAIT_MS);
      expect(alerts()).toHaveLength(1);                           // only once

      nodes.set(0xee, { num: 0xee, lastHeard: 0 });
      mon.newNode(0xee);
      vi.advanceTimersByTime(NEW_NODE_NAME_WAIT_MS - 1);
      expect(alerts()).toHaveLength(1);
      vi.advanceTimersByTime(1);
      expect(alerts()[1]).toBe("new: New node heard: !000000ee");  // no name in time: its id
      nodes.get(0xee)!.name = "Too Late";
      mon.nodeNamed(0xee);                                        // a name afterwards changes nothing
      expect(alerts()).toHaveLength(2);
    } finally { vi.useRealTimers(); }
  });

  it("sends alerts still waiting for a name when it stops (disconnecting or switching radios)", () => {
    vi.useFakeTimers();
    try {
      nodes.set(0xff, { num: 0xff, lastHeard: 0 });
      mon.newNode(0xff);
      mon.stop();
      expect(alerts()).toEqual(["new: New node heard: !000000ff"]);
      vi.advanceTimersByTime(NEW_NODE_NAME_WAIT_MS);
      expect(alerts()).toHaveLength(1);
    } finally { vi.useRealTimers(); }
  });

  it("is not raised for this radio, or while the radio is still loading its own node list", () => {
    mon.newNode(ME);
    listening = undefined;                                 // setup: the radio dumps every node it knows
    nodes.set(NEW, NEWBIE);
    mon.newNode(NEW);
    expect(alerts()).toEqual([]);
  });

  it("can be switched off, tells pages, and remembers the choice after a restart", () => {
    expect(mon.snapshot().newNodeAlerts).toBe(true);
    mon.setNewNodes(false);
    expect(out.at(-1)).toEqual({ type: "newNodeAlerts", on: false });
    nodes.set(NEW, NEWBIE);
    mon.newNode(NEW);
    expect(alerts()).toEqual([]);
    const restarted = monitor();
    expect(restarted.newNodes).toBe(false);
    expect(restarted.snapshot().newNodeAlerts).toBe(false);
    restarted.setNewNodes(true);
    expect(monitor().newNodes).toBe(true);
  });

  it("MeshState raises it only for nodes it had not seen, and only while listening", async () => {
    const { MeshState } = await import("../src/state.js");
    db.saveNodes([{ num: OTHER, name: "Valley", lastHeard: 1 }]);
    const state = new MeshState((m) => out.push(m), () => undefined, () => now, db);   // OTHER is restored from history
    state.alerts = new AlertMonitor({
      emit: (m) => out.push(m), now: () => now, db, myNode: () => ME,
      nodes: () => state.nodes.values(), node: (n) => state.nodes.get(n), listeningSince: () => listening,
    });
    listening = undefined;
    state.touch(0x111, { name: "During setup" });          // part of the radio's own list
    listening = now;
    state.touch(OTHER, { name: "Valley" });                // known from history
    state.touch(0x111, {});                                // already added
    expect(alerts()).toEqual([]);
    state.touch(0x333, {});                                // first packet, no name yet: waits...
    expect(alerts()).toEqual([]);
    state.touch(0x333, { name: "Named Later" });            // ...and goes out with the name as soon as it arrives
    expect(alerts()).toEqual(["new: New node heard: Named Later (!00000333)"]);
    out = [];
    state.touch(NEW, { name: "Newbie" });
    state.touch(NEW, { name: "Newbie" });
    expect(alerts()).toEqual(["new: New node heard: Newbie (!0000abcd)"]);
  });
});

describe("settings, storage and snapshot", () => {
  it("validates and clamps settings", () => {
    expect(validSettings({ quietMin: 1, batteryPct: 500 })).toMatchObject({ quietMin: 5, batteryPct: 99 });
    expect(validSettings({ quietMin: "abc" as any })).toMatchObject({ quietMin: DEFAULT_ALERT_SETTINGS.quietMin });
    expect(validSettings({ quietMin: 90.4 })).toMatchObject({ quietMin: 90 });
  });

  it("saves settings, broadcasts them, and loads them after a restart", () => {
    mon.setSettings(FAV, { quietMin: 30, battery: false });
    expect(out.at(-1)).toEqual({ type: "alertSettings", num: FAV, settings: { ...DEFAULT_ALERT_SETTINGS, quietMin: 30, battery: false } });
    expect(monitor().settingsFor(FAV)).toMatchObject({ quietMin: 30, battery: false, message: true });
    expect(monitor().settingsFor(OTHER)).toEqual(DEFAULT_ALERT_SETTINGS);
  });

  it("keeps unseen alerts for the next page, until marked seen", () => {
    mon.battery(FAV, 5);
    mon.message({ from: FAV, to: ME, text: "hi" });
    const snap = monitor().snapshot();
    expect(snap.alerts.map((a) => a.kind)).toEqual(["battery", "message"]);
    expect(snap.alertDefaults).toEqual(DEFAULT_ALERT_SETTINGS);
    const lastId = snap.alerts.at(-1)!.id!;
    mon.markSeen(lastId);
    expect(out.at(-1)).toEqual({ type: "alertsSeen", upTo: lastId });
    expect(monitor().snapshot().alerts).toEqual([]);
    expect(db.stats().alerts).toBe(2);
  });

  it("is schema version 19", () => {
    expect(SCHEMA_VERSION).toBe(19);
    expect(Number((db.db.prepare("PRAGMA user_version").get() as any).user_version)).toBe(19);
  });
});

// ---- alerts about the radio and the whole mesh ----

const link = (state: string, error?: string) => ({ state, label: "USB COM4", ...(error ? { error } : {}) });
/** Only the radio alerts (a favorite going quiet during a long test outage is a separate alert). */
const radioOnly = () => alerts().filter((a) => a.startsWith("radio:"));

describe("radio link", () => {
  it("alerts once when the radio has been down for the set time, and when it's back", () => {
    mon.linkChanged(link("connected"));
    now += 10 * MIN;
    mon.linkChanged(link("reconnecting", "Connection to the radio was lost"));
    now += 1 * MIN; mon.check();
    expect(radioOnly()).toEqual([]);                                  // 1 min: under the default 2
    mon.linkChanged(link("connecting"));                           // retries flip the state...
    mon.linkChanged(link("reconnecting", "No permission to open that USB port"));
    now += 1 * MIN; mon.check(); mon.check();                      // ...but the outage is timed from the first drop
    expect(radioOnly()).toEqual(["radio: USB COM4 has been disconnected for 2 min: No permission to open that USB port"]);
    now += 10 * MIN;
    mon.linkChanged(link("configuring"));
    mon.linkChanged(link("connected"));
    expect(radioOnly()).toEqual(["radio: USB COM4 has been disconnected for 2 min: No permission to open that USB port",
      "radio: USB COM4 is connected again after 12 min"]);
  });

  it("says nothing about a short blip", () => {
    mon.linkChanged(link("connected"));
    mon.linkChanged(link("reconnecting"));
    now += 30_000; mon.check();
    mon.linkChanged(link("connected"));
    now += 10 * MIN; mon.check();
    expect(radioOnly()).toEqual([]);
  });

  it("is not an outage when the radio never connected yet, or was disconnected or switched on purpose", () => {
    mon.linkChanged(link("connecting"));
    mon.linkChanged(link("reconnecting", "Timed out connecting to the radio"));
    now += 30 * MIN; mon.check();
    expect(radioOnly()).toEqual([]);                                  // never connected: nothing was lost
    mon.linkChanged(link("connected"));
    mon.linkChanged(link("stopped"));                              // disconnected from the page
    now += 30 * MIN; mon.check();
    mon.linkChanged(link("none"));
    now += 30 * MIN; mon.check();
    expect(radioOnly()).toEqual([]);
  });

  it("respects the switch and the time", () => {
    mon.setRadioAlerts({ radioMin: 10 });
    mon.linkChanged(link("connected")); mon.linkChanged(link("reconnecting"));
    now += 9 * MIN; mon.check();
    expect(radioOnly()).toEqual([]);
    now += 1 * MIN; mon.check();
    expect(radioOnly()).toEqual(["radio: USB COM4 has been disconnected for 10 min"]);
    mon.setRadioAlerts({ radio: false });
    mon.linkChanged(link("connected"));                            // no "back" either once switched off
    mon.linkChanged(link("reconnecting")); now += 60 * MIN; mon.check();
    expect(radioOnly()).toHaveLength(1);
  });

  it("is checked even while the radio is down (no listening needed)", () => {
    mon.linkChanged(link("connected")); mon.linkChanged(link("reconnecting"));
    listening = undefined;
    now += 5 * MIN; mon.check();
    expect(radioOnly()).toEqual(["radio: USB COM4 has been disconnected for 5 min"]);
  });
});

describe("channel use", () => {
  it("alerts once when this radio's channel use goes above the line, and again only after it has eased off", () => {
    mon.channelUse(ME, 24.9);
    mon.channelUse(OTHER, 60);                                     // another node's telemetry doesn't count
    expect(alerts()).toEqual([]);
    mon.channelUse(ME, 31.4); mon.channelUse(ME, 40);
    expect(alerts()).toEqual(["channel: The mesh is busy: channel use on your radio is 31% (above 25%), so messages may be delayed or lost"]);
    mon.channelUse(ME, 25 - CHANNEL_HYSTERESIS + 1);               // still busy-ish: stays flagged
    mon.channelUse(ME, 30);
    expect(alerts()).toHaveLength(1);
    mon.channelUse(ME, 25 - CHANNEL_HYSTERESIS - 1);               // eased off: re-armed
    mon.channelUse(ME, 27);
    expect(alerts()).toHaveLength(2);
  });

  it("remembers a busy spell across a restart, and can be switched off or moved", () => {
    mon.channelUse(ME, 35);
    out = [];
    const restarted = monitor();
    restarted.channelUse(ME, 36);
    expect(alerts()).toEqual([]);
    restarted.setRadioAlerts({ channel: false });
    restarted.channelUse(ME, 10); restarted.channelUse(ME, 50);
    expect(alerts()).toEqual([]);
    restarted.setRadioAlerts({ channel: true, channelPct: 60 });
    restarted.channelUse(ME, 50);
    expect(alerts()).toEqual([]);
    restarted.channelUse(ME, 61);
    expect(alerts()).toEqual(["channel: The mesh is busy: channel use on your radio is 61% (above 60%), so messages may be delayed or lost"]);
  });
});

describe("team alerts", () => {
  const sos = (active: boolean, id = 1) => ({ kind: "alert" as const, num: OTHER, id, active, type: "SOS / 911", callsign: "", note: "" });
  it("raises a teammate's alert and its cancel once each, and can be turned off", () => {
    mon.teamAlert(OTHER, sos(false));                                        // a cancel of one never heard
    mon.teamAlert(OTHER, sos(true)); mon.teamAlert(OTHER, sos(true));
    mon.teamAlert(OTHER, sos(false)); mon.teamAlert(OTHER, sos(false));
    expect(alerts()).toEqual(["team: 🆘 SOS / 911 from Valley", "team: Valley cancelled their SOS / 911 alert"]);
    mon.setRadioAlerts({ team: false }); out = [];
    mon.teamAlert(OTHER, sos(true, 2));
    expect(alerts()).toEqual([]);
    expect(validRadioAlerts({ team: "no" as any }).team).toBe(true);        // not a boolean: the default
  });
});

describe("keywords", () => {
  const bcast = (from: number, text: string, channel = 0) => ({ from, to: 0xffffffff, text, channel });
  beforeEach(() => { mon.setRadioAlerts({ keywords: ["storm", "help me", "ÉVAC"] }); out = []; });

  it("matches whole words and phrases in any case and language", () => {
    expect(keywordHit("Big STORM coming", ["storm"])).toBe("storm");
    expect(keywordHit("brainstorming session", ["storm"])).toBeUndefined();   // not part of another word
    expect(keywordHit("storm's here!", ["storm"])).toBe("storm");
    expect(keywordHit("please help me now", ["help me"])).toBe("help me");
    expect(keywordHit("évac now", ["ÉVAC"])).toBe("ÉVAC");
    expect(keywordHit("a.b", ["a.b"])).toBe("a.b");                           // punctuation is literal, not a pattern
    expect(keywordHit("axb", ["a.b"])).toBeUndefined();
    expect(keywordHit("anything", [])).toBeUndefined();
  });

  it("alerts on a keyword from anyone, saying where it was sent", () => {
    mon.message(bcast(OTHER, "Storm warning for the valley", 0));
    mon.message({ from: OTHER, to: ME, text: "can you help me?", channel: 0 });
    expect(alerts()).toEqual([
      "keyword: “storm” on channel 0 from Valley: Storm warning for the valley",
      "keyword: “help me” in a direct message from Valley: can you help me?"]);
  });

  it("finds keywords in a photo's caption, never in a team beacon", () => {
    mon.message(bcast(OTHER, "VI1:11um4ka:14:h:3p IMAGE storm clouds", 0));
    mon.message(bcast(OTHER, "#CAP:2:0f:-:-:storm", 0));
    expect(alerts()).toEqual(["keyword: “storm” on channel 0 from Valley: 📷 Photo: storm clouds"]);
  });

  it("uses the channel's name when it knows it", () => {
    const named = new AlertMonitor({ emit: (m) => out.push(m), now: () => now, db, myNode: () => ME, nodes: () => nodes.values(),
      node: (n) => nodes.get(n), listeningSince: () => listening, channelName: (i) => (i === 1 ? "Family" : undefined) });
    named.message(bcast(OTHER, "storm", 1));
    expect(alerts()).toEqual(["keyword: “storm” on Family from Valley: storm"]);
  });

  it("skips muted channels (not direct messages), your own messages, and messages without a keyword", () => {
    mon.setRadioAlerts({ mutedChannels: [0] });
    mon.message(bcast(OTHER, "storm on a muted channel", 0));
    mon.message(bcast(OTHER, "storm on channel 1", 1));
    mon.message({ from: OTHER, to: ME, text: "storm in a DM", channel: 0 });
    mon.message(bcast(ME, "I said storm", 1));
    mon.message(bcast(OTHER, "nothing to see", 1));
    expect(alerts()).toEqual(["keyword: “storm” on channel 1 from Valley: storm on channel 1",
      "keyword: “storm” in a direct message from Valley: storm in a DM"]);
  });

  it("alerts on every message of a channel set to, once each, not on reactions, beacons or your own", () => {
    mon.setRadioAlerts({ notifyChannels: [1] });
    mon.message(bcast(OTHER, "hello", 1));
    mon.message(bcast(OTHER, "a storm", 1));                        // the keyword alert is enough
    mon.message(bcast(OTHER, "hello there", 0));
    mon.message({ ...bcast(OTHER, "👍", 1), reaction: true });
    mon.message(bcast(OTHER, "#CAP:2:0f:-:-:hi", 1));
    mon.message(bcast(ME, "mine", 1));
    expect(alerts()).toEqual(["message: Valley on channel 1: hello", "keyword: “storm” on channel 1 from Valley: a storm"]);
    expect(out.filter((m) => m.type === "alert").map((m) => m.alert.channel)).toEqual([1, 1]);   // for the page to open
  });

  it("names a sender known by name only", () => {
    mon.setRadioAlerts({ notifyChannels: [1] });
    mon.message({ ...bcast(0, "hello", 1), fromName: "Greg" });
    mon.message({ ...bcast(0, "storm", 1), fromName: "Greg" });
    expect(alerts()).toEqual(["message: Greg on channel 1: hello", "keyword: “storm” on channel 1 from Greg: storm"]);
  });

  it("forgets a removed channel's setting; muted wins over every message", () => {
    expect(mon.setRadioAlerts({ mutedChannels: [1, 2], notifyChannels: [2, 3, 9] })).toMatchObject({ mutedChannels: [1, 2], notifyChannels: [3] });
    mon.channelRemoved(3); mon.channelRemoved(1); mon.channelRemoved(5);
    expect(mon.radioAlerts).toMatchObject({ mutedChannels: [2], notifyChannels: [] });
  });

  it("does not alert twice for a favorite's direct message that also has a keyword", () => {
    mon.message({ from: FAV, to: ME, text: "storm!", channel: 0 });
    expect(alerts()).toEqual(["message: Message from Ridge: storm!"]);
    mon.setSettings(FAV, { message: false });                     // favorite DM alerts off: the keyword still counts
    mon.message({ from: FAV, to: ME, text: "storm again", channel: 0 });
    expect(alerts()).toHaveLength(2);
    expect(alerts()[1]).toMatch(/^keyword: “storm” in a direct message from Ridge/);
  });
});

describe("radio alert settings", () => {
  it("defaults, validation and clamping", () => {
    expect(mon.snapshot().radioAlerts).toEqual(DEFAULT_RADIO_ALERTS);
    expect(validRadioAlerts({ radioMin: 0, channelPct: 500 })).toMatchObject({ radioMin: 1, channelPct: 90 });
    expect(validRadioAlerts({ radioMin: "abc" as any, channelPct: "" as any })).toMatchObject({ radioMin: 2, channelPct: 25 });
    expect(validRadioAlerts({ radio: "yes" as any })).toMatchObject({ radio: true });          // not a boolean: unchanged
    const many = Array.from({ length: 30 }, (_, i) => `word${i}`);
    const v = validRadioAlerts({ keywords: ["  storm  ", "storm", "", "x".repeat(60), "two   spaces", ...many], mutedChannels: [3, 1, 3, 9, -1, 1.5, "2" as any] });
    expect(v.keywords).toHaveLength(KEYWORD_LIMITS.count);
    expect(v.keywords.slice(0, 3)).toEqual(["storm", "x".repeat(KEYWORD_LIMITS.length), "two spaces"]);
    expect(v.mutedChannels).toEqual([1, 2, 3]);
  });

  it("saves them per radio, tells pages, and loads them after a restart", () => {
    mon.setRadioAlerts({ keywords: ["storm"], radioMin: 5 });
    expect(out.at(-1)).toEqual({ type: "radioAlerts", settings: { ...DEFAULT_RADIO_ALERTS, keywords: ["storm"], radioMin: 5 } });
    mon.setRadioAlerts({ channel: false });                         // a partial change keeps the rest
    expect(monitor().radioAlerts).toEqual({ ...DEFAULT_RADIO_ALERTS, keywords: ["storm"], radioMin: 5, channel: false });
    db.setMeta("alertRadio", "{not json");
    expect(monitor().radioAlerts).toEqual(DEFAULT_RADIO_ALERTS);   // a damaged entry falls back to the defaults
  });
});
