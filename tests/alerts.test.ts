import { beforeEach, describe, expect, it } from "vitest";
import { AlertMonitor, BATTERY_HYSTERESIS, POWERED, validSettings } from "../src/alerts.js";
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
});

describe("new nodes", () => {
  const NEW = 0xabcd, NEWBIE = { num: NEW, name: "Newbie", lastHeard: 0 };

  it("alerts once for a node heard for the first time, by name when it has one", () => {
    nodes.set(NEW, NEWBIE);
    mon.newNode(NEW);
    expect(alerts()).toEqual(["new: New node heard: Newbie (!0000abcd)"]);
    nodes.set(0xff, { num: 0xff, lastHeard: 0 });
    mon.newNode(0xff);                                     // no name yet: just its id
    expect(alerts()).toEqual(["new: New node heard: Newbie (!0000abcd)", "new: New node heard: !000000ff"]);
    expect(db.unseenAlerts().map((a) => [a.kind, a.num])).toEqual([["new", NEW], ["new", 0xff]]);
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

  it("is schema version 4", () => {
    expect(SCHEMA_VERSION).toBe(4);
    expect(Number((db.db.prepare("PRAGMA user_version").get() as any).user_version)).toBe(4);
  });
});
