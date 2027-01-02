// The map page in a simulated browser: it must boot, render server messages and react to controls without errors.
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { bootPage, type Page } from "./helpers/page.js";
import { mcoimgText } from "../src/mcoimg.js";

const ME = 0x11111111, A = 0x222222aa, B = 0x333333bb, BCAST = 0xffffffff;
let now = Date.now();
beforeEach(() => { now = Date.now(); }); // each test its own: the whole file takes a minute, and "5s ago" would be "1m ago" by the end
const snapshot = (extra: object = {}) => ({
  type: "snapshot", me: ME, link: { state: "connected", label: "ble test", attempt: 0, since: now },
  nodes: [
    { num: ME, name: "Me", lat: 47, lon: -122, lastHeard: now },
    { num: A, name: "Alpha", short: "AL", lat: 47.1, lon: -122.1, lastHeard: now, fav: true },
    { num: B, name: "Bravo", lat: 47.2, lon: -122.2, lastHeard: now - 3600e3 },
  ],
  packets: [{ type: "packet", time: now - 60e3, from: A, to: BCAST, relay: null, hops: 0, port: "POSITION_APP", snr: 5, mqtt: false }],
  messages: [{ type: "text", time: now - 30e3, from: A, to: BCAST, channel: 0, text: "hello <b>mesh</b>" }],
  links: [{ a: ME, b: A, count: 4, last: now - 60e3, snr: -9 }],
  pings: [{ time: now - 5e3, num: A, ok: true, rtt: 4200, route: [], routeBack: [], snrTowards: [6], snrBack: [2] }],
  neighbors: [{ reporter: A, time: now - 3600e3, interval: 10800, neighbors: [{ num: B, snr: -16.5 }] }],
  ...extra,
});
const until = async (ok: () => unknown, ms = 5000) => { const end = Date.now() + ms; while (!ok()) { if (Date.now() > end) throw new Error("timed out"); await new Promise((r) => setTimeout(r, 25)); } };
const text = (el: any) => el.textContent.replace(/\s+/g, " ").trim();

let page: Page | undefined;
afterEach(() => { page?.close(); page = undefined; });

describe("page colours", () => {
  it("defines every colour variable it uses, and none in terms of itself", () => {
    const css = readFileSync(new URL("../public/index.html", import.meta.url), "utf8").match(/<style>([\s\S]*?)<\/style>/)![1]!;
    const defs = [...css.matchAll(/(--[\w-]+):([^;}]+)/g)];
    for (const [, name, value] of defs) expect(value, name).not.toContain(`var(${name})`);
    const defined = new Set([...defs.map((d) => d[1]), "--tc", "--mc", "--bh", "--ah"]);   // the last four: set on each element (team, marker, badge, avatar colour)
    expect([...new Set([...css.matchAll(/var\((--[\w-]+)\)/g)].map((m) => m[1]))].filter((v) => !defined.has(v))).toEqual([]);
  });
});

describe("map page", () => {
  it("switches colour themes from the 🎨 menu, remembers the choice, and puts it on before the page draws", async () => {
    page = await bootPage();
    page.send(snapshot());
    await page.wait(50);
    const root = page.window.document.documentElement;
    expect(root.dataset.theme).toBeUndefined();                                         // Navy by default
    page.click(page.$("#themeBtn"));
    expect(page.$("#themes").classList.contains("show")).toBe(true);
    expect(page.$$("#themes [data-theme-id]").map((b: any) => [b.dataset.themeId, b.getAttribute("aria-checked")])).toEqual(
      [["", "true"], ["crimson", "false"], ["black", "false"], ["forest", "false"], ["slate", "false"]]);
    expect(text(page.$('#themes [data-theme-id="crimson"]'))).toBe("Dark red on blackBlack, with red accents");
    page.click(page.$('#themes [data-theme-id="crimson"]'));
    expect(root.dataset.theme).toBe("crimson");
    expect(page.window.localStorage.getItem("theme")).toBe("crimson");
    expect(page.$('#themes [data-theme-id="crimson"]').getAttribute("aria-checked")).toBe("true");
    page.window.document.dispatchEvent(new page.window.KeyboardEvent("keydown", { key: "Escape" }));
    expect(page.$("#themes").classList.contains("show")).toBe(false);
    page.click(page.$("#themeBtn")); page.click(page.$('#themes [data-theme-id=""]'));  // back to Navy
    expect(root.dataset.theme).toBeUndefined();
    expect(page.window.localStorage.getItem("theme")).toBeNull();
    page.click(page.$("#map"));                                                         // a click elsewhere closes it
    expect(page.$("#themes").classList.contains("show")).toBe(false);
    page.close();
    page = await bootPage({ localStorage: { theme: "forest" } });
    expect(page.window.document.documentElement.dataset.theme).toBe("forest");          // from the saved choice, at load
    expect(page.errors).toEqual([]);
  });

  it("boots and renders a snapshot with history", async () => {
    page = await bootPage();
    page.send(snapshot());
    await page.wait(400);
    expect(text(page.$("#status"))).toBe("Radio connected ble testRadio ▾⚙🎨"); // status text + the Radio, settings and theme buttons
    expect(page.$$("#nodes .row").length).toBe(3);
    expect(page.$$("#feed .row.hist").length).toBe(1);
    expect(page.$("#msgs .row").innerHTML).toContain("hello &lt;b&gt;mesh&lt;/b&gt;"); // escaped, not rendered
    expect(text(page.$("#nbcount"))).toBe("1");
    expect(page.errors).toEqual([]);
  });

  it("handles live traffic, neighbor reports and the node card", async () => {
    page = await bootPage();
    page.send(snapshot());
    page.send({ type: "packet", time: Date.now(), from: B, to: BCAST, relay: null, hops: 0, port: "TEXT_MESSAGE_APP", snr: -3, mqtt: false });
    page.send({ type: "packet", time: Date.now(), from: A, to: BCAST, relay: 0xbb, hops: 1, port: "TELEMETRY_APP", snr: 2.5, mqtt: false });
    page.send({ type: "neighbors", reporter: B, time: Date.now(), interval: 10800, neighbors: [{ num: A, snr: -2 }, { num: ME, snr: 8 }] });
    await page.wait(400);
    expect(page.$$("#feed .row").length).toBe(3);
    expect(text(page.$("#nbcount"))).toBe("2");

    page.click(page.$(`#nodes .row[data-n="${A}"]`));
    await page.wait(100);
    const card = text(page.$("#card"));
    expect(card).toContain("Hears directly: Bravo -16.5 dB");
    expect(card).toContain("Heard by: Bravo -2 dB");
    expect(card).toContain("4.2s round trip");

    page.click(page.$("#card [data-ping]"));
    expect(page.sent()).toContainEqual({ type: "ping", num: A });
    expect(page.errors).toEqual([]);
  });

  it("offers downloads in the legend", async () => {
    page = await bootPage();
    page.send(snapshot());
    await page.wait(50);
    const links = page.$$("#legend .dl a").map((a) => [text(a), a.getAttribute("href"), a.hasAttribute("download")]);
    expect(links).toEqual([
      ["nodes", "/api/export/nodes.csv", true], ["GPX", "/api/export/nodes.gpx", true], ["messages", "/api/export/messages.csv", true],
      ["packets", "/api/export/packets.csv", true], ["backup", "/api/export/history.db", true]]);
    expect(page.$('#legend .dl a[href$="history.db"]').title).toBe("A copy of this radio's whole history file (SQLite)");
    expect(page.errors).toEqual([]);
  });

  it("starts with the legend folded to its title, opens and folds it, and remembers that", async () => {
    page = await bootPage({ localStorage: { legendHidden: undefined } });
    page.send(snapshot());
    await page.wait(50);
    expect(text(page.$("#legend"))).toBe("Legend▸");                              // folded at first: it covers the map
    page.click(page.$("#legend [data-legend]"));
    expect(page.$("#legend .lt").getAttribute("aria-expanded")).toBe("true");
    expect(page.window.localStorage.getItem("legendHidden")).toBe("0");
    page.click(page.$("#legend [data-legend]"));
    expect(text(page.$("#legend"))).toBe("Legend▸");
    expect(page.$("#legend .dl")).toBeNull();
    expect(page.window.localStorage.getItem("legendHidden")).toBe("1");
    page.send({ type: "packet", time: now, from: A, to: BCAST, relay: null, hops: 0, port: "TEXT_MESSAGE_APP", mqtt: false });
    await page.wait(400);                                                     // counting packets doesn't bring it back
    expect(text(page.$("#legend"))).toBe("Legend▸");
    page.click(page.$("#legend [data-legend]"));
    expect(page.$("#legend .dl")).not.toBeNull();
    expect(page.window.localStorage.getItem("legendHidden")).toBe("0");
    expect(page.errors).toEqual([]);
  });

  it("colors links by signal quality when switched, and remembers the choice", async () => {
    page = await bootPage();
    page.send(snapshot());
    page.send({ type: "packet", time: Date.now(), from: B, to: BCAST, relay: null, hops: 0, port: "TEXT_MESSAGE_APP", snr: -3, mqtt: false });
    page.send({ type: "packet", time: Date.now(), from: A, to: BCAST, relay: 0xbb, hops: 1, port: "TELEMETRY_APP", snr: 2.5, mqtt: false });
    page.send({ type: "neighbors", reporter: B, time: Date.now(), interval: 10800, neighbors: [{ num: A, snr: -2 }, { num: ME, snr: 8 }] });
    await page.wait(400);

    const sel = page.$("#lm");
    sel.value = "signal";
    sel.dispatchEvent(new page.window.Event("change", { bubbles: true }));
    await page.wait(400);

    const links = page.evalInPage<Record<string, string>>(
      `Object.fromEntries([...links.values()].map(l=>[label(l.x)+'-'+label(l.y), l.line.options.color]))`);
    expect(links).toEqual({ "Me-AL": "#facc15", "Bravo-Me": "#4ade80", "AL-Bravo": "#8b98a8" }); // fair (-9), good (best 2.5), no reading
    const nb = page.evalInPage<string[]>(`nbLayer.getLayers().map(l=>l.options.color+(l.options.dashArray?' dotted':' solid')).sort()`);
    expect(nb).toEqual(["#4ade80 dotted", "#4ade80 solid"]); // A-B both directions (best -2), B-Me one direction (8)
    expect(text(page.$("#legend"))).toContain("good ≥ -7 dB");
    expect(page.window.localStorage.getItem("linkMode")).toBe("signal");

    // a fresh page starts in the remembered mode
    page.close();
    page = await bootPage({ localStorage: { linkMode: "signal" } });
    expect(page.$("#lm").value).toBe("signal");
    expect(page.errors).toEqual([]);
  });

  it("goes to the sign-in page when the server refuses it (access token changed or signed out)", async () => {
    page = await bootPage({ api: (url) => (url.pathname === "/api/status" ? { status: 401, body: { error: "Sign in first" } } : undefined) });
    page.evalInPage("goLogin=()=>{window.__wentToLogin=true}");
    page.send(snapshot());
    await page.wait(50);
    page.dropSocket();
    await page.wait(50);
    expect(page.fetched).toContain("/api/status");
    expect(page.window.__wentToLogin).toBe(true);
    expect(page.errors).toEqual([]);
  });

  it("stays on the page when the server is just restarting", async () => {
    page = await bootPage();                     // /api/status unavailable (404 here, or a network error)
    page.evalInPage("goLogin=()=>{window.__wentToLogin=true}");
    page.send(snapshot());
    await page.wait(50);
    page.dropSocket();
    await page.wait(50);
    expect(page.window.__wentToLogin).toBeUndefined();
    expect(page.errors).toEqual([]);
  });

  it("shows the radio going down and rebuilds (not duplicates) history after the page reconnects", async () => {
    page = await bootPage();
    page.send(snapshot());
    await page.wait(200);
    page.send({ type: "link", link: { state: "reconnecting", label: "ble test", attempt: 1, since: Date.now(), retryAt: Date.now() + 4000, error: "Connection to the radio was lost" } });
    await page.wait(50);
    expect(text(page.$("#status"))).toMatch(/Radio disconnected, retrying in \ds attempt 1/);
    expect(page.$("#send").disabled).toBe(true);

    page.dropSocket();
    await page.wait(2300); // page reconnects after 2s
    page.send(snapshot({ packets: [], messages: [], links: [], pings: [], neighbors: [] }));
    await page.wait(500);
    expect(page.$$("#feed .row").length).toBe(0);
    expect(page.$$("#msgs .row").length).toBe(0);
    expect(text(page.$("#nbcount"))).toBe("0");
    expect(page.$("#send").disabled).toBe(false);
    expect(page.errors).toEqual([]);
  });
});

// ---- timeline + node charts ----
const H = 3600e3;
function api(packets: any[], history?: any) {
  return (url: URL) => {
    if (url.pathname === "/api/histogram") {
      const from = +url.searchParams.get("from")!, to = +url.searchParams.get("to")!, bucket = +url.searchParams.get("bucket")!;
      return { body: { from, to, bucket, buckets: [{ t: to - 2 * H, count: 3 }, { t: to - H, count: 9 }] } };
    }
    if (url.pathname === "/api/packets") {
      const from = +url.searchParams.get("from")!, to = +url.searchParams.get("to")!;
      return { body: { from, to, truncated: false, packets: packets.filter((p) => p.time >= from && p.time <= to) } };
    }
    if (url.pathname.startsWith("/api/nodes/")) return history ?? { status: 500, body: { error: "database is busy" } };
  };
}
const pkt = (time: number, from: number, extra: object = {}) =>
  ({ type: "packet", time, from, to: BCAST, relay: null, hops: 0, port: "POSITION_APP", snr: 3, mqtt: false, ...extra });
const slide = (p: Page, v: number) => {
  const r = p.$("#tlRange"); r.value = String(v);
  r.dispatchEvent(new p.window.Event("input", { bubbles: true }));
  r.dispatchEvent(new p.window.Event("change", { bubbles: true }));
};
// links are undirected: name each by its two ends in alphabetical order
const linkNames = (p: Page) => p.evalInPage<string>("[...links.values()].map(l=>[label(l.x),label(l.y)].sort().join('-')).sort().join()");

describe("timeline", () => {
  it("starts live with activity bars", async () => {
    page = await bootPage({ api: api([]) });
    page.send(snapshot());
    await page.wait(100);
    expect(text(page.$("#tlTime"))).toBe("Live");
    expect(page.$("#tlLive").classList.contains("on")).toBe(true);
    expect(page.$$("#tlBars i").length).toBe(2);
    expect(page.fetched.some((u) => u.startsWith("/api/histogram?") && u.includes("bucket=900000"))).toBe(true);
    expect(page.errors).toEqual([]);
  });

  it("scrubbing shows the mesh as it was: earlier traffic and links, live packets held back", async () => {
    const t0 = Date.now();
    // just over 12 h ago: two packets heard directly from A; 2 h ago: one from B
    const packets = [pkt(t0 - 12 * H - 120e3, A, { snr: -9 }), pkt(t0 - 12 * H - 60e3, A, { port: "TELEMETRY_APP" }), pkt(t0 - 2 * H, B, { snr: 4 })];
    page = await bootPage({ api: api(packets) });
    page.send(snapshot());
    await page.wait(100);

    slide(page, 500); // 12 h back, just after A's two packets
    await page.wait(200);
    expect(page.fetched.some((u) => u.startsWith("/api/packets?from="))).toBe(true);
    expect(page.$("#timeline").classList.contains("hist")).toBe(true);
    expect(text(page.$("#tlTime"))).not.toBe("Live");
    expect(page.$$("#feed .row").length).toBe(2); // only packets before the viewed time
    expect(linkNames(page)).toBe("AL-Me");

    page.send(pkt(Date.now(), B, { port: "TEXT_MESSAGE_APP" })); // a live packet while viewing history
    await page.wait(50);
    expect(page.$$("#feed .row").length).toBe(2);

    slide(page, 950); // ~1.2 h back: B's packet is now in the past, A's links aged out of the 30 min window
    await page.wait(100);
    expect(page.$$("#feed .row").length).toBe(3);
    expect(linkNames(page)).toBe("");
    expect(page.errors).toEqual([]);
  });

  it("replays packets with their times, then returns to live with a fresh snapshot", async () => {
    const t0 = Date.now();
    page = await bootPage({ api: api([pkt(t0 - 60e3, A, { port: "TEXT_MESSAGE_APP" }), pkt(t0 - 30e3, B)]) });
    page.send(snapshot());
    await page.wait(100);
    slide(page, 999); // ~86 s before the end of the window
    await page.wait(150);
    const before = page.$$("#feed .row").length;
    page.click(page.$("#tlPlay")); // 60x: ~1.4 s to reach the end
    await page.wait(1100);
    expect(page.$("#tlPlay").textContent).toBe("⏸");
    const replayed = page.$$("#feed .row:not(.hist)");
    expect(replayed.length).toBe(2);
    expect(replayed[0].querySelector("time")).not.toBeNull(); // replayed rows show their time
    expect(page.$$("#feed .row").length).toBe(before + 2);

    await page.wait(800); // reached the end: back to live
    expect(text(page.$("#tlTime"))).toBe("Live");
    expect(page.sent()).toContainEqual({ type: "snapshot" });
    expect(page.errors).toEqual([]);
  });

  it("Live button leaves history right away", async () => {
    page = await bootPage({ api: api([pkt(Date.now() - 3 * H, A)]) });
    page.send(snapshot());
    await page.wait(100);
    slide(page, 600);
    await page.wait(150);
    page.click(page.$("#tlLive"));
    await page.wait(50);
    expect(text(page.$("#tlTime"))).toBe("Live");
    expect(page.$("#timeline").classList.contains("hist")).toBe(false);
    expect(page.sent()).toContainEqual({ type: "snapshot" });
    expect(page.errors).toEqual([]);
  });
});

describe("node history charts", () => {
  it("shows one small chart per metric with the latest value, and hover readouts", async () => {
    const t0 = Date.now();
    const history = { body: { num: A, hours: 24, since: t0 - 24 * H,
      telemetry: [{ time: t0 - 5 * H, num: A, battery: 90, voltage: 4.1, channelUtil: null }, { time: t0 - H, num: A, battery: 81, voltage: 3.95, channelUtil: null }],
      activity: [{ t: t0 - 5 * H, count: 4, snr: 6 }, { t: t0 - H, count: 2, snr: null }] } };
    page = await bootPage({ api: api([], history) });
    page.send(snapshot());
    await page.wait(100);
    page.click(page.$(`#nodes .row[data-n="${A}"]`));
    page.click(page.$('#card [data-tab="history"]'));
    await page.wait(150);
    expect(page.fetched).toContain(`/api/nodes/${A}/history?hours=24`);

    const rows = page.$$("#card .ch");
    expect(rows.map((r) => text(r.querySelector(".nm2")))).toEqual(
      ["Battery", "Voltage", "Signal to you direct, hourly avg", "Channel use", "Heard packets per hour"]);
    expect(text(rows[0].querySelector(".val"))).toMatch(/^81%/);
    expect(text(rows[1].querySelector(".val"))).toMatch(/^3\.95 V/);
    expect(text(rows[2].querySelector(".val"))).toMatch(/^6\.0 dB/);
    expect(text(rows[3])).toContain("no data in the last 24 h");
    expect(rows[4].querySelectorAll("rect")).toHaveLength(2);
    expect(rows[0].querySelector("svg").getAttribute("aria-label")).toBe("Battery: 2 readings, latest 81%");

    // hover at the far left -> earliest reading; leaving restores the latest
    const svg = rows[0].querySelector("svg");
    svg.dispatchEvent(new page.window.MouseEvent("mousemove", { bubbles: true, clientX: 0 }));
    expect(text(rows[0].querySelector(".val"))).toMatch(/^90%/);
    svg.dispatchEvent(new page.window.MouseEvent("mouseout", { bubbles: true, relatedTarget: page.$("#map") }));
    expect(text(rows[0].querySelector(".val"))).toMatch(/^81%/);

    page.click(page.$('#card [data-tab="info"]'));
    expect(page.$("#card [data-ping]")).not.toBeNull();
    expect(page.errors).toEqual([]);
  });

  describe("sensor charts", () => {
    const t0 = Date.now();
    const withSensors = (environment: any[]) => ({ body: { num: A, hours: 24, since: t0 - 24 * H,
      telemetry: [{ time: t0 - H, num: A, battery: 81, voltage: 3.95, channelUtil: null }], environment,
      activity: [{ t: t0 - H, count: 2, snr: 6 }] } });
    const open = async (history: any) => {
      page = await bootPage({ api: api([], history) });
      page.send(snapshot());
      await page.wait(100);
      page.click(page.$(`#nodes .row[data-n="${A}"]`));
      page.click(page.$('#card [data-tab="history"]'));
      await page.wait(150);
      const rows = page!.$$("#card .ch");
      return { names: rows.map((r) => text(r.querySelector(".nm2"))), val: (name: string) => text(rows.find((r) => text(r.querySelector(".nm2")).startsWith(name))!.querySelector(".val")) };
    };
    const readings = [
      { time: t0 - 5 * H, num: A, temperature: 18, humidity: 52, pressure: 1009.6, gasResistance: null },
      { time: t0 - H, num: A, temperature: 20, humidity: 47.4, pressure: 1011.2, gasResistance: 8.26 },
    ];

    it("adds temperature, humidity, pressure and gas charts for a node with sensors, in °F for a US browser", async () => {
      const { names, val } = await open(withSensors(readings));
      expect(names).toEqual(["Battery", "Voltage", "Temperature", "Humidity", "Pressure", "Gas resistance", "Signal to you direct, hourly avg", "Channel use", "Heard packets per hour"]);
      expect(val("Temperature")).toMatch(/^68\.0 °F/);   // 20 °C
      expect(val("Humidity")).toMatch(/^47%/);
      expect(val("Pressure")).toMatch(/^1011 hPa/);
      expect(val("Gas")).toMatch(/^8\.3 MΩ/);
      expect(page!.$$("#card .ch svg")[2].getAttribute("aria-label")).toBe("Temperature: 2 readings, latest 68.0 °F");
      expect(page!.errors).toEqual([]);
    });

    it("shows °C outside the US, and only the charts that have readings", async () => {
      page = await bootPage({ api: api([], withSensors([{ time: t0 - H, num: A, temperature: 20, humidity: null, pressure: null, gasResistance: null }])) });
      page.evalInPage("TEMP_F=false");
      page.send(snapshot());
      await page.wait(100);
      page.click(page.$(`#nodes .row[data-n="${A}"]`));
      page.click(page.$('#card [data-tab="history"]'));
      await page.wait(150);
      const rows = page.$$("#card .ch");
      expect(rows.map((r) => text(r.querySelector(".nm2")))).toEqual(["Battery", "Voltage", "Temperature", "Signal to you direct, hourly avg", "Channel use", "Heard packets per hour"]);
      expect(text(rows[2].querySelector(".val"))).toMatch(/^20\.0 °C/);
      expect(page.errors).toEqual([]);
    });

    it("adds no sensor charts for a node without sensors, or from an older server that sends none", async () => {
      expect((await open(withSensors([]))).names).toEqual(["Battery", "Voltage", "Signal to you direct, hourly avg", "Channel use", "Heard packets per hour"]);
      page!.close();
      const old = withSensors([]); delete (old.body as any).environment;
      expect((await open(old)).names).toHaveLength(5);
      expect(page!.errors).toEqual([]);
    });
  });

  it("explains when history can't be loaded", async () => {
    page = await bootPage({ api: api([]) }); // node history answers 500
    page.send(snapshot());
    await page.wait(100);
    page.click(page.$(`#nodes .row[data-n="${A}"]`));
    page.click(page.$('#card [data-tab="history"]'));
    await page.wait(150);
    expect(text(page.$("#card"))).toContain("Could not load history: database is busy");
    expect(page.errors).toEqual([]);
  });
});

describe("favorite alerts", () => {
  const alert = (id: number, kind: string, txt: string, num = A) => ({ id, time: Date.now(), num, kind, text: txt, seen: false });

  it("lists alerts missed while away, with the unread count in the tab title", async () => {
    page = await bootPage();
    page.send(snapshot({ alerts: [alert(1, "quiet", "Alpha has not been heard for 1 h"), alert(2, "battery", "Alpha battery is low: 12%")] }));
    await page.wait(100);
    expect(text(page.$("#acount"))).toBe("2");
    expect(page.window.document.title).toBe("(2) Meshtastic Watch");
    const rows = page.$$("#alerts .row").map((r) => [text(r.querySelector(".kind")), text(r.querySelector("span:not(.kind)"))]);
    expect(rows).toEqual([["Battery", "Alpha battery is low: 12%"], ["Quiet", "Alpha has not been heard for 1 h"]]); // newest first

    page.click(page.$("#seenBtn"));
    expect(page.sent()).toContainEqual({ type: "alertsSeen", upTo: 2 });
    expect(page.$$("#alerts .row").length).toBe(0);
    expect(page.window.document.title).toBe("Meshtastic Watch");
    expect(page.errors).toEqual([]);
  });

  it("shows a desktop notification for a live alert once allowed, and clicking it opens the node", async () => {
    page = await bootPage({ notification: "default" });
    page.send(snapshot());
    await page.wait(100);
    expect(page.$("#notifyBtn").hidden).toBe(false);
    page.click(page.$("#notifyBtn"));
    await page.wait(20);
    expect(page.$("#notifyBtn").hidden).toBe(true);

    page.send({ type: "alert", alert: alert(5, "message", "Message from Alpha: hi") });
    await page.wait(20);
    expect(page.notifications.length).toBe(1);
    expect(page.notifications[0]).toMatchObject({ body: "Message from Alpha: hi", tag: "message-" + A });
    expect(text(page.$("#acount"))).toBe("1");
    page.notifications[0].click();
    await page.wait(20);
    expect(page.$("#card").classList.contains("show")).toBe(true);
    expect(text(page.$("#card"))).toContain("Alpha");

    page.send({ type: "alertsSeen", upTo: 5 }); // marked read in another tab
    await page.wait(20);
    expect(page.$$("#alerts .row").length).toBe(0);
    expect(page.errors).toEqual([]);
  });

  it("works without the Notification API and when notifications are blocked", async () => {
    page = await bootPage({ notification: "unsupported" });
    page.send(snapshot());
    page.send({ type: "alert", alert: alert(1, "back", "Alpha is back") });
    await page.wait(50);
    expect(page.$("#notifyBtn").hidden).toBe(true);
    expect(page.$$("#alerts .row").length).toBe(1);
    page.close();
    page = await bootPage({ notification: "denied" });
    page.send(snapshot());
    await page.wait(50);
    expect(text(page.$("#notifyBtn"))).toBe("Notifications blocked");
    expect(page.errors).toEqual([]);
  });

  it("shows new-node alerts and lets the New nodes switch be turned off and on", async () => {
    page = await bootPage();
    page.send(snapshot({ newNodeAlerts: false }));
    await page.wait(50);
    const box = page.$("#newNodesBox");
    expect(box.checked).toBe(false);
    page.click(box);
    expect(page.sent()).toContainEqual({ type: "newNodeAlerts", on: true });

    page.send({ type: "newNodeAlerts", on: false });       // changed in another tab
    await page.wait(20);
    expect(box.checked).toBe(false);

    page.send({ type: "alert", alert: alert(1, "new", "New node heard: Alpha (!0000abcd)") });
    await page.wait(20);
    const row = page.$("#alerts .row");
    expect(text(row.querySelector(".kind"))).toBe("New");
    expect(text(row.querySelector("span:not(.kind)"))).toBe("New node heard: Alpha (!0000abcd)");
    expect(page.errors).toEqual([]);
  });

  it("edits the alerts about the radio and the mesh in the ⚙ panel", async () => {
    page = await bootPage();
    page.send(snapshot({ channels: [{ index: 0, role: "primary", named: false, name: "LongFast" }, { index: 1, role: "secondary", named: true, name: "Family" }],
      radioAlerts: { radio: true, radioMin: 5, channel: false, channelPct: 30, keywords: ["storm", "help me"], mutedChannels: [1] } }));
    await page.wait(50);
    const panel = page.$("#alertCfg");
    expect(panel.hidden).toBe(true);
    page.click(page.$("#alertCfgBtn"));
    expect(panel.hidden).toBe(false);
    expect(page.$("#alertCfgBtn").getAttribute("aria-expanded")).toBe("true");
    const v = (k: string) => panel.querySelector(`[data-ra="${k}"]`);
    expect([v("radio").checked, v("radioMin").value, v("channel").checked, v("channelPct").value, v("keywords").value])
      .toEqual([true, "5", false, "30", "storm, help me"]);
    const chs = [...panel.querySelectorAll("[data-rch]")].map((c: any) => [c.parentElement.firstChild.textContent.trim(), c.value]);
    expect(chs).toEqual([["LongFast", "normal"], ["Family", "mute"]]);

    v("keywords").value = "storm,  evacuate , ";
    panel.querySelector('[data-rch="1"]').value = "all";
    v("channel").checked = true;
    v("keywords").dispatchEvent(new page.window.Event("change", { bubbles: true }));
    expect(page.sent().filter((m: any) => m.type === "radioAlerts").at(-1)).toEqual({ type: "radioAlerts", settings: {
      radio: true, radioMin: 5, channel: true, channelPct: 30, team: true, keywords: ["storm", "evacuate"], mutedChannels: [], notifyChannels: [1] } });

    page.send({ type: "radioAlerts", settings: { radio: false, radioMin: 5, channel: true, channelPct: 30, keywords: ["storm"], mutedChannels: [] } });
    await page.wait(20);
    expect(v("radio").checked).toBe(false);                          // another tab's change shows up
    page.send({ type: "alert", alert: { id: 9, time: Date.now(), num: ME, kind: "keyword", text: "“storm” on LongFast from Alpha: storm", seen: false } });
    await page.wait(20);
    expect(text(page.$("#alerts .row .kind"))).toBe("Keyword");
    expect(page.errors).toEqual([]);
  });

  it("edits a favorite's alert settings on its card; non-favorites get a hint", async () => {
    page = await bootPage();
    page.send(snapshot({ alertDefaults: { quiet: true, quietMin: 60, back: true, battery: true, batteryPct: 20, message: true },
      alertSettings: [{ num: A, quiet: true, quietMin: 30, back: false, battery: true, batteryPct: 25, message: true }] }));
    await page.wait(100);
    page.click(page.$(`#nodes .row[data-n="${A}"]`)); // Alpha is a favorite
    const cfg = page.$("#card .alert-cfg");
    expect(cfg.querySelector('[data-al="quietMin"]').value).toBe("30");
    expect(cfg.querySelector('[data-al="back"]').checked).toBe(false);

    const pct = cfg.querySelector('[data-al="batteryPct"]');
    pct.value = "15";
    pct.dispatchEvent(new page.window.Event("change", { bubbles: true }));
    expect(page.sent()).toContainEqual({ type: "alertSettings", num: A,
      settings: { quiet: true, quietMin: 30, back: false, battery: true, batteryPct: 15, message: true } });

    page.send({ type: "alertSettings", num: A, settings: { quiet: false, quietMin: 30, back: false, battery: true, batteryPct: 15, message: true } });
    await page.wait(20);
    expect(page.$('#card [data-al="quiet"]').checked).toBe(false);

    page.click(page.$(`#nodes .row[data-n="${B}"]`)); // Bravo is not a favorite
    expect(text(page.$("#card .alert-cfg"))).toContain("Star this node to get alerts");
    expect(page.errors).toEqual([]);
  });
});

describe("message channel tabs", () => {
  const CH = [{ index: 0, name: "LongFast", role: "primary", named: false }, { index: 1, name: "Family", role: "secondary", named: true }];
  const msg = (from: number, to: number, channel: number, txt: string, extra: object = {}) =>
    ({ type: "text", time: Date.now(), from, to, channel, text: txt, ...extra });
  const tabs = (p: Page) => p.$$("#msgtabs button").map((b) => text(b));
  const clickTab = (p: Page, key: string) => p.click(p.$('#msgtabs [data-mt="' + key + '"]'));
  const rows = (p: Page) => p.$$("#msgs .row").map((r) => text(r));

  it("scrolls along the tabs when they don't fit: arrows, mouse wheel, and arrow keys between channels", async () => {
    page = await bootPage();
    const bar = page.$("#msgtabs"), L = page.$("#tabsL"), R = page.$("#tabsR"), W = page.window as any;
    let wide = 200;                                                                  // the simulated browser has no layout: give it one
    Object.defineProperty(bar, "clientWidth", { get: () => 200 }); Object.defineProperty(bar, "scrollWidth", { get: () => wide });
    page.send(snapshot({ channels: [...CH, { index: 2, name: "Hikers", role: "secondary", named: true }], messages: [] })); await page.wait(100);
    expect([L.hidden, R.hidden]).toEqual([true, true]);                              // all fit
    wide = 500;
    const wheel = (deltaY: number) => { const e = new W.WheelEvent("wheel", { deltaY, bubbles: true, cancelable: true }); bar.dispatchEvent(e); bar.dispatchEvent(new W.Event("scroll")); return e.defaultPrevented; };
    expect(wheel(120)).toBe(true);
    expect([bar.scrollLeft, L.hidden, R.hidden]).toEqual([120, false, false]);
    bar.scrollTo = undefined;                                                        // at once, not smoothly
    page.click(R); bar.dispatchEvent(new W.Event("scroll"));
    expect(bar.scrollLeft).toBe(260);
    bar.scrollLeft = 300; bar.dispatchEvent(new W.Event("scroll"));
    expect([L.hidden, R.hidden]).toEqual([false, true]);                             // at the end
    page.send(msg(A, BCAST, 1, "news")); await page.wait(50);
    expect(bar.scrollLeft).toBe(300);                                                // a new message leaves it where it is
    const key = (k: string) => page!.window.document.activeElement!.dispatchEvent(new W.KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true }));
    page.$('#msgtabs [data-mt="ch0"]').focus();
    key("ArrowRight"); expect(page.$("#msgtabs .on").dataset.mt).toBe("ch1");
    expect((page.window.document.activeElement as any).dataset.mt).toBe("ch1");
    key("ArrowLeft"); key("ArrowLeft"); expect(page.$("#msgtabs .on").dataset.mt).toBe("dm");  // round the end
    expect(page.errors).toEqual([]);
  });

  it("shows a tab per channel plus Direct, and files messages under the right tab", async () => {
    page = await bootPage();
    page.send(snapshot({ channels: CH, messages: [
      msg(A, BCAST, 0, "on longfast"), msg(B, BCAST, 1, "on family"), msg(A, ME, 0, "a dm for you"),
    ] }));
    await page.wait(100);
    expect(tabs(page)).toEqual(["LongFast", "Family", "Direct"]);
    expect(page.$("#msgtabs .on").dataset.mt).toBe("ch0");
    expect(rows(page)).toEqual([expect.stringContaining("on longfast")]);
    clickTab(page, "ch1");
    expect(rows(page)).toEqual([expect.stringContaining("on family")]);
    clickTab(page, "dm");
    expect(rows(page)).toEqual([expect.stringMatching(/AL → you.*a dm for you/)]); // labels use the short name
    expect(page.window.localStorage.getItem("msgTab")).toBe("dm");
    expect(page.errors).toEqual([]);
  });

  it("draws saved messages once, not once per message, and shows their times", async () => {
    page = await bootPage();
    page.window.eval("window.__draws=0;{const o=renderMsgs;window.renderMsgs=function(){__draws++;return o.apply(this,arguments)}}");
    const day = new Date(); day.setDate(day.getDate() - 3); day.setHours(9, 5, 0, 0);
    page.send(snapshot({ channels: CH, messages: [...Array.from({ length: 50 }, (_, i) => msg(A, BCAST, 0, `m${i}`)), msg(A, BCAST, 0, "older", { time: day.getTime() })] }));
    await page.wait(100);
    expect(page.window.eval("__draws")).toBeLessThan(5);
    expect(rows(page)).toHaveLength(51);
    const when = new Intl.DateTimeFormat([], { month: "short", day: "numeric" }).format(day) + " " + new Intl.DateTimeFormat([], { hour: "2-digit", minute: "2-digit" }).format(day);
    expect(text(page.$$("#msgs .row").find((r) => text(r).includes("older")).querySelector("time"))).toBe(when); // not today: the date comes first
    // A separator for each day; one in another year (early January: 3 days back is last year) also names the year
    const sameYear = day.getFullYear() === new Date().getFullYear();
    const dayName = new Intl.DateTimeFormat([], { weekday: "short", month: "short", day: "numeric", ...(sameYear ? {} : { year: "numeric" }) }).format(day);
    expect(page.$$("#msgs .day").map(text)).toEqual(["Today", dayName]);
    expect(page.errors).toEqual([]);
  });

  it("counts unread messages on other tabs and clears them when opened", async () => {
    page = await bootPage();
    page.send(snapshot({ channels: CH }));
    await page.wait(100);
    page.send(msg(B, BCAST, 1, "family news"));
    page.send(msg(B, BCAST, 1, "more news"));
    page.send(msg(A, BCAST, 0, "seen right away")); // on the open tab
    await page.wait(20);
    expect(tabs(page)).toEqual(["LongFast", "Family2", "Direct"]);
    clickTab(page, "ch1");
    expect(tabs(page)).toEqual(["LongFast", "Family", "Direct"]);
    expect(page.errors).toEqual([]);
  });

  it("draws a chat as the phone apps do: your bubbles on the right, others under their avatar, runs of one sender together", async () => {
    page = await bootPage();
    // 20 minutes ago, but never before midnight (the messages all stay today, under one separator)
    const midnight = new Date(); midnight.setHours(0, 0, 0, 0);
    const at = Math.max(Date.now() - 20 * 60e3, midnight.getTime() + 1000);
    page.send(snapshot({ channels: CH, messages: [
      msg(A, BCAST, 0, "one", { time: at }), msg(A, BCAST, 0, "two", { time: at + 30e3 }), msg(B, BCAST, 0, "three", { time: at + 60e3 }),
      msg(ME, BCAST, 0, "mine", { time: at + 90e3 }), msg(A, BCAST, 0, "much later", { time: at + 12 * 60e3 }),
      msg(0, BCAST, 0, "from the room", { time: at + 13 * 60e3, fromName: "Trail Crew" }),
    ] }));
    await page.wait(100);
    const rs = page.$$("#msgs .row.msg");
    expect(rs.map((r: any) => r.querySelector(".bub").textContent)).toEqual(["one", "two", "three", "mine", "much later", "from the room"]); // newest last
    expect(rs.map((r: any) => [r.classList.contains("mine"), r.classList.contains("cont")])).toEqual(
      [[false, false], [false, true], [false, false], [true, false], [false, false], [false, false]]);   // "two" joins "one"; 11 minutes on, a new run
    expect(rs.map((r: any) => r.querySelector(".av")?.textContent ?? null)).toEqual(["A", "A", "B", null, "A", "TC"]);  // no avatar on your own
    expect(text(rs[0].querySelector(".who"))).toBe("Alpha");                                           // the full name over the bubble
    expect(text(rs[0].querySelector(".meta"))).toMatch(/^\d/);                                         // its time under it
    const hue = page.$('#nodes .row[data-n="' + A + '"] .badge').style.getPropertyValue("--bh");
    expect(rs[0].style.getPropertyValue("--ah")).toBe(hue);                                           // the node's own colour, as on its badge
    let h = 2166136261n; for (const c of "Trail Crew") h = ((h ^ BigInt(c.charCodeAt(0))) * 16777619n) % 2n ** 32n;
    expect(rs[5].style.getPropertyValue("--ah")).toBe(String(h % 360n));                              // a room poster: the phone apps' name hue
    expect(page.window.eval("[avatarText('Media Relay North'),avatarText('🚗 Car'),avatarText('  ')]")).toEqual(["MR", "🚗", "?"]);
    expect(page.$$("#msgs .day").map(text)).toEqual(["Today"]);
    expect(page.errors).toEqual([]);
  });

  it("labels voice clips, photos and markers, and hides team beacons unless asked", async () => {
    page = await bootPage();
    page.send(snapshot({ channels: CH, messages: [
      msg(A, BCAST, 0, "VE3:1ps9wxb:0:5:5 on my way"),
      msg(B, BCAST, 0, "#TEL:HGr2AbmKcwDsZA"),
      msg(A, BCAST, 0, "m:47.6062,-122.3321|Rally point|"),
    ] }));
    await page.wait(100);
    expect(rows(page)).toEqual([expect.stringContaining("🎤 Voice message: on my way"), expect.stringContaining("📍 Map marker: Rally point")]); // oldest first, as chats read
    expect(text(page.$("#msgs .beacons"))).toBe("1 team beacon hidden · Show");
    page.click(page.$("#msgs [data-latlon]"));                   // a marker shows where it is
    expect(text(page.$(".leaflet-popup-content"))).toBe("📍 Map marker: Rally point");
    page.click(page.$("#msgs [data-beacons]"));
    expect(rows(page)).toHaveLength(3);
    expect(text(page.$("#msgs .beacons"))).toBe("Showing 1 team beacon · Hide them");
    expect(page.window.localStorage.getItem("showBeacons")).toBe("1");
    page.click(page.$("#msgs [data-beacons]"));
    page.send(msg(B, BCAST, 1, "#TEL:HGr2AbmKcwDsZA"));          // beacons don't count as unread
    page.send(msg(B, BCAST, 1, "VI1:11um4ka:14:h:3p IMAGE camp"));
    await page.wait(20);
    expect(tabs(page)).toEqual(["LongFast", "Family1", "Direct"]);
    expect(page.errors).toEqual([]);
  });

  const typeIn = (p: Page, v: string) => { const t = p.$("#txt"); t.value = v; t.dispatchEvent(new p.window.Event("input", { bubbles: true })); };

  it("loads older messages of the open channel, until there are no more", async () => {
    const asked: string[] = []; let fail = true;
    const old = (i: number) => msg(A, BCAST, 1, "old " + i, { mid: i, time: now - 900e3 + i });
    page = await bootPage({ api: (u) => {
      if (u.pathname !== "/api/messages") return undefined;
      asked.push(u.search);
      if (fail) return { status: 500, body: { error: "disk trouble" } };
      return { body: u.searchParams.get("id") === "10" ? { more: true, messages: [old(8), old(9), old(10)] } : { more: false, messages: [old(7)] } };
    } });
    page.send(snapshot({ channels: CH, historyPer: 2, messages: [msg(B, BCAST, 0, "only one", { mid: 30 }), old(10), old(11)] }));
    await page.wait(100);
    expect(page.$("#msgs [data-older]")).toBeNull();                       // all of this channel is here
    clickTab(page, "ch1");
    page.click(page.$("#msgs [data-older]"));
    expect(text(page.$("#msgs .older"))).toBe("Loading older messages…");
    await page.wait(30);
    expect(text(page.$("#msgs .older"))).toBe("Couldn't load them: disk troubleTry again");
    fail = false;
    page.click(page.$("#msgs [data-older]"));
    await page.wait(30);
    const bubs = () => page!.$$("#msgs .bub").map(text);
    expect(bubs()).toEqual(["old 8", "old 9", "old 10", "old 11"]);        // the one already here isn't doubled
    page.click(page.$("#msgs [data-older]"));
    await page.wait(30);
    expect(bubs()).toEqual(["old 7", "old 8", "old 9", "old 10", "old 11"]);
    expect(page.$("#msgs [data-older]")).toBeNull();
    expect(asked.map((q) => new URLSearchParams(q)).map((q) => [q.get("channel"), q.get("id")])).toEqual([["1", "10"], ["1", "10"], ["1", "8"]]);
    expect(page.errors).toEqual([]);
  });

  it("loads more by itself when scrolled to the top, and keeps the place", async () => {
    page = await bootPage({ api: (u) => u.pathname === "/api/messages" ? { body: { more: false, messages: [msg(A, BCAST, 0, "older", { mid: 1, time: now - 900e3 })] } } : undefined });
    const el = page.$("#msgs");
    Object.defineProperty(el, "clientHeight", { get: () => 300 }); Object.defineProperty(el, "scrollHeight", { get: () => 1000 + 50 * page!.$$("#msgs .row").length });
    page.send(snapshot({ channels: CH, historyPer: 1, messages: [msg(A, BCAST, 0, "newer", { mid: 2 })] }));
    await page.wait(50);
    el.scrollTop = 20; el.dispatchEvent(new page.window.Event("scroll"));
    await page.wait(50);
    expect(page.$$("#msgs .bub").map(text)).toEqual(["older", "newer"]);
    expect(el.scrollTop).toBe(70);                                          // what was being read stays put
    expect(page.errors).toEqual([]);
  });

  it("sets a channel's alerts with the bell, and keeps a muted one out of the unread count", async () => {
    page = await bootPage({ notification: "granted" });
    const ra = (extra: object) => ({ radio: true, radioMin: 2, channel: true, channelPct: 25, keywords: [], mutedChannels: [], notifyChannels: [], team: true, ...extra });
    page.send(snapshot({ channels: CH, radioAlerts: ra({}) }));
    await page.wait(50);
    const bell = page.$("#bellBtn"), menu = page.$("#bellMenu");
    expect(bell.title).toBe("Alerts on LongFast: normal");
    clickTab(page, "ch1");
    page.click(bell);
    expect(page.$$("#bellMenu [aria-checked=true]").map((b) => b.dataset.bell)).toEqual(["normal"]);
    page.click(page.$('[data-bell="mute"]'));
    expect(menu.hidden).toBe(true);
    expect(page.sent().at(-1)).toEqual({ type: "radioAlerts", settings: { mutedChannels: [1], notifyChannels: [] } });
    page.send({ type: "radioAlerts", settings: ra({ mutedChannels: [1] }) });
    expect([bell.textContent, bell.title]).toEqual(["🔕", "Alerts on Family: muted"]);
    page.click(bell); page.click(page.$('[data-bell="all"]'));
    expect(page.sent().at(-1)).toEqual({ type: "radioAlerts", settings: { mutedChannels: [], notifyChannels: [1] } });

    clickTab(page, "ch0");
    page.send(msg(B, BCAST, 1, "on the muted one"));
    expect(page.$('#msgtabs [data-mt="ch1"] .badge').classList.contains("quiet")).toBe(true);
    page.evalInPage("showSide('alerts')");
    expect(page.$("#mcount").textContent).toBe("");                         // not in the total
    page.send({ type: "radioAlerts", settings: ra({ notifyChannels: [1] }) });
    expect(page.$("#mcount").textContent).toBe("1");

    // Its alert: one desktop notification per channel, which opens the channel
    page.send({ type: "alert", alert: { id: 5, time: now, num: B, kind: "message", text: "Bravo on Family: hi", seen: false, channel: 1 } });
    expect(page.notifications.at(-1)).toMatchObject({ body: "Bravo on Family: hi", tag: "ch1" });
    page.notifications.at(-1)!.click();
    expect([page.$("#msgtabs .on").dataset.mt, page.$("#msgBox").classList.contains("off")]).toEqual(["ch1", false]);
    clickTab(page, "ch0");
    page.click(page.$("#alerts .row"));
    expect(page.$("#msgtabs .on").dataset.mt).toBe("ch1");
    clickTab(page, "dm");
    expect(bell.hidden).toBe(true);
    expect(page.errors).toEqual([]);
  });

  it("doesn't pop up an alert for the channel being looked at", async () => {
    page = await bootPage({ notification: "granted" });
    page.send(snapshot({ channels: CH }));
    await page.wait(50);
    page.window.document.hasFocus = () => true;
    const alert = (channel: number) => page!.send({ type: "alert", alert: { id: channel + 1, time: now, num: B, kind: "message", text: "hi", seen: false, channel } });
    alert(0);
    expect([page.notifications.length, page.$$("#alerts .row").length]).toEqual([0, 1]);   // still listed
    alert(1);
    expect(page.notifications).toHaveLength(1);
  });

  it("suggests names after an @, and puts one in as the phone apps write it", async () => {
    page = await bootPage();
    const snap = (kind: string) => snapshot({ kind, channels: CH, messages: [msg(0, BCAST, 0, "hi", { mid: 1, fromName: "Zed [x]" }), msg(0, BCAST, 0, "hi", { mid: 2, fromName: "Big Greg" })] });
    page.send(snap("meshcore"));
    await page.wait(50);
    const box = page.$("#txt"), key = (k: string) => { const e = new page!.window.KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true }); box.dispatchEvent(e); return e.defaultPrevented; };
    const names = () => (page!.$("#atList")?.hidden ?? true) ? null : page!.$$("#atList .hopt span").map(text);
    typeIn(page, "mail me@");
    expect(names()).toBeNull();                                             // an address, not a mention
    typeIn(page, "hey @");
    expect(names()).toEqual(["Big Greg", "Alpha", "Bravo"]);                // who wrote here first, then the latest heard; not you
    typeIn(page, "hey @gr");
    expect(names()).toEqual(["Big Greg"]);                                  // any word of the name
    expect(key("Enter")).toBe(true);
    expect([box.value, names()]).toEqual(["hey @[Big Greg] ", null]);
    expect(page.sent().filter((m) => m.type === "send")).toEqual([]);
    typeIn(page, "@"); key("ArrowDown"); key("Tab");
    expect(box.value).toBe("@[Alpha] ");
    typeIn(page, "@b"); key("Escape");
    expect([box.value, names()]).toEqual(["@b", null]);
    expect(key("Enter")).toBe(false);                                       // the list is closed: Enter sends again
    typeIn(page, "at @ 6"); expect(names()).toBeNull();
    box.value = "ask @al about it"; box.setSelectionRange(7, 7); box.dispatchEvent(new page.window.Event("input", { bubbles: true }));
    page.click(page.$("#atList .hopt"));
    expect([box.value, box.selectionStart]).toEqual(["ask @[Alpha] about it", 13]);
    page.send(snap("meshtastic"));
    await page.wait(20);
    typeIn(page, "@brav"); key("Enter");
    expect([box.value, names()]).toEqual(["@Bravo ", null]);
    page.click(page.$('#nodes .row[data-n="' + B + '"]'));                  // to one person: no list
    typeIn(page, "@"); expect(names()).toBeNull();
    expect(page.errors).toEqual([]);
  });

  it("shows a MeshCore mention as @Name, yours lit", async () => {
    page = await bootPage();
    page.send(snapshot({ channels: CH, messages: [msg(A, BCAST, 0, "ask @[<Greg>] or @[Me] at https://x.org/@[a", { mid: 1 })] }));
    await page.wait(50);
    expect(text(page.$("#msgs .bub"))).toBe("ask @<Greg> or @Me at https://x.org/@[a");
    expect(page.$$("#msgs .at").map((a) => [text(a), a.classList.contains("me")])).toEqual([["@<Greg>", false], ["@Me", true]]);
  });

  it("shows distances in miles or kilometres, as picked", async () => {
    page = await bootPage({ localStorage: { units: undefined } });          // a US browser: miles
    page.send(snapshot());
    await page.wait(50);
    const f = (code: string) => page!.evalInPage(code);
    expect(f("[fmtDist(0),fmtDist(0.1),fmtDist(5),fmtDist(100),fmtDist(null),fmtMetres(100),fmtSpeed(10)]")).toEqual(["0 ft", "330 ft", "3.1 mi", "62 mi", null, "328 ft", "22 mph"]);
    const dist = () => text(page!.$('#nodes .row[data-n="' + A + '"] .stats'));
    expect(dist()).toContain("8.4 mi");
    page.click(page.$("#setBtn"));
    const sel = page.$("#unitSel");
    expect(sel.value).toBe("mi");
    sel.value = "km"; sel.dispatchEvent(new page.window.Event("change", { bubbles: true }));
    await page.wait(50);
    expect(dist()).toContain("13 km");
    expect(page.window.localStorage.getItem("units")).toBe("km");
    expect(f("[fmtDist(5),fmtMetres(100),fmtSpeed(10)]")).toEqual(["5.0 km", "100 m", "36 km/h"]);
    expect(page.errors).toEqual([]);
  });

  it("keeps a draft for each channel and person", async () => {
    page = await bootPage();
    page.send(snapshot({ channels: CH, messages: [msg(A, ME, 0, "from alpha", { mid: 1 })] }));
    await page.wait(100);
    const box = page.$("#txt");
    typeIn(page, "for longfast");
    clickTab(page, "ch1");
    expect(box.value).toBe("");
    expect(page.$('#msgtabs [data-mt="ch0"] .dmark').title).toBe("Unsent draft");
    typeIn(page, "for family");
    page.click(page.$('#nodes .row[data-n="' + B + '"]'));                  // a person picked: their own draft
    expect(box.value).toBe("");
    typeIn(page, "for bravo");
    page.click(page.$('#nodes .row[data-n="' + ME + '"]'));                 // nobody picked: back to the channel
    expect(box.value).toBe("for family");
    expect(page.$('#msgtabs [data-mt="dm"] .dmark').title).toBe("Unsent draft to Bravo");
    clickTab(page, "ch0");
    expect(box.value).toBe("for longfast");
    page.click(page.$("#send"));
    expect(page.sent().filter((m) => m.type === "send")).toEqual([{ type: "send", text: "for longfast", channel: 0 }]);
    clickTab(page, "ch1"); clickTab(page, "ch0");
    expect(box.value).toBe("");                                             // sent: no draft left
    // A removed channel's draft isn't left for the next channel in its place
    page.send({ type: "channelRemoved", index: 1 });
    clickTab(page, "ch1");
    expect(box.value).toBe("");
    expect(page.errors).toEqual([]);
  });

  it("doesn't turn a half-typed direct message to someone else who writes meanwhile", async () => {
    page = await bootPage();
    page.send(snapshot({ channels: CH, messages: [msg(A, ME, 0, "from alpha", { mid: 1 })] }));
    await page.wait(100);
    clickTab(page, "dm");
    typeIn(page, "dear alpha");
    page.send(msg(B, ME, 0, "bravo here", { mid: 2 }));
    await page.wait(20);
    expect(page.$("#txt").value).toBe("dear alpha");
    clickTab(page, "ch0"); clickTab(page, "dm");
    expect(page.$("#txt").value).toBe("dear alpha");                        // and it's still there on coming back
    page.click(page.$("#send"));
    expect(page.sent().at(-1)).toEqual({ type: "send", text: "dear alpha", to: A });
    page.send(msg(B, ME, 0, "bravo again", { mid: 3 }));
    await page.wait(20);
    expect(page.$("#txt").placeholder).toMatch(/^Reply to Bravo/);          // nothing typed: whoever wrote last
    typeIn(page, "dear bravo"); page.click(page.$("#send"));
    expect(page.sent().at(-1)).toEqual({ type: "send", text: "dear bravo", to: B });
    expect(page.errors).toEqual([]);
  });

  it("marks where the new messages start, and goes back to the newest from further up", async () => {
    page = await bootPage({ localStorage: { msgTab: "ch1", msgRead: JSON.stringify({ ch0: now - 60e3, ch1: now }) } });
    const el = page.$("#msgs"); let high = 0;
    Object.defineProperty(el, "clientHeight", { get: () => 300 }); Object.defineProperty(el, "scrollHeight", { get: () => high });
    page.send(snapshot({ channels: CH, messages: [
      msg(A, BCAST, 0, "read", { mid: 1, time: now - 90e3 }), msg(ME, BCAST, 0, "mine", { mid: 2, time: now - 50e3 }), msg(A, BCAST, 0, "unread", { mid: 3, time: now - 40e3 }),
    ] }));
    await page.wait(50);
    expect(page.$("#msgtabs .on").dataset.mt).toBe("ch1");                  // the channel that was open last
    expect(tabs(page)).toEqual(["LongFast1", "Family", "Direct"]);
    clickTab(page, "ch0");
    const after = () => text(page!.$("#msgs .newline")?.nextElementSibling);
    expect(page.$$("#msgs .newline").map(text)).toEqual(["New messages"]);
    expect(after()).toMatch(/unread/);                                      // above the first unread one from someone else
    page.send(msg(A, BCAST, 0, "live", { mid: 4 }));
    expect(after()).toMatch(/unread/);                                      // stays there while you read
    clickTab(page, "ch1"); clickTab(page, "ch0");
    expect(page.$("#msgs .newline")).toBeNull();                            // all read

    const b = page.$("#toNew");
    expect(b.hidden).toBe(true);
    high = 2000; el.scrollTop = 500; el.dispatchEvent(new page.window.Event("scroll"));
    expect([b.hidden, b.textContent]).toEqual([false, "↓ Newest"]);
    page.send(msg(A, BCAST, 0, "below one", { mid: 5 })); page.send(msg(A, BCAST, 0, "below two", { mid: 6 }));
    expect(b.textContent).toBe("↓ 2 new");
    expect(el.scrollTop).toBe(500);
    expect(after()).toMatch(/below one/);
    page.click(b);
    expect([el.scrollTop, b.hidden]).toEqual([2000, true]);
    page.send(msg(ME, BCAST, 0, "answer", { mid: 7 }));
    expect(page.$("#msgs .newline")).toBeNull();                            // you answered
    expect(page.errors).toEqual([]);
  });

  it("copies a message's text, with or without the clipboard API", async () => {
    page = await bootPage();
    page.send(snapshot({ channels: CH, messages: [msg(A, BCAST, 0, "meet <here>\nat 6", { mid: 1 })] }));
    await page.wait(50);
    const W = page.window; let got = "";
    Object.defineProperty(W.navigator, "clipboard", { configurable: true, value: { writeText: async (t: string) => { got = t; } } });
    page.click(page.$('#msgs [data-copy="1"]')); await page.wait(10);
    expect(got).toBe("meet <here>\nat 6");
    expect(text(page.$("#status"))).toContain("Message copied");
    Object.defineProperty(W.navigator, "clipboard", { configurable: true, value: undefined });   // http from another device
    got = ""; W.document.execCommand = () => { got = W.document.activeElement.value; return true; };
    page.click(page.$('#msgs [data-copy="1"]'));
    expect(got).toBe("meet <here>\nat 6");
    W.document.execCommand = () => false;
    page.click(page.$('#msgs [data-copy="1"]'));
    expect(text(page.$("#status"))).toContain("didn't allow copying");
    expect(page.$$("body > textarea")).toHaveLength(0);
    expect(page.errors).toEqual([]);
  });

  it("sends to the open channel, shows own messages with delivery status", async () => {
    page = await bootPage();
    page.send(snapshot({ channels: CH }));
    await page.wait(100);
    clickTab(page, "ch1");
    expect(page.$("#txt").placeholder).toBe("Message Family…");
    page.$("#txt").value = "dinner at 6";
    page.click(page.$("#send"));
    expect(page.sent()).toContainEqual({ type: "send", text: "dinner at 6", channel: 1 });

    page.send(msg(ME, BCAST, 1, "dinner at 6", { id: 901 })); // the radio echoes it back
    await page.wait(20);
    expect(rows(page).at(-1)).toMatch(/You.*dinner at 6.*…/); // "…" = sending, under the newest message
    page.send({ type: "textStatus", id: 901, ok: true });
    await page.wait(20);
    expect(rows(page).at(-1)).toContain("✓ heard");                   // Meshtastic: only "sent" once another node passed it on
    expect(page.$("#msgs .row.mine")).not.toBeNull();
    expect(page.errors).toEqual([]);
  });

  it("counts the bytes left as you type, and won't send a message the radio can't", async () => {
    page = await bootPage();
    page.send(snapshot({ channels: CH, kind: "meshcore", caps: { traffic: true, text: { maxBytes: 160, prefix: true } } }));
    await page.wait(100);
    const type = (v: string) => { page!.$("#txt").value = v; page!.$("#txt").dispatchEvent(new page!.window.Event("input")); };
    const room = page.$("#room");
    expect(room.textContent).toBe("");                                   // nothing typed
    type("hi 😀");                                                       // emoji: 4 bytes
    expect(room.textContent).toBe("7 / 156");                            // 160 minus "Me: "
    expect(page.$("#longNote").hidden).toBe(true);
    type("x".repeat(81));
    expect(page.$("#longNote").hidden).toBe(false);                     // long: a note that it reaches less far
    expect(text(page.$("#longNote"))).toMatch(/^Long message \(81 bytes\): .*Under about 80 bytes/);
    type("x".repeat(150));
    expect(room.className).toBe("warn");
    type("x".repeat(157));
    expect(room.className).toBe("over");
    expect(page.$("#longNote").hidden).toBe(true);                      // too long says so itself
    expect(room.title).toMatch(/^Too long: 1 byte over/);
    expect(page.$("#send").disabled).toBe(true);
    page.click(page.$("#send"));
    expect(page.sent().filter((m: any) => m.type === "send")).toEqual([]);
    type("x".repeat(156));
    expect(page.$("#send").disabled).toBe(false);

    page.click(page.$('#nodes .row[data-n="' + A + '"]'));               // a direct message: no name in front
    type("hello");
    expect(room.textContent).toBe("5 / 160");
    page.click(page.$("#send"));
    expect(room.textContent).toBe("");                                   // cleared with the box
    expect(page.errors).toEqual([]);
  });

  it("notes that a busy mesh may miss some when several go out quickly", async () => {
    page = await bootPage();
    page.send(snapshot({ channels: CH }));
    await page.wait(100);
    for (const t of ["one", "two"]) { page.$("#txt").value = t; page.click(page.$("#send")); }
    expect(page.$("#pace").hidden).toBe(true);
    page.$("#txt").value = "three"; page.click(page.$("#send"));
    expect(page.$("#pace").hidden).toBe(false);
    expect(page.$("#pace").textContent).toMatch(/one at a time as airtime allows/);
    expect(page.errors).toEqual([]);
  });

  it("sends a direct message to the selected node, switches to Direct, and shows failures", async () => {
    page = await bootPage();
    page.send(snapshot({ channels: CH }));
    await page.wait(100);
    clickTab(page, "dm");
    expect(page.$("#send").disabled).toBe(true); // nobody selected
    expect(page.$("#txt").placeholder).toBe("Click a node to send it a direct message");
    clickTab(page, "ch0");

    page.click(page.$('#nodes .row[data-n="' + A + '"]'));
    expect(page.$("#txt").placeholder).toMatch(/^Direct message to AL/);
    page.$("#txt").value = "you there?";
    page.click(page.$("#send"));
    expect(page.sent()).toContainEqual({ type: "send", text: "you there?", to: A });
    expect(page.$("#msgtabs .on").dataset.mt).toBe("dm");

    page.send(msg(ME, A, 0, "you there?", { id: 902 }));
    page.send({ type: "textStatus", id: 902, ok: false, error: "No response after retries" });
    await page.wait(20);
    expect(rows(page).at(-1)).toMatch(/You → AL.*you there\?.*✕ No response after retries/);
    expect(page.errors).toEqual([]);
  });

  it("replies on the Direct tab without selecting a node first, and clicking a message picks who to reply to", async () => {
    page = await bootPage();
    page.send(snapshot({ channels: CH, messages: [msg(B, ME, 0, "from bravo"), msg(A, ME, 0, "from alpha, latest")] }));
    await page.wait(100);
    clickTab(page, "dm");
    expect(page.$("#send").disabled).toBe(false);
    expect(page.$("#txt").placeholder).toMatch(/^Reply to AL/); // the last person who messaged
    page.$("#txt").value = "got it";
    page.click(page.$("#send"));
    expect(page.sent()).toContainEqual({ type: "send", text: "got it", to: A });

    page.click(page.$('#msgs .row[data-peer="' + B + '"]'));      // pick Bravo's conversation
    expect(page.$("#txt").placeholder).toMatch(/^Direct message to Bravo/);
    expect(page.$('#msgs .row[data-peer="' + B + '"]').classList.contains("to")).toBe(true);
    page.$("#txt").value = "hi bravo";
    page.click(page.$("#send"));
    expect(page.sent()).toContainEqual({ type: "send", text: "hi bravo", to: B });
    expect(page.errors).toEqual([]);
  });

  it("replies to a message where it was, quotes what a reply answers, and gathers reactions under it", async () => {
    page = await bootPage();
    const q = (from: number, txt: string) => ({ from, text: txt });
    page.send(snapshot({ channels: CH, messages: [
      msg(A, BCAST, 1, "Trail is muddy", { mid: 10 }),
      msg(B, BCAST, 1, "how muddy?", { mid: 11, replyTo: 10, quote: q(A, "Trail is muddy") }),
      msg(B, BCAST, 1, "👍", { mid: 12, replyTo: 10, reaction: true, quote: q(A, "Trail is muddy") }),
      msg(ME, BCAST, 1, "👍", { mid: 13, replyTo: 10, reaction: true, quote: q(A, "Trail is muddy") }),
      msg(A, BCAST, 1, "😂", { mid: 14, replyTo: 3, reaction: true, quote: q(ME, "a joke from last week") }),
      msg(A, ME, 0, "psst", { mid: 20 }),
    ] }));
    await page.wait(100);
    clickTab(page, "ch1");
    expect(tabs(page)).toEqual(["LongFast", "Family", "Direct"]);                  // reactions aren't unread messages
    expect(rows(page)).toEqual([
      expect.stringMatching(/Alpha.*Trail is muddy.*👍 2$/),                         // full name over the bubble; two reactions under it
      expect.stringMatching(/Bravo↩ AL: Trail is muddyhow muddy\?/),
      expect.stringMatching(/^.*AL reacted 😂 to “a joke from last week”/),           // its message isn't shown: a row of its own
    ]);
    expect(page.$('#msgs .row[data-mid="10"] .rx').title).toBe("Bravo, You");
    page.click(page.$('#msgs .row[data-mid="11"] .quote'));
    expect(page.$('#msgs .row[data-mid="10"]').classList.contains("flash")).toBe(true);

    // Reply: a bar says to what; Esc cancels; sending goes with the message's mid
    page.click(page.$('#msgs [data-reply="10"]'));
    expect(text(page.$("#replyBar"))).toMatch(/^Replying to AL: Trail is muddy/);
    expect(page.$("#txt").placeholder).toMatch(/^Reply to AL…/);
    page.$("#txt").dispatchEvent(new page.window.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    expect(page.$("#replyBar").hidden).toBe(true);
    expect(page.$("#txt").placeholder).toBe("Message Family…");
    page.click(page.$('#msgs [data-reply="10"]'));
    page.$("#txt").value = "very";
    page.click(page.$("#send"));
    expect(page.sent().at(-1)).toEqual({ type: "send", text: "very", replyTo: 10 });
    expect(page.$("#replyBar").hidden).toBe(true);

    // React: pick from a few
    page.click(page.$('#msgs [data-react="11"]'));
    expect(page.$$('#msgs .row[data-mid="11"] .picker button').map((b) => text(b))).toEqual(["👍", "❤️", "😂", "😮", "😢", "🙏"]);
    page.click(page.$('#msgs .picker [data-emoji="❤️"]'));
    expect(page.sent().at(-1)).toEqual({ type: "send", text: "❤️", replyTo: 11, reaction: true });
    expect(page.$("#msgs .picker")).toBeNull();

    // A reply to a direct message: switching tabs cancels it; Reply doesn't send anything by itself
    clickTab(page, "dm");
    page.click(page.$('#msgs [data-reply="20"]'));
    clickTab(page, "ch0");
    expect(page.$("#replyBar").hidden).toBe(true);
    clickTab(page, "dm");
    page.click(page.$('#msgs [data-reply="20"]'));
    expect(page.sent().filter((m) => m.type === "send")).toHaveLength(2);
    page.$("#txt").value = "what?";
    page.click(page.$("#send"));
    expect(page.sent().at(-1)).toEqual({ type: "send", text: "what?", replyTo: 20 });
    page.send(msg(B, BCAST, 1, "🙏", { mid: 15, replyTo: 11, reaction: true, quote: q(B, "how muddy?") }));
    page.send(msg(B, BCAST, 1, "🙏", { mid: 15, replyTo: 11, reaction: true, quote: q(B, "how muddy?") })); // shown once
    await page.wait(20);
    clickTab(page, "ch1");
    expect(text(page.$('#msgs .row[data-mid="11"] .rxs'))).toBe("🙏");
    expect(page.errors).toEqual([]);
  });

  it("names the channel tabs from the live channel list and keeps messages from unknown channels", async () => {
    page = await bootPage();
    page.send(snapshot({ channels: [], messages: [msg(A, BCAST, 3, "old channel")] }));
    await page.wait(100);
    expect(tabs(page)).toEqual(["Channel 3", "Direct"]);
    page.send({ type: "channels", channels: CH });
    await page.wait(20);
    expect(tabs(page)).toEqual(["LongFast", "Family", "Channel 3", "Direct"]);
    expect(page.errors).toEqual([]);
  });
});

describe("media", () => {
  const CH = [{ index: 0, name: "LongFast", role: "primary", named: false }, { index: 4, name: "#mediamesh", role: "secondary", named: true }];
  const SID = "1a2b3c4d", PHOTO = `VI1:${parseInt(SID, 16).toString(36)}:14:3:64 IMAGE camp`;
  const msg = (from: number, channel: number, txt: string, mid: number) => ({ type: "text", time: now - 60e3 + mid, from, to: BCAST, channel, text: txt, mid });
  const b64 = (b: number[]) => Buffer.from(b).toString("base64");
  // [2][thumbnail length 3][thumbnail: 7 7 7][photo: 9 9]
  const clipApi = (answers: { have: number; complete: boolean; data: number[] }[]) => (url: URL) => {
    if (url.pathname === `/api/media/${SID}`) { const a = answers.length > 1 ? answers.shift()! : answers[0]!; return { body: { sid: SID, kind: "photo", pieces: 3, ...a, data: b64(a.data) } }; }
    if (url.pathname === "/api/media") return { body: { truncated: false, messages: [
      { time: now - 10e3, from: A, to: BCAST, channel: 4, text: PHOTO, mid: 12, kind: "photo", label: "📷 Photo: camp", clip: { sid: SID, pieces: 3, have: 1 } },
      { time: now - 20e3, from: B, to: BCAST, channel: 0, text: "m:47.6,-122.3|Rally point|", mid: 11, kind: "marker", label: "📍 Map marker: Rally point", lat: 47.6, lon: -122.3 },
    ] } };
    return undefined;
  };
  /** A stand-in for the browser's AV1 decoder: a picture as wide as the bytes it was given. */
  const fakeDecoder = (p: Page, decoded: number[]) => {
    p.window.EncodedVideoChunk = class { data: Uint8Array; constructor(o: any) { this.data = o.data; } };
    p.window.VideoDecoder = class {
      out: any; constructor(o: any) { this.out = o.output; }
      configure() {} close() {}
      decode(c: any) { decoded.push(c.data.length); this.out({ displayWidth: c.data.length, displayHeight: 1, close() {} }); }
      flush() { return Promise.resolve(); }
    };
    p.window.HTMLCanvasElement.prototype.toDataURL = function (this: any) { return `data:image/png;base64,W${this.width}`; };
  };
  let pg: Page;

  it("lists every media message, and opens the conversation at the one clicked", async () => {
    pg = page = await bootPage({ api: clipApi([{ have: 1, complete: false, data: [2, 3, 7] }]) });
    pg.send(snapshot({ channels: CH, messages: [msg(A, 4, PHOTO, 12), msg(B, 0, "m:47.6,-122.3|Rally point|", 11), msg(A, 0, "hi", 13)] }));
    await pg.wait(100);
    pg.click(pg.$("#mediaBtn"));
    await pg.wait(50);
    expect(pg.fetched).toContain("/api/media");
    expect(pg.$("#mediaBtn").getAttribute("aria-pressed")).toBe("true");
    expect(text(pg.$("#msgs .sr-head"))).toContain("2 media messages · click one to see it in its conversation");
    const rows = pg.$$("#msgs .row.media").map(text);
    expect(rows[0]).toMatch(/AL\s*#mediamesh\s*📷 Photo: camp/);
    expect(rows[1]).toMatch(/Bravo\s*LongFast\s*📍 Map marker: Rally point/);
    pg.click(pg.$$("#msgs .row.media")[1].querySelector("[data-latlon]"));   // a marker shows where it is, and stays in the list
    expect(text(pg.$(".leaflet-popup-content"))).toBe("📍 Map marker: Rally point");
    expect(pg.$$("#msgs .row.media")).toHaveLength(2);
    pg.click(pg.$$("#msgs .row.media")[0]);                                   // the photo's conversation, at the photo
    await pg.wait(20);
    expect(pg.$("#msgtabs .on").dataset.mt).toBe("ch4");
    expect(pg.$("#mediaBtn").getAttribute("aria-pressed")).toBe("false");
    expect(pg.$('#msgs .row[data-mid="12"]').classList.contains("flash")).toBe(true);
    pg.click(pg.$("#mediaBtn"));
    await pg.wait(50);
    pg.click(pg.$("#msgs [data-media-close]"));
    expect(pg.$$("#msgs .row.media")).toHaveLength(0);
    expect(pg.errors).toEqual([]);
  });

  it("shows a photo's preview from its first pieces, then the photo once every piece is heard", async () => {
    const decoded: number[] = [];
    pg = page = await bootPage({ api: clipApi([{ have: 2, complete: false, data: [2, 3, 7, 7, 7] }, { have: 3, complete: true, data: [2, 3, 7, 7, 7, 9, 9] }]) });
    fakeDecoder(pg, decoded);
    pg.send(snapshot({ channels: CH, messages: [msg(A, 4, PHOTO, 12)] }));
    pg.click(pg.$('#msgtabs [data-mt="ch4"]'));
    await pg.wait(100);
    expect(pg.fetched.filter((u) => u === `/api/media/${SID}`)).toHaveLength(1);
    expect(decoded).toEqual([3]);                                              // the thumbnail
    const slot = () => pg.$(`#msgs .mimg[data-sid="${SID}"]`);
    expect(slot().querySelector("img").className).toBe("thumb");
    expect(text(slot())).toBe("📥 2 of 3 pieces heard");
    pg.send({ type: "media", sid: SID, have: 3, pieces: 3 });                  // the last piece
    await pg.wait(50);
    expect(decoded).toEqual([3, 2]);                                           // then the photo
    expect(slot().querySelector("img").getAttribute("src")).toBe("data:image/png;base64,W2");
    expect(slot().querySelector("img").className).toBe("");
    expect(text(slot())).toBe("");
    pg.click(slot().querySelector("img"));                                     // larger
    expect(pg.$("#mview").hidden).toBe(false);
    expect(pg.$("#mview img").getAttribute("src")).toBe("data:image/png;base64,W2");
    pg.click(pg.$("#mview"));
    expect(pg.$("#mview").hidden).toBe(true);
    expect(pg.errors).toEqual([]);
  });

  it("says so when the browser can't decode it, and shows nothing for a photo with no pieces heard", async () => {
    pg = page = await bootPage({ api: (url) => url.pathname === `/api/media/${SID}` ? { body: { sid: SID, kind: "photo", pieces: 3, have: 3, complete: true, data: b64([1, 9, 9]) } }
      : url.pathname.startsWith("/api/media/") ? { body: { sid: "00000001", kind: "photo", pieces: 3, have: 0, complete: false, data: "" } } : undefined });
    pg.send(snapshot({ channels: CH, messages: [msg(A, 4, PHOTO, 12), msg(B, 4, "VI1:1:14:3:64 IMAGE", 13)] }));
    pg.click(pg.$('#msgtabs [data-mt="ch4"]'));
    await pg.wait(100);
    expect(text(pg.$(`#msgs .mimg[data-sid="${SID}"]`))).toBe("All pieces heard, but this browser can't decode it (no WebCodecs): try Chrome or Edge");
    expect(text(pg.$('#msgs .mimg[data-sid="00000001"]'))).toBe("");
    expect(pg.errors).toEqual([]);
  });
  it("offers to ask for a channel photo's missing pieces on MeshCore, and shows how the asking goes", async () => {
    const NONE = "00000001";
    pg = page = await bootPage({ api: (url) => url.pathname === `/api/media/${SID}` ? { body: { sid: SID, kind: "photo", pieces: 3, have: 1, complete: false, data: b64([1]) } }
      : url.pathname.startsWith("/api/media/") ? { status: 404, body: { error: "No message announced that clip" } } : undefined });
    pg.send(snapshot({ channels: CH, kind: "meshcore", messages: [msg(A, 4, PHOTO, 12), msg(B, 4, "VI1:1:14:3:64 IMAGE", 13),
      { type: "text", time: now - 50e3, from: A, to: ME, channel: 0, text: "VI1:2:14:3:64 IMAGE for you", mid: 14 }] }));
    pg.click(pg.$('#msgtabs [data-mt="ch4"]'));
    await pg.wait(100);
    const slot = (sid = SID) => pg.$(`#msgs .mimg[data-sid="${sid}"]`);
    expect(text(slot())).toBe("📥 1 of 3 pieces heard📥 Get photo");
    expect(text(slot(NONE))).toBe("📥 Get photo");                           // none heard yet: still offered
    pg.click(slot().querySelector("[data-fetch]"));
    expect(page.sent()).toContainEqual({ type: "fetchMedia", sid: SID });
    expect(text(slot())).toBe("📥 1 of 3 pieces heard📥 Asking…");
    pg.send({ type: "mediaFetch", sid: SID, state: "asking", asks: 2, asked: 2, have: 1, pieces: 3 });
    expect(text(slot())).toBe("📥 1 of 3 pieces heard📥 Asking for 2 missing pieces… (ask 2)");
    pg.send({ type: "mediaFetch", sid: SID, state: "failed", asks: 2, asked: 2, have: 1, pieces: 3, error: "No one answered: 1 of 3 pieces here" });
    expect(text(slot())).toBe("📥 1 of 3 pieces heard📥 Try againNo one answered: 1 of 3 pieces here");
    pg.click(slot(NONE).querySelector("[data-fetch]"));                      // refused by the server
    pg.send({ type: "error", text: "Photo not asked for: No message announced that photo" });
    expect(text(slot(NONE))).toBe("📥 Try againNo message announced that photo");
    pg.send({ type: "mediaFetch", sid: SID, state: "done", asks: 3, asked: 2, have: 3, pieces: 3 });
    await pg.wait(50);
    expect(pg.fetched.filter((u) => u === `/api/media/${SID}`).length).toBeGreaterThan(1);   // then the photo loads as usual

    pg.click(pg.$('#msgtabs [data-mt="dm"]')); await pg.wait(50);
    expect(pg.$('#msgs .mimg[data-sid="00000002"]')).not.toBeNull();
    expect(pg.$('#msgs .mimg[data-sid="00000002"] [data-fetch]')).toBeNull();   // not for a DM
    expect(pg.errors).toEqual([]);
  });

  it("doesn't offer it on Meshtastic, and picks up asking still going after a reload", async () => {
    pg = page = await bootPage({ api: (url) => url.pathname === `/api/media/${SID}` ? { body: { sid: SID, kind: "photo", pieces: 3, have: 1, complete: false, data: b64([1]) } } : undefined });
    pg.send(snapshot({ channels: CH, messages: [msg(A, 4, PHOTO, 12)] }));
    pg.click(pg.$('#msgtabs [data-mt="ch4"]'));
    await pg.wait(100);
    expect(pg.$$("#msgs [data-fetch]")).toHaveLength(0);
    pg.send(snapshot({ channels: CH, kind: "meshcore", messages: [msg(A, 4, PHOTO, 12)],
      mediaFetches: [{ type: "mediaFetch", sid: SID, state: "asking", asks: 1, asked: 2, have: 1, pieces: 3 }] }));
    await pg.wait(100);
    expect(text(pg.$(`#msgs .mimg[data-sid="${SID}"]`))).toBe("📥 1 of 3 pieces heard📥 Asking for 2 missing pieces… (ask 1)");
    expect(pg.errors).toEqual([]);
  });
});

describe("message search", () => {
  const found = [
    { time: now - 10e3, from: A, to: BCAST, channel: 0, text: "Storm warning for <Seattle>" },
    { time: now - 5e3, from: ME, to: B, channel: 0, text: "any storm there?" },
  ];
  const searchApi = (body: unknown = { q: "storm", truncated: false, messages: found }, status = 200) =>
    (url: URL) => (url.pathname === "/api/messages/search" ? { status, body } : api([])(url));
  const type = async (q: string, wait = 350) => {
    const box = page!.$("#msgq");
    box.value = q;
    box.dispatchEvent(new page!.window.Event("input", { bubbles: true }));
    await page!.wait(wait);
  };
  const searches = () => page!.fetched.filter((f) => f.startsWith("/api/messages/search"));

  it("searches saved messages as you type, highlights matches, and shows where each one is", async () => {
    page = await bootPage({ api: searchApi() });
    page.send(snapshot());
    await page.wait(100);
    await type("storm");
    expect(searches()).toEqual(["/api/messages/search?q=storm"]);
    expect(text(page.$("#msgs .sr-head"))).toBe("2 matches for “storm”");
    const rows = page.$$("#msgs .row.hit");
    expect(rows).toHaveLength(2);
    const part = (row: any, sel: string) => text(row.querySelector(sel));
    expect([part(rows[0], ".who"), part(rows[0], ".where")]).toEqual(["AL", "Channel 0"]);   // sender (short name) and where it was sent
    expect(text(rows[0])).toContain("Storm warning for <Seattle>");
    expect([part(rows[1], ".who"), part(rows[1], ".where")]).toEqual(["You", "Direct"]);
    expect(text(rows[1])).toContain("any storm there?");
    expect(page.$$("#msgs mark").map((m) => text(m))).toEqual(["Storm", "storm"]);   // case kept, both found
    expect(page.$("#msgs Seattle")).toBeNull();                                        // message text is escaped, never HTML
    expect(page.errors).toEqual([]);
  });

  it("waits for a pause in typing, and an empty box goes back to the live channel", async () => {
    page = await bootPage({ api: searchApi() });
    page.send(snapshot());
    await page.wait(100);
    const box = page.$("#msgq");
    for (const q of ["s", "st", "sto"]) { box.value = q; box.dispatchEvent(new page.window.Event("input", { bubbles: true })); await page.wait(50); }
    expect(searches()).toEqual([]);                                                    // still typing
    await page.wait(350);
    expect(searches()).toEqual(["/api/messages/search?q=sto"]);                        // one search for the finished word

    await type("");
    expect(page.$$("#msgs .hit")).toHaveLength(0);
    expect(page.$("#msgs .row").innerHTML).toContain("hello &lt;b&gt;mesh&lt;/b&gt;"); // the channel again
    expect(searches()).toHaveLength(1);                                                 // clearing does not search
    expect(page.errors).toEqual([]);
  });

  it("opens the conversation a result came from, and Escape leaves the search", async () => {
    page = await bootPage({ api: searchApi() });
    page.send(snapshot());
    await page.wait(100);
    await type("storm");
    page.click(page.$$("#msgs .row.hit")[1]);                                          // the direct message
    expect(text(page.$("#msgtabs .on"))).toBe("Direct");
    expect(page.$("#msgq").value).toBe("");
    expect(page.$$("#msgs .hit")).toHaveLength(0);
    expect(page.window.localStorage.getItem("msgTab")).toBe("dm");

    await type("storm");
    expect(page.$$("#msgs .hit")).toHaveLength(2);
    page.$("#msgq").dispatchEvent(new page.window.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    expect(page.$$("#msgs .hit")).toHaveLength(0);
    expect(page.$("#msgq").value).toBe("");
    expect(page.errors).toEqual([]);
  });

  it("says so when nothing matches or the search fails, and keeps results while live messages arrive", async () => {
    page = await bootPage({ api: searchApi({ q: "zzz", truncated: false, messages: [] }) });
    page.send(snapshot());
    await page.wait(100);
    await type("zzz");
    expect(text(page.$("#msgs .sr-head"))).toBe("No saved messages match “zzz”.");
    page.close();

    page = await bootPage({ api: searchApi({ error: "History is not available" }, 503) });
    page.send(snapshot());
    await page.wait(100);
    await type("storm");
    expect(text(page.$("#msgs .sr-head"))).toBe("Search failed: History is not available");
    page.close();

    page = await bootPage({ api: searchApi() });
    page.send(snapshot());
    await page.wait(100);
    await type("storm");
    page.send({ type: "text", id: 9, time: Date.now(), from: B, to: BCAST, channel: 0, text: "live message" });
    await page.wait(30);
    expect(page.$$("#msgs .row.hit")).toHaveLength(2);                                 // results not replaced
    expect(text(page.$("#msgs"))).not.toContain("live message");
    await type("");
    expect(text(page.$("#msgs"))).toContain("live message");                           // but it was kept
    expect(page.errors).toEqual([]);
  });
});

describe("node list", () => {
  const listNodes = () => [
    { num: ME, name: "Me", short: "036c", lat: 47, lon: -122, lastHeard: now, battery: 101 },
    { num: A, name: "Alpha", short: "AL", lat: 47.1, lon: -122.1, lastHeard: now, fav: true, hopsAway: 0, snr: -8.3, battery: 101, role: "CLIENT", hw: "RAK4631" },
    { num: B, name: "Bravo", lat: 47.2, lon: -122.2, lastHeard: now - 3600e3, hopsAway: 2, snr: -15.8, battery: 47 },
    { num: 0x444444dd, name: "Charlie", lastHeard: now - 5 * 3600e3 },          // old, no position, no hops
  ];
  const rows = () => page!.$$("#nodes .row").map((r) => Number(r.dataset.n));
  const chip = (f: string) => page!.$(`#chips [data-f="${f}"]`);

  it("shows each node with its badge, id, role and hardware, and a line of stats", async () => {
    page = await bootPage();
    page.send(snapshot({ nodes: listNodes() }));
    await page.wait(50);
    expect(rows()).toEqual([ME, A, B, 0x444444dd]);                             // this radio first, then favorites, then last heard
    const a = page.$(`#nodes .row[data-n="${A}"]`);
    expect(text(a.querySelector(".badge"))).toBe("AL");
    expect(a.querySelector(".badge").classList.contains("fav")).toBe(true);
    expect(text(a.querySelector(".meta"))).toBe("!222222aa · CLIENT · RAK4631");
    expect([...a.querySelectorAll(".stats span")].map((s: any) => text(s))).toEqual(["Direct", "-8.3 dB", "Plugged in", "13 km"]);
    const b = page.$(`#nodes .row[data-n="${B}"]`);
    expect([...b.querySelectorAll(".stats span")].map((s: any) => text(s))).toEqual(["2 hops", "-15.8 dB", "47%", "27 km"]);
    expect(text(b.querySelector(".ago"))).toBe("1h ago");
    expect(text(page.$(`#nodes .row[data-n="${0x444444dd}"] .badge`))).toBe("44dd");   // no short name: the id's last 4 digits
    expect(text(page.$(`#nodes .row[data-n="${ME}"]`))).toContain("YOU");
    expect(text(page.$(`#nodes .row[data-n="${ME}"] .stats`))).toBe("This radio Plugged in");
    expect(text(page.$("#nsum"))).toBe("4 known · 2 heard in the last 2 h");
    expect(page.$$("#chips button").map((c) => text(c))).toEqual(["All", "Favorites 1", "Heard < 2 h 2", "Direct 1", "Has position 3"]);
    expect(page.errors).toEqual([]);
  });

  it("filters with the chips, sorts, searches by id, and remembers the choices", async () => {
    page = await bootPage();
    page.send(snapshot({ nodes: listNodes() }));
    await page.wait(50);
    page.click(chip("direct")); await page.wait(30);                            // (the list redraws on the next frame)
    expect(rows()).toEqual([A]);
    expect(chip("direct").classList.contains("on")).toBe(true);
    page.click(chip("pos")); await page.wait(30);
    expect(rows()).toEqual([ME, A, B]);
    page.click(chip("all")); await page.wait(30);
    const sort = page.$("#nsort");
    for (const [by, order] of [["name", [ME, A, B, 0x444444dd]], ["dist", [ME, A, B, 0x444444dd]], ["battery", [ME, A, B, 0x444444dd]],
      ["snr", [ME, A, B, 0x444444dd]], ["hops", [ME, A, B, 0x444444dd]]] as const) {
      sort.value = by; sort.dispatchEvent(new page.window.Event("change", { bubbles: true }));
      await page.wait(30);
      expect(rows()).toEqual(order);
    }
    page.send({ type: "node", node: { num: B, battery: 101 } });                 // Bravo now plugged in too: battery sort keeps it near the top
    sort.value = "battery"; sort.dispatchEvent(new page.window.Event("change", { bubbles: true }));
    await page.wait(30);
    expect(rows().slice(0, 3)).toEqual([ME, A, B]);
    const q = page.$("#nfilter");
    q.value = "444444"; q.dispatchEvent(new page.window.Event("input", { bubbles: true }));
    await page.wait(30);
    expect(rows()).toEqual([0x444444dd]);
    expect(page.window.localStorage.getItem("nodeSort")).toBe("battery");
    expect(page.window.localStorage.getItem("nodeFilter")).toBe("all");

    page.close();
    page = await bootPage({ localStorage: { nodeFilter: "fav", nodeSort: "name" } });   // a fresh page keeps them
    page.send(snapshot({ nodes: listNodes() }));
    await page.wait(50);
    expect(rows()).toEqual([A]);
    expect(page.$("#nsort").value).toBe("name");
    expect(page.errors).toEqual([]);
  });

  const tiles = () => page!.$$("#card .tiles > div").map((d) => text(d));

  it("shows a node's telemetry as tiles on its card, with role and hardware", async () => {
    const history = (url: URL) => (url.pathname === `/api/nodes/${A}/history` ? { body: { num: A, hours: 24, since: now - 24 * 3600e3, telemetry: [], activity: [],
      environment: [{ time: now - 7200e3, num: A, temperature: 18, humidity: 60, pressure: 1010, gasResistance: null },
        { time: now - 600e3, num: A, temperature: 20, humidity: 55.4, pressure: 1012.6, gasResistance: null }] } } : undefined);
    page = await bootPage({ api: history });
    const ns = listNodes(); Object.assign(ns[1], { channelUtil: 18.2, airUtilTx: 1.1, voltage: 4.12, alt: 141 });
    page.send(snapshot({ nodes: ns }));
    await page.wait(50);
    page.click(page.$(`#nodes .row[data-n="${A}"]`));
    await page.wait(50);                                          // the latest sensor reading comes from the node's history
    expect(text(page.$("#card .hop"))).toBe("CLIENT · RAK4631");
    expect(text(page.$("#card small"))).toBe("heard now · !222222aa · Direct · 13 km");
    expect(tiles()).toEqual(["Battery Plugged in", "Voltage 4.12 V", "Channel util. 18.2%", "Air time TX 1.1%", "Signal -8.3 dB",
      "Altitude 141 m", "Temperature 68.0 °F", "Humidity 55%", "Pressure 1013 hPa"]);   // the newest reading, °F in a US browser
    expect(text(page.$("#card .hd .badge"))).toBe("AL");
    expect(page.errors).toEqual([]);
  });

  it("shows only the tiles a node has reported, and opens a card for this radio too", async () => {
    page = await bootPage();                                       // (history unavailable: no sensor tiles)
    page.send(snapshot({ nodes: listNodes() }));
    await page.wait(50);
    page.click(page.$(`#nodes .row[data-n="${B}"]`)); await page.wait(30);
    expect(tiles()).toEqual(["Battery 47%", "Signal -15.8 dB"]);
    page.click(page.$(`#nodes .row[data-n="${0x444444dd}"]`)); await page.wait(30);
    expect(page.$("#card .tiles")).toBeNull();                     // nothing reported: no empty tiles

    page.click(page.$(`#nodes .row[data-n="${ME}"]`)); await page.wait(30);
    expect(page.$("#card").classList.contains("show")).toBe(true);
    expect(text(page.$("#card small"))).toBe("This radio · !11111111");
    expect(tiles()).toEqual(["Battery Plugged in"]);
    expect(page.$("#card [data-ping]")).toBeNull();                 // no ping, favorite or alerts for yourself
    expect(page.$("#card .star")).toBeNull();
    expect(page.$("#txt").dataset.to).toBeUndefined();              // and not a direct-message target
    expect(page.errors).toEqual([]);
  });
});

describe("map markers", () => {
  const marker = (num: number) => page!.evalInPage<string>(`markers.get(${num})?._icon?.querySelector('.mk')?.outerHTML ?? ''`);
  const markerText = (num: number) => page!.evalInPage<string>(`markers.get(${num})?._icon?.textContent ?? ''`);

  it("shows each node as its badge, adds the long name when zoomed in, and marks this radio and the selected node", async () => {
    page = await bootPage();
    page.send(snapshot());
    await page.wait(50);
    page.evalInPage("map.setZoom(10,{animate:false})"); await page.wait(30);
    expect(markerText(A)).toBe("AL");                              // zoomed out: the short name
    expect(markerText(B)).toBe("33bb");                            // no short name: the id's last 4 digits
    expect(marker(A)).toContain("fav");                            // favorite star on the badge
    expect(marker(ME)).toMatch(/class="mk me/);
    page.evalInPage("map.setZoom(14,{animate:false})"); await page.wait(30);
    expect(markerText(A)).toBe("ALAlpha");                         // zoomed in: badge + long name
    expect(marker(A)).toMatch(/class="mk [^"]*long/);
    page.evalInPage(`markers.get(${A}).fire('click')`); await page.wait(30);
    expect(marker(A)).toMatch(/class="mk [^"]*sel/);
    expect(page.$("#card").classList.contains("show")).toBe(true);  // clicking a marker opens its card
    expect(text(page.$("#card .hd b"))).toBe("Alpha");
    page.evalInPage("map.setZoom(10,{animate:false})"); await page.wait(30);
    expect(markerText(A)).toBe("AL");
    expect(page.errors).toEqual([]);
  });

  it("updates a marker when the node gets a name or becomes a favorite", async () => {
    page = await bootPage();
    page.send(snapshot());
    await page.wait(50);
    page.evalInPage("map.setZoom(14,{animate:false})"); await page.wait(30);
    page.send({ type: "node", node: { num: B, short: "BRV", name: "Bravo Base", fav: true } });
    await page.wait(30);
    expect(markerText(B)).toBe("BRVBravo Base");
    expect(marker(B)).toContain("fav");
    expect(page.errors).toEqual([]);
  });

  const legendOpen = { legendHidden: "0" };
  const choose = (sel: string, value: string) => { const s = page!.$(sel); s.value = value; s.dispatchEvent(new page!.window.Event("change", { bubbles: true })); };

  it("colors nodes by hops away or by last heard, with a key in the legend, and remembers the choice", async () => {
    page = await bootPage({ localStorage: legendOpen });
    page.send(snapshot({ nodes: [
      { num: ME, name: "Me", lat: 47, lon: -122, lastHeard: now },
      { num: A, name: "Alpha", short: "AL", lat: 47.1, lon: -122.1, lastHeard: now, hopsAway: 0 },
      { num: B, name: "Bravo", lat: 47.2, lon: -122.2, lastHeard: now - 3 * 86400e3, hopsAway: 6 },
    ] }));
    await page.wait(50);
    expect(page.$("#nc").value).toBe("name");                       // each node its own color at first
    expect(marker(A)).not.toContain("--mc");
    expect(page.$("#legend .mapopt.sig")).toBeNull();

    choose("#nc", "hops"); await page.wait(30);
    expect(marker(A)).toContain("--mc:#4ade80");                    // direct
    expect(marker(B)).toContain("--mc:#f87171");                    // 4 or more
    expect(marker(ME)).not.toContain("--mc");                       // this radio keeps its own look
    expect(page.$$("#legend .mapopt.sig .k").map(text)).toEqual(["Direct", "1 hop", "2 hops", "3 hops", "4+ hops", "unknown"]);
    expect(page.window.localStorage.getItem("nodeColor")).toBe("hops");

    choose("#nc", "heard"); await page.wait(30);
    expect(marker(A)).toContain("--mc:#4ade80");                    // < 1 h
    expect(marker(B)).toContain("--mc:#fb923c");                    // < 7 days
    expect(page.$$("#legend .mapopt.sig .k").map(text)).toEqual(["< 1 h", "< 6 h", "< 1 day", "< 7 days", "older", "never"]);
    page.send({ type: "node", node: { num: B, lastHeard: Date.now() } }); await page.wait(30);
    expect(marker(B)).toContain("--mc:#4ade80");                    // heard again

    page.close();
    page = await bootPage({ localStorage: { ...legendOpen, nodeColor: "heard" } });
    page.send(snapshot()); await page.wait(50);
    expect(page.$("#nc").value).toBe("heard");
    expect(marker(B)).toContain("--mc:#a3e635");                    // heard an hour ago: < 6 h
    expect(page.errors).toEqual([]);
  });

  it("groups crowded nodes into a bubble with a count when asked, and never this radio or the selected node", async () => {
    page = await bootPage({ localStorage: legendOpen });
    page.send(snapshot());
    await page.wait(50);
    const onMap = (num: number) => page!.evalInPage<boolean>(`map.hasLayer(markers.get(${num}))`);
    const bubbles = () => page!.evalInPage<{ n: string; nums: number[] }[]>(`groups.map(g=>({n:g._icon.textContent,nums:g.nums}))`);
    page.evalInPage("map.setZoom(7,{animate:false})"); await page.wait(30);
    expect(bubbles()).toEqual([]);                                  // off by default
    expect([ME, A, B].map(onMap)).toEqual([true, true, true]);

    page.click(page.$("#cg")); await page.wait(30);
    expect(page.window.localStorage.getItem("groupNodes")).toBe("1");
    expect(bubbles()).toEqual([{ n: "2", nums: [A, B] }]);          // zoomed out, Alpha and Bravo overlap
    expect([ME, A, B].map(onMap)).toEqual([true, false, false]);    // this radio always shows
    expect(page.evalInPage<string>("groups[0].getTooltip().getContent()")).toContain("Alpha<br>Bravo");

    page.evalInPage(`selectNode(${A},false)`); await page.wait(30);  // the selected node leaves its group
    expect(bubbles()).toEqual([]);
    expect([A, B].map(onMap)).toEqual([true, true]);
    page.evalInPage("clearDm()"); await page.wait(30);
    expect(bubbles()).toEqual([{ n: "2", nums: [A, B] }]);

    page.evalInPage("map._size=L.point(800,600);map._sizeChanged=false");  // a real window's size (the simulated one has none)
    page.evalInPage("groups[0].fire('click')"); await page.wait(30); // clicking zooms in until they separate
    expect(page.evalInPage<number>("map.getZoom()")).toBeGreaterThan(7);
    expect(bubbles()).toEqual([]);
    expect([ME, A, B].map(onMap)).toEqual([true, true, true]);

    page.click(page.$("#cg")); page.evalInPage("map.setZoom(7,{animate:false})"); await page.wait(30);
    expect(bubbles()).toEqual([]);                                  // off again: every node shows
    expect(page.errors).toEqual([]);
  });
});

describe("radio picker", () => {
  const DD24 = { key: "ble:Meshtastic_dd24", connection: { mode: "ble", target: "Meshtastic_dd24" }, label: "Bluetooth Meshtastic_dd24", nodeNum: ME, name: "Motomesh dd24", history: "data/radios/11111111.db" };
  const NONE = { key: null, connection: null, label: "No radio selected", nodeNum: null, name: null, history: null };
  const radiosApi = (url: URL) => {
    if (url.pathname === "/api/radios") return { body: { current: DD24, recent: [
      { mode: "ble", target: "Meshtastic_dd24", nodeNum: ME, name: "Motomesh dd24", lastUsed: 2 },
      { mode: "tcp", target: "192.168.1.60", nodeNum: A, name: "Motomesh HomeBase", lastUsed: 1 }] } };
    if (url.pathname === "/api/radios/serial") return { body: { ports: [{ path: "/dev/tty.usbmodem1101", manufacturer: "RAKwireless" }] } };
    if (url.pathname === "/api/radios/ble") return { body: { radios: [{ name: "Meshtastic_036c", id: "x", rssi: -58 }] } };
    return api([])(url);
  };
  const noneLink = { state: "none", label: "", attempt: 0, since: Date.now() };
  const opts = () => page!.$$("#radios .opt").map((o) => text(o));

  it("opens by itself when no radio is selected, and lists recent radios and USB ports", async () => {
    page = await bootPage({ api: radiosApi });
    page.send(snapshot({ link: noneLink, radio: NONE }));
    await page.wait(100);
    expect(text(page.$("#status"))).toMatch(/^No radio selected/);
    expect(page.$("#radios").classList.contains("show")).toBe(true);
    expect(opts()).toEqual([
      expect.stringMatching(/^1111 Motomesh dd24 Bluetooth Meshtastic_dd24/),   // badge: no short name, so the id's last 4 digits
      expect.stringMatching(/^AL Motomesh HomeBase WiFi 192\.168\.1\.60/),      // badge: the node's short name
      expect.stringMatching(/^\/dev\/tty\.usbmodem1101 RAKwireless/),
    ]);
    expect(text(page.$("#radios .rp-hd"))).toMatch(/^No radio selected/);
    expect(page.$("#pNew").hidden).toBe(false);                               // nothing connected: the ways to connect are open
    expect(page.errors).toEqual([]);
  });

  it("removes an old radio from the list after asking, offering to delete its history", async () => {
    const recent = [
      { mode: "ble", target: "Meshtastic_dd24", nodeNum: ME, name: "Motomesh dd24", lastUsed: 3, historyBytes: 5e6, historyShared: true },
      { mode: "tcp", target: "192.168.1.60", nodeNum: A, name: "Motomesh HomeBase", lastUsed: 2, historyBytes: 3.2e6, historyShared: false },
      { mode: "serial", target: "COM4", kind: "meshcore", nodeNum: B, name: "Old Bravo", lastUsed: 1, historyBytes: 1e6, historyShared: true }];
    page = await bootPage({ api: (url) => url.pathname === "/api/radios" ? { body: { current: DD24, recent } } : radiosApi(url) });
    page.send(snapshot({ radio: DD24, canEditSettings: true }));
    await page.wait(100);
    page.click(page.$("#radioBtn"));
    await page.wait(50);
    const rows = () => page!.$$("#radios .rp-dev");
    expect(rows()[0].querySelector("[data-rm]")).toBeNull();                   // not the radio in use
    page.click(rows()[1].querySelector("[data-rm]"));
    const confirm = () => page!.$("#radios .rp-confirm");
    expect(text(confirm())).toContain("Remove Motomesh HomeBase from your radios?");
    expect(text(confirm())).toContain("Also delete its saved history (3.2 MB)");
    expect(page.sent().filter((m: any) => m.type === "connect")).toEqual([]);  // the x doesn't switch to it
    page.click(page.$("#rmNo"));
    expect(confirm()).toBeNull();
    page.click(rows()[2].querySelector("[data-rm]"));                           // shared history: kept, no checkbox
    expect(page.$("#rmHist")).toBeNull();
    expect(text(confirm())).toContain("Its saved history stays");
    page.click(page.$("#rmYes"));
    expect(page.sent().filter((m: any) => m.type === "forgetRadio")).toEqual([{ type: "forgetRadio", mode: "serial", target: "COM4", kind: "meshcore", deleteHistory: false }]);
    page.click(rows()[1].querySelector("[data-rm]"));
    page.$("#rmHist").checked = true;
    page.click(page.$("#rmYes"));
    expect(page.sent().filter((m: any) => m.type === "forgetRadio").at(-1)).toEqual({ type: "forgetRadio", mode: "tcp", target: "192.168.1.60", deleteHistory: true });
    page.send({ type: "radios", recent: recent.slice(0, 1), removed: "tcp:192.168.1.60", deleted: true });
    await page.wait(20);
    expect(rows().length).toBe(1);
    expect(text(page.$("#radios .rp-note"))).toBe("Removed, and its saved history deleted.");
    expect(page.errors).toEqual([]);
  });

  it("only takes a radio off the list from another device, keeping its history", async () => {
    const recent = [{ mode: "ble", target: "Meshtastic_dd24", nodeNum: ME, lastUsed: 2 },
      { mode: "tcp", target: "192.168.1.60", nodeNum: A, name: "Motomesh HomeBase", lastUsed: 1, historyBytes: 3.2e6, historyShared: false }];
    page = await bootPage({ api: (url) => url.pathname === "/api/radios" ? { body: { current: DD24, recent } } : radiosApi(url) });
    page.send(snapshot({ radio: DD24, canEditSettings: false }));
    await page.wait(100);
    page.click(page.$("#radioBtn"));
    await page.wait(50);
    page.click(page.$$("#radios .rp-dev")[1].querySelector("[data-rm]"));
    expect(page.$("#rmHist")).toBeNull();
    expect(text(page.$("#radios .rp-confirm"))).toContain("can only be deleted on the PC running Meshtastic Watch");
    expect(page.errors).toEqual([]);
  });

  it("connects by WiFi address, Bluetooth scan result, recent entry or USB port", async () => {
    page = await bootPage({ api: radiosApi });
    page.send(snapshot({ radio: DD24 }));
    await page.wait(100);
    expect(text(page.$("#status"))).toContain("Motomesh dd24 · ble test"); // name of the connected radio
    page.click(page.$("#radioBtn"));
    await page.wait(50);
    expect(page.$("#radios .opt.cur")).not.toBeNull();                     // the current radio is marked

    page.$("#pHost").value = "192.168.1.77:4403";
    page.$("#pWifi").dispatchEvent(new page.window.Event("submit", { bubbles: true, cancelable: true }));
    expect(page.sent()).toContainEqual({ type: "connect", mode: "tcp", target: "192.168.1.77:4403" });
    expect(page.$("#radios").classList.contains("show")).toBe(false);

    page.click(page.$("#radioBtn")); await page.wait(50);
    page.click(page.$("#pScan")); await page.wait(50);
    expect(page.fetched).toContain("/api/radios/ble?seconds=6");
    page.click(page.$('#radios .opt[data-target="Meshtastic_036c"]'));
    expect(page.sent()).toContainEqual({ type: "connect", mode: "ble", target: "Meshtastic_036c" });

    page.click(page.$("#radioBtn")); await page.wait(50);
    page.click(page.$('#radios .opt[data-target="/dev/tty.usbmodem1101"]'));
    expect(page.sent()).toContainEqual({ type: "connect", mode: "serial", target: "/dev/tty.usbmodem1101" });

    page.click(page.$("#radioBtn")); await page.wait(50);
    page.click(page.$("#pDisc"));
    expect(page.sent()).toContainEqual({ type: "disconnect" });
    expect(page.errors).toEqual([]);
  });

  const SETTINGS = { fields: [
    { key: "owner.shortName", section: "Owner", label: "Short name", type: "text", value: "BASE", maxBytes: 4 },
    { key: "device.role", section: "Device", label: "Role", type: "select", value: 0, restart: true,
      options: [{ value: 0, label: "Client" }, { value: 1, label: "Client mute" }] },
    { key: "lora.hopLimit", section: "LoRa", label: "Hop limit", type: "number", value: 3, min: 1, max: 7, restart: true, help: "How many times others pass it on" },
    { key: "lora.txEnabled", section: "LoRa", label: "Transmit", type: "bool", value: true },
  ] };
  const openSettings = async (p: Page) => { p.click(p.$("#radioBtn")); await p.wait(50); p.click(p.$("#pSettings")); await p.wait(20); };
  const field = (p: Page, key: string) => p.$(`#settingsPage [data-set="${key}"]`);
  const sections = (p: Page) => [...p.$$("#settingsPage .sp-sec h2")].map(text);
  const change = (p: Page, el: any, v: string | boolean) => {
    if (typeof v === "boolean") el.checked = v; else el.value = v;
    el.dispatchEvent(new p.window.Event(el.tagName === "SELECT" || el.type === "checkbox" ? "change" : "input", { bubbles: true }));
  };

  it("shows the radio's settings, and sends only what was changed", async () => {
    page = await bootPage({ api: radiosApi });
    page.send(snapshot({ radio: DD24, caps: { settings: true }, settings: SETTINGS, canEditSettings: true }));
    await page.wait(100);
    await openSettings(page);
    expect(page.$("#settingsPage").hidden).toBe(false);                       // the settings screen, over the map
    expect(page.$("#radios").classList.contains("show")).toBe(false);
    expect(text(page.$("#settingsPage .sp-hd"))).toContain("Settings");
    expect(sections(page)).toEqual(["Owner", "Device", "LoRa", "Appearance"]);
    expect([...page.$$("#settingsPage .sp-nav button")].map(text)).toEqual(["Owner", "Device", "LoRa", "Appearance"]);
    expect(text(page.$("#settingsPage"))).toContain("Hop limitmay restart the radio");
    expect(text(page.$("#settingsPage"))).toContain("How many times others pass it on");
    expect(text(page.$("#settingsPage .sp-bar .n"))).toBe("No changes");
    expect(field(page, "device.role").value).toBe("0");
    expect(page.$("#sSave").disabled).toBe(true);                             // nothing changed yet

    change(page, field(page, "lora.hopLimit"), "5");
    change(page, field(page, "device.role"), "1");
    change(page, field(page, "lora.txEnabled"), false);
    change(page, field(page, "owner.shortName"), "BASE");                     // back to what it was: not a change
    expect(page.$("#sSave").disabled).toBe(false);
    expect(text(page.$("#settingsPage .sp-bar .n"))).toBe("3 changes not saved");
    page.click(page.$("#sSave"));
    expect(page.sent()).toContainEqual({ type: "saveSettings", settings: { "lora.hopLimit": 5, "device.role": 1, "lora.txEnabled": false } });
    expect(text(page.$("#sSave"))).toBe("Saving…");

    const saved = { fields: SETTINGS.fields.map((f) => f.key === "lora.hopLimit" ? { ...f, value: 5 } : f.key === "device.role" ? { ...f, value: 1 } : f.key === "lora.txEnabled" ? { ...f, value: false } : f) };
    page.send({ type: "settings", settings: saved });
    page.send({ type: "settingsSaved" });
    await page.wait(20);
    expect(text(page.$("#settingsPage .saved"))).toBe("Saved. The radio may restart: it reconnects by itself.");
    expect(field(page, "lora.hopLimit").value).toBe("5");
    expect(page.$("#sSave").disabled).toBe(true);

    page.click(page.$("#spClose"));                                           // back to the map
    expect(page.$("#settingsPage").hidden).toBe(true);
    page.click(page.$("#setBtn"));                                            // ⚙ opens it too
    expect(page.$("#settingsPage").hidden).toBe(false);
    expect(page.errors).toEqual([]);
  });

  it("runs commands on the radio's own command line, under its settings", async () => {
    page = await bootPage({ api: radiosApi });
    page.send(snapshot({ radio: DD24, caps: { settings: true, radioCommand: true }, settings: SETTINGS, canEditSettings: true }));
    await page.wait(100);
    await openSettings(page);
    expect(sections(page)).toEqual(["Owner", "Device", "LoRa", "Command line", "Appearance"]);
    expect(page.$("#sCmdLog").hidden).toBe(true);                             // nothing run yet
    page.$("#sCmd").value = " get tx.media ";
    page.$("#sCmd").dispatchEvent(new page.window.KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    const sent = page.sent().at(-1);
    expect(sent).toMatchObject({ type: "radioCmd", text: "get tx.media" });
    expect(text(page.$("#sCmdLog pre"))).toBe("Waiting for its answer…");
    expect(page.window.document.activeElement?.id).toBe("sCmd");             // ready for the next one
    page.$("#sCmd").value = "ver";                                            // typing the next one while the reply comes
    page.send({ type: "radioCmd", id: sent.id, state: "ok", reply: "> auto (active=radio2)" }); await page.wait(30);
    expect(text(page.$("#sCmdLog pre"))).toBe("> auto (active=radio2)");
    expect(text(page.$("#sCmdLog b"))).toBe("> get tx.media");
    expect(page.$("#sCmd").value).toBe("ver");                                // not cleared by the reply
    page.click(page.$("#sCmdSend"));
    page.send({ type: "radioCmd", id: page.sent().at(-1).id, state: "fail", error: "No answer from the radio within 15s" }); await page.wait(30);
    expect(page.$("#sCmdLog pre.err") && text(page.$("#sCmdLog pre.err"))).toBe("No answer from the radio within 15s");
    // Ones that restart, turn off or wipe the radio are asked about first
    let asked = "";
    page.window.confirm = (q: string) => { asked = q; return false; };
    const before = page.sent().length;
    page.$("#sCmd").value = "erase";
    page.click(page.$("#sCmdSend"));
    expect(asked).toMatch(/^Erase the radio’s settings and identity\?/);
    expect(page.sent()).toHaveLength(before);                                 // cancelled: not sent
    expect(page.errors).toEqual([]);
  });

  it("offers the radio's command line only where it can be used", async () => {
    page = await bootPage({ api: radiosApi });
    page.send(snapshot({ radio: DD24, caps: { settings: true }, settings: SETTINGS, canEditSettings: true }));
    await page.wait(100);
    await openSettings(page);
    expect(page.$("#sCmd")).toBeNull();                                       // a radio without one
    page.send(snapshot({ radio: DD24, caps: { settings: true, radioCommand: true }, settings: SETTINGS, canEditSettings: false }));
    await page.wait(50);
    expect(page.$("#sCmd").disabled).toBe(true);                              // another PC
    expect(text(page.$("#settingsPage"))).toContain("The radio’s command line can only be used on the PC running Meshtastic Watch.");
    expect(page.errors).toEqual([]);
  });

  describe("this browser's location", () => {
    const POSITIONED = { fields: [...SETTINGS.fields,
      { key: "position.fixed", section: "Fixed position", label: "Use a fixed position", type: "bool", value: false },
      { key: "position.lat", section: "Fixed position", label: "Latitude", type: "number", value: 0, min: -90, max: 90, step: 0.000001 },
      { key: "position.lon", section: "Fixed position", label: "Longitude", type: "number", value: 0, min: -180, max: 180, step: 0.000001 },
    ] };
    /** The browser's geolocation: answers with `result` (a position, or an error with its code). */
    const geo = (p: Page, result: any, secure = true) => {
      const asked: any[] = [];
      Object.defineProperty(p.window, "isSecureContext", { value: secure, configurable: true });
      Object.defineProperty(p.window.navigator, "geolocation", { configurable: true, value: {
        getCurrentPosition: (ok: any, fail: any, o: any) => { asked.push(o); setTimeout(() => (result.coords ? ok(result) : fail(result)), 10); } } });
      return asked;
    };
    const open = async () => {
      const p = page = await bootPage({ api: radiosApi });
      p.send(snapshot({ radio: DD24, caps: { settings: true }, settings: POSITIONED, canEditSettings: true }));
      await p.wait(100);
      await openSettings(p);
      return p;
    };

    it("fills in the position from it, and Save sends it to the radio", async () => {
      const p = await open();
      const asked = geo(p, { coords: { latitude: 47.6062095, longitude: -122.3320708, accuracy: 18.4 } });
      p.click(p.$("#sHere"));
      expect(text(p.$("#sHere"))).toBe("Finding this browser’s location…");
      expect(p.$("#sHere").disabled).toBe(true);
      await p.wait(40);
      expect(asked[0]).toMatchObject({ enableHighAccuracy: true });
      expect(field(p, "position.lat").value).toBe("47.60621");
      expect(field(p, "position.lon").value).toBe("-122.332071");
      expect(field(p, "position.fixed").checked).toBe(true);
      expect(text(p.$("#settingsPage .saved"))).toBe("Filled in this browser’s location (within about 18 m). Save to send it to the radio.");
      p.click(p.$("#sSave"));
      expect(p.sent()).toContainEqual({ type: "saveSettings", settings: { "position.lat": 47.60621, "position.lon": -122.332071, "position.fixed": true } });
      expect(p.errors).toEqual([]);
    });

    it("says why when the browser won't share it", async () => {
      const p = await open();
      geo(p, { code: 1, message: "denied" });
      p.click(p.$("#sHere"));
      await p.wait(40);
      expect(text(p.$("#settingsPage .err"))).toMatch(/^Location access was blocked: allow it for this p/);
      expect(p.$("#sSave").disabled).toBe(true);                             // nothing filled in
      geo(p, { coords: { latitude: 1, longitude: 2 } }, false);              // not a secure p: not even asked
      p.click(p.$("#sHere"));
      expect(text(p.$("#settingsPage .err"))).toMatch(/only shares its location on a secure p/);
      expect(p.errors).toEqual([]);
    });

    it("isn't offered for a radio without position settings", async () => {
      const p = page = await bootPage({ api: radiosApi });
      p.send(snapshot({ radio: DD24, caps: { settings: true }, settings: SETTINGS, canEditSettings: true }));
      await p.wait(100);
      await openSettings(p);
      expect(p.$("#sHere")).toBeNull();
    });
  });

  it("puts edits back with Reset, shows why a save failed, and closes with Escape", async () => {
    page = await bootPage({ api: radiosApi });
    page.send(snapshot({ radio: DD24, caps: { settings: true }, settings: SETTINGS, canEditSettings: true }));
    await page.wait(100);
    await openSettings(page);
    change(page, field(page, "lora.hopLimit"), "6");
    page.click(page.$("#sReset"));
    expect(field(page, "lora.hopLimit").value).toBe("3");
    expect(page.$("#sSave").disabled).toBe(true);

    change(page, field(page, "owner.shortName"), "TOOLONG");
    page.click(page.$("#sSave"));
    page.send({ type: "error", text: "Settings not saved: Short name: at most 4 bytes" });
    await page.wait(20);
    expect(text(page.$("#settingsPage .err"))).toBe("Settings not saved: Short name: at most 4 bytes");
    expect(field(page, "owner.shortName").value).toBe("TOOLONG");                // the edit is kept, to fix it
    expect(page.$("#sSave").disabled).toBe(false);

    field(page, "lora.hopLimit").dispatchEvent(new page.window.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    expect(page.$("#settingsPage").hidden).toBe(true);
    expect(page.errors).toEqual([]);
  });

  // Regression: when a radio connects the server sends every page a snapshot, without canEditSettings (that is
  // per connection); the page took that as "not allowed" and greyed out the whole form on the server's own PC.
  it("stays editable after the snapshot every page gets when a radio connects", async () => {
    page = await bootPage({ api: radiosApi });
    page.send(snapshot({ radio: DD24, caps: { settings: true }, settings: null, canEditSettings: true }));
    await page.wait(100);
    page.send(snapshot({ radio: DD24, caps: { settings: true }, settings: SETTINGS }));   // the broadcast one
    await page.wait(50);
    await openSettings(page);
    expect(field(page, "lora.hopLimit").disabled).toBe(false);
    expect(text(page.$("#settingsPage"))).not.toContain("Settings can only be changed");
    expect(page.errors).toEqual([]);
  });

  it("shows settings read-only away from the server's PC, and waits for them when the radio hasn't sent them", async () => {
    page = await bootPage({ api: radiosApi });
    page.send(snapshot({ radio: DD24, caps: { settings: true }, settings: SETTINGS, canEditSettings: false }));
    await page.wait(100);
    await openSettings(page);
    expect(field(page, "lora.hopLimit").disabled).toBe(true);
    expect(page.$("#sSave").disabled).toBe(true);
    expect(text(page.$("#settingsPage"))).toContain("Settings can only be changed on the PC running Meshtastic Watch.");

    page.send(snapshot({ radio: DD24, caps: { settings: true }, settings: null, canEditSettings: true }));
    await page.wait(50);
    expect(text(page.$("#settingsPage"))).toContain("Waiting for the radio’s settings…");
    page.send({ type: "settings", settings: SETTINGS });
    await page.wait(20);
    expect(field(page, "lora.hopLimit").disabled).toBe(false);

    page.send(snapshot({ radio: DD24, caps: { settings: false } }));               // a radio without settings
    await page.wait(50);
    expect(sections(page)).toEqual(["Appearance"]);                             // only how the page looks
    expect(text(page.$("#settingsPage"))).not.toContain("Waiting");
    page.click(page.$("#spClose"));
    page.click(page.$("#radioBtn")); await page.wait(50);
    expect(page.$("#pSettings")).toBeNull();                                      // and no Settings in the radio panel
    expect(page.errors).toEqual([]);
  });

  const MC = { fields: [
    { key: "radio.preset", section: "Radio", label: "Preset", type: "select", value: "", options: [
      { value: "", label: "Custom" },
      { value: "USA/Canada (Recommended)", label: "USA/Canada (Recommended)", sets: { "radio.freq": 910.525, "radio.bw": 62.5, "radio.sf": 7, "radio.cr": 5 } }] },
    { key: "radio.freq", section: "Radio", label: "Frequency", type: "number", value: 915, unit: "MHz", restart: true },
    { key: "radio.bw", section: "Radio", label: "Bandwidth", type: "number", value: 250, unit: "kHz", restart: true },
    { key: "radio.sf", section: "Radio", label: "Spreading factor", type: "number", value: 10, restart: true },
    { key: "radio.cr", section: "Radio", label: "Coding rate", type: "number", value: 5, restart: true },
    { key: "privacy.multiAck", section: "Privacy", label: "Extra delivery confirmations", type: "bool", value: false },
  ], actions: [
    { key: "syncClock", label: "Sync clock", help: "Sets the radio's clock from this PC" },
    { key: "removeContacts", label: "Remove all contacts", confirm: "Remove every contact from the radio? This can't be undone.", danger: true },
  ] };

  it("fills in a preset's values, and runs the radio's actions, asking first where it can't be undone", async () => {
    page = await bootPage({ api: radiosApi });
    page.send(snapshot({ radio: DD24, caps: { settings: true }, settings: MC, canEditSettings: true }));
    await page.wait(100);
    page.click(page.$("#setBtn")); await page.wait(20);
    expect(sections(page)).toEqual(["Radio", "Privacy", "Actions", "Appearance"]);
    change(page, field(page, "radio.preset"), "USA/Canada (Recommended)");
    expect(field(page, "radio.freq").value).toBe("910.525");
    expect(field(page, "radio.bw").value).toBe("62.5");
    expect(field(page, "radio.sf").value).toBe("7");
    expect(text(page.$("#settingsPage .sp-bar .n"))).toBe("4 changes not saved"); // cr 5 was already 5
    page.click(page.$("#sSave"));
    expect(page.sent()).toContainEqual({ type: "saveSettings", settings: { "radio.freq": 910.525, "radio.bw": 62.5, "radio.sf": 7, "radio.preset": "USA/Canada (Recommended)" } });

    page.click(page.$('[data-act="syncClock"]'));
    expect(page.sent()).toContainEqual({ type: "radioAction", action: "syncClock" });
    expect(text(page.$("#settingsPage .sp-act .res"))).toBe("Working…");
    page.send({ type: "radioAction", action: "syncClock", state: "ok", text: "Its clock was 2 min behind; set it to this PC's time" }); await page.wait(20);
    expect(text(page.$("#settingsPage .sp-act .res"))).toBe("Its clock was 2 min behind; set it to this PC's time");

    let asked = "";
    page.window.confirm = (q: string) => { asked = q; return false; };
    const before = page.sent().length;
    page.click(page.$('[data-act="removeContacts"]'));
    expect(asked).toBe("Remove every contact from the radio? This can't be undone.");
    expect(page.sent()).toHaveLength(before);                                 // cancelled: not sent
    page.window.confirm = () => true;
    page.click(page.$('[data-act="removeContacts"]'));
    expect(page.sent().at(-1)).toEqual({ type: "radioAction", action: "removeContacts" });
    page.send({ type: "radioAction", action: "removeContacts", state: "running", done: 3, total: 9 }); await page.wait(20);
    expect(page.$$("#settingsPage .sp-act .res").map(text)).toContain("Working… 3 of 9");
    expect(page.$('[data-act="removeContacts"]').disabled).toBe(true);
    page.send({ type: "radioAction", action: "removeContacts", state: "fail", error: "Not done: the radio is busy" }); await page.wait(20);
    expect(text(page.$("#settingsPage .sp-act .res.err"))).toBe("Not done: the radio is busy");
    expect(page.errors).toEqual([]);
  });

  it("jumps to a section from the list, and picks the colour theme in Appearance", async () => {
    page = await bootPage({ api: radiosApi });
    page.send(snapshot({ radio: DD24, caps: { settings: true }, settings: MC, canEditSettings: false }));
    await page.wait(100);
    page.click(page.$("#setBtn")); await page.wait(20);
    expect(page.$('[data-act="syncClock"]').disabled).toBe(true);           // read-only on another PC
    const p = page;
    const nav = (t: string) => [...p.$$("#settingsPage .sp-nav button")].find((b: any) => text(b) === t);
    page.click(nav("Appearance"));
    expect(nav("Appearance").classList.contains("on")).toBe(true);
    expect(nav("Radio").classList.contains("on")).toBe(false);
    page.click(page.$('#settingsPage [data-theme-id="crimson"]'));
    expect(page.window.document.documentElement.dataset.theme).toBe("crimson");
    expect(page.$('#settingsPage [data-theme-id="crimson"]').getAttribute("aria-checked")).toBe("true");
    expect(page.errors).toEqual([]);
  });

  // Regression: Windows scans return no name; the page used the placeholder "(no name)" as the connect target,
  // which matches nothing, so unnamed radios could never be connected from the picker.
  it("connects to an unnamed Bluetooth radio by its id, not by the '(no name)' placeholder", async () => {
    const ble = [{ name: "(no name)", id: "3cdc7574036d", rssi: -58 }, { name: "Meshtastic_036c", id: "a4cb8fcbdd25", rssi: -70 }];
    page = await bootPage({ api: (url) => (url.pathname === "/api/radios/ble" ? { body: { radios: ble } } : radiosApi(url)) });
    page.send(snapshot({ radio: DD24 }));
    await page.wait(50);
    page.click(page.$("#radioBtn")); await page.wait(50);
    page.click(page.$("#pScan")); await page.wait(50);
    const rows = page.$$("#radios .opt").map((o) => text(o));
    expect(rows).toContainEqual(expect.stringMatching(/^3cdc7574036d signal -58 dBm/));
    expect(rows.join("|")).not.toContain("(no name)");
    page.click(page.$('#radios .opt[data-target="3cdc7574036d"]'));
    expect(page.sent()).toContainEqual({ type: "connect", mode: "ble", target: "3cdc7574036d" });
    expect(page.errors).toEqual([]);
  });

  it("shows the radio in use like a device panel: link, power, firmware, channel use, air time", async () => {
    page = await bootPage({ api: radiosApi });
    page.send(snapshot({ radio: DD24, firmware: "2.7.26.54e0d8d", nodes: [
      { num: ME, name: "Me", short: "036c", lat: 47, lon: -122, lastHeard: now, battery: 101, channelUtil: 12.5, airUtilTx: 0.4, hw: "THINKNODE M7", role: "CLIENT" },
      { num: A, name: "Alpha", short: "AL", lastHeard: now }] }));
    await page.wait(50);
    page.click(page.$("#radioBtn")); await page.wait(50);
    expect(text(page.$("#radios .rp-hd"))).toBe("036c Motomesh dd24 Connected · Bluetooth Meshtastic_dd24 ×");
    const stats = page.$$("#radios .rp-stats > div").map((d) => text(d));
    expect(stats).toEqual(["Power Plugged in", "Firmware 2.7.26 54e0d8d", "Channel util. 12.5%", "Air time TX 0.4%"]);
    expect(text(page.$("#radios .rp-hw"))).toBe("THINKNODE M7 · CLIENT");
    expect(text(page.$("#radios .opt.cur .active"))).toBe("Active");
    expect(page.$("#pNew").hidden).toBe(true);                                // connected: the ways to connect are tucked away...
    page.click(page.$("#pAdd"));
    expect(page.$("#pNew").hidden).toBe(false);                               // ...until asked for
    expect(page.$("#pAdd").getAttribute("aria-expanded")).toBe("true");

    page.send({ type: "link", link: { state: "reconnecting", label: "Bluetooth Meshtastic_dd24", attempt: 2, since: now } });
    page.send({ type: "firmware", firmware: "2.8.0.abc1234" });
    page.send({ type: "node", node: { num: ME, channelUtil: 31 } });
    await page.wait(20);
    expect(text(page.$("#radios .rp-hd small"))).toBe("Reconnecting… · Bluetooth Meshtastic_dd24");
    expect(page.$$("#radios .rp-stats > div").map((d) => text(d))).toContain("Firmware 2.8.0 abc1234");
    expect(page.$$("#radios .rp-stats > div").map((d) => text(d))).toContain("Channel util. 31%");

    page.send({ type: "firmware", firmware: "1.19.0.1-halo-keym, built 05-Dec-2026" }); // MeshCore: version, build, date
    await page.wait(20);
    const fw = page.$$("#radios .rp-stats > div").find((d) => text(d).startsWith("Firmware"))!;
    expect(text(fw)).toBe("Firmware 1.19.0.1 halo-keym");
    expect(fw.getAttribute("title")).toBe("1.19.0.1-halo-keym, built 05-Dec-2026");
    page.send({ type: "firmware", firmware: "v8 1 Dec 2026" });                       // older MeshCore: the version code
    await page.wait(20);
    expect(page.$$("#radios .rp-stats > div").map((d) => text(d))).toContain("Firmware v8 1 Dec 2026");
    expect(page.errors).toEqual([]);
  });

  it("lists likely radio USB ports first and tucks the computer's own ports away", async () => {
    const ports = [
      { path: "/dev/tty.usbmodem2101", manufacturer: "RAKwireless", likely: true },
      { path: "/dev/tty.debug-console", likely: false },
      { path: "/dev/tty.Bluetooth-Incoming-Port", likely: false },
    ];
    page = await bootPage({ api: (url) => (url.pathname === "/api/radios/serial" ? { body: { ports } } : radiosApi(url)) });
    page.send(snapshot({ radio: DD24 }));
    await page.wait(50);
    page.click(page.$("#radioBtn")); await page.wait(50);
    const visible = page.$$("#pNew > .opt").map((o) => o.dataset.target);
    expect(visible).toContain("/dev/tty.usbmodem2101");
    expect(visible).not.toContain("/dev/tty.debug-console");
    const other = page.$("#radios details.other");
    expect(text(other.querySelector("summary"))).toBe("Other ports (2) built into this computer, not a radio");
    expect(other.open).toBe(false);
    expect(page.errors).toEqual([]);
  });

  it("shows a server error in the picker", async () => {
    page = await bootPage({ api: radiosApi });
    page.send(snapshot({ radio: DD24 }));
    await page.wait(50);
    page.click(page.$("#radioBtn")); await page.wait(50);
    page.send({ type: "error", text: "Could not switch radio: That WiFi address doesn't look right" });
    await page.wait(20);
    expect(text(page.$("#radios .err"))).toBe("Could not switch radio: That WiFi address doesn't look right");
    expect(page.errors).toEqual([]);
  });

  it("reloads the page when the server switches to a different radio (not for the same one)", async () => {
    page = await bootPage({ api: radiosApi });
    page.evalInPage("reloadPage=()=>{window.__reloads=(window.__reloads||0)+1}");
    page.send(snapshot({ radio: DD24 }));
    page.send(snapshot({ radio: DD24 }));                              // same radio again (e.g. Live)
    await page.wait(50);
    expect(page.window.__reloads).toBeUndefined();
    page.send(snapshot({ radio: { ...DD24, key: "tcp:192.168.1.60", label: "WiFi 192.168.1.60" } }));
    await page.wait(20);
    expect(page.window.__reloads).toBe(1);
    expect(page.errors).toEqual([]);
  });
});

describe("refreshing nodes", () => {
  it("refreshes from the radio, offering to clear stale nodes first", async () => {
    page = await bootPage();
    page.send(snapshot({ staleDays: 10 }));
    await page.wait(100);
    let asked = "";
    page.window.confirm = (q: string) => { asked = q; return true; };
    page.click(page.$("#nRefresh"));
    expect(page.sent().at(-1)).toEqual({ type: "staleCount" });
    page.send({ type: "staleCount", count: 2, days: 10 });
    expect(asked).toMatch(/clear 2 nodes not heard in 10 days/);
    expect(page.sent().at(-1)).toEqual({ type: "refreshNodes", clearStale: true });

    page.send({ type: "nodesRefresh", state: "running" });
    expect(page.$("#nRefresh").disabled).toBe(true);
    page.evalInPage(`selectNode(${B},false)`);
    page.send({ type: "nodesRemoved", nums: [B] });
    page.send({ type: "nodesRefresh", state: "done", nodes: 2, added: 0, removed: 1 });
    await page.wait(50);
    expect(page.$("#nRefresh").disabled).toBe(false);
    expect(page.$$("#nodes .row").length).toBe(2);
    expect(page.$("#card").classList.contains("show")).toBe(false); // its card closed
    expect(text(page.$("#status"))).toMatch(/Node list refreshed: 2 nodes, 1 stale cleared/);
    expect(page.errors).toEqual([]);
  });

  it("just refreshes when nothing is stale, or when the clear is declined", async () => {
    page = await bootPage();
    page.send(snapshot());
    await page.wait(50);
    let asked = 0;
    page.window.confirm = () => { asked++; return false; };
    page.click(page.$("#nRefresh"));
    page.send({ type: "staleCount", count: 0, days: 7 });
    expect(asked).toBe(0);
    expect(page.sent().at(-1)).toEqual({ type: "refreshNodes", clearStale: false });
    page.click(page.$("#nRefresh"));
    page.send({ type: "staleCount", count: 3, days: 7 });
    expect(asked).toBe(1);
    expect(page.sent().at(-1)).toEqual({ type: "refreshNodes", clearStale: false });
  });

  it("scans the mesh, then waits out the cooldown", async () => {
    page = await bootPage();
    page.send(snapshot());
    await page.wait(50);
    page.click(page.$("#nScan"));
    expect(page.sent().at(-1)).toEqual({ type: "scanNodes" });
    page.send({ type: "scan", state: "sent", readyAt: Date.now() + 10 * 60e3 });
    expect(page.$("#nScan").disabled).toBe(true);
    expect(text(page.$("#nScan"))).toBe("Scanning…");
    page.send({ type: "scan", state: "done", added: 2, readyAt: Date.now() + 8 * 60e3 });
    expect(text(page.$("#nScan"))).toBe("Scan 8 min");
    expect(text(page.$("#status"))).toMatch(/Scan done: 2 new nodes/);
    expect(page.errors).toEqual([]);
  });

  it("refreshes one node from its card", async () => {
    page = await bootPage();
    page.send(snapshot());
    await page.wait(50);
    page.evalInPage(`selectNode(${B},false)`);
    page.click(page.$("#card [data-refresh]"));
    expect(page.sent().at(-1)).toEqual({ type: "refreshNode", num: B });
    page.send({ type: "nodeRefresh", num: B, state: "sending" });
    expect(text(page.$("#card"))).toMatch(/Asking for info…/);
    expect(page.$("#card [data-refresh]")).toBeNull();
    page.send({ type: "nodeRefresh", num: B, state: "fail", error: "No response within 60s" });
    expect(text(page.$("#card"))).toMatch(/Refresh: No response within 60s/);
    expect(page.$("#card [data-refresh]")).toBeNull(); // still cooling down
    expect(page.errors).toEqual([]);
  });

  it("saves the stale-node setting from the settings panel", async () => {
    page = await bootPage();
    page.send(snapshot({ staleDays: 14 }));
    await page.wait(50);
    page.click(page.$("#alertCfgBtn"));
    const input = page.$("#alertCfg [data-stale]");
    expect(input.value).toBe("14");
    input.value = "30";
    input.dispatchEvent(new page.window.Event("change", { bubbles: true }));
    expect(page.sent().at(-1)).toEqual({ type: "staleDays", days: 30 });
    expect(page.sent().some((m: any) => m.type === "radioAlerts")).toBe(false);
  });
});

describe("channels dialog", () => {
  const CHANS = [{ index: 0, name: "Public", role: "primary", named: true, kind: "public" }, { index: 1, name: "#hikers", role: "secondary", named: true, kind: "hashtag" },
    { index: 2, name: "Family", role: "secondary", named: true, kind: "private" }];
  let pg: Page;
  const open = async (extra: object = {}) => {
    pg = page = await bootPage({});
    pg.send(snapshot({ kind: "meshcore", caps: { channels: true }, channels: CHANS, canEditSettings: true, ...extra }));
    await pg.wait(50);
    pg.click(pg.$("#chAdd"));
    await pg.wait(20);
  };
  const rows = () => pg.$$("#chdlg .cl li").map((l: any) => text(l.querySelector(".row")));
  const type = (id: string, v: string) => { const i = pg.$("#" + id); i.value = v; i.dispatchEvent(new pg.window.Event("input", { bubbles: true })); };
  const submit = () => pg.$("#cdForm").dispatchEvent(new pg.window.Event("submit", { bubbles: true, cancelable: true }));

  it("lists the radio's channels and adds a hashtag channel, then shows it", async () => {
    await open();
    expect(pg.$("#chdlg").classList.contains("show")).toBe(true);
    expect(rows()).toEqual(["🌐Publicslot 0 ShareRemove", "##hikersslot 1 ShareRemove", "🔒Familyslot 2 ShareRenameRemove"]);
    expect(pg.$$("#chdlg [data-cm]").map((b: any) => text(b))).toEqual(["Hashtag", "New private", "Join with key", "Paste a link"]); // Public is there already
    type("cdTag", "Trail Crew");
    expect(text(pg.$("#cdTagHint"))).toContain("Adds #trail crew");
    type("cdTag", "Trail");
    submit();
    expect(pg.sent()).toContainEqual({ type: "addChannel", channel: { kind: "hashtag", name: "Trail" } });
    expect(text(pg.$("#chdlg .go"))).toBe("Adding…");
    pg.send({ type: "channels", channels: [...CHANS, { index: 3, name: "#trail", role: "secondary", named: true, kind: "hashtag" }] });
    pg.send({ type: "channelAdded", index: 3, name: "#trail" });
    await pg.wait(20);
    expect(pg.$("#chdlg li.new")).toBeTruthy();
    expect(text(pg.$("#msgtabs button.on"))).toBe("#trail");                     // its tab opens
    expect(pg.$("#cdTag").value).toBe("");                                        // ready for another
    expect(pg.errors).toEqual([]);
  });

  it("joins with a key or a link, and shows the radio's answer when it refuses", async () => {
    await open();
    pg.click(pg.$('[data-cm="join"]'));
    type("cdName", "Team");
    submit();
    expect(text(pg.$("#chdlg .err"))).toMatch(/Paste the channel's key/);         // not sent without a key
    type("cdKey", "ab".repeat(16));
    submit();
    expect(pg.sent()).toContainEqual({ type: "addChannel", channel: { kind: "private", name: "Team", key: "ab".repeat(16) } });
    pg.send({ type: "error", text: "Channel not added: The radio already has this channel: “Family”" });
    await pg.wait(10);
    expect(text(pg.$("#chdlg .err"))).toBe("The radio already has this channel: “Family”");
    expect(pg.$("#cdKey").value).toBe("ab".repeat(16));                           // what was typed stays
    pg.click(pg.$('[data-cm="link"]'));
    type("cdLink", "meshcore://channel/add?name=X&secret=" + "cd".repeat(16));
    submit();
    expect(pg.sent()).toContainEqual({ type: "addChannel", channel: { kind: "link", link: "meshcore://channel/add?name=X&secret=" + "cd".repeat(16) } });
    expect(pg.errors).toEqual([]);
  });

  it("shares, renames and removes a channel, after asking", async () => {
    await open();
    pg.click(pg.$('[data-cd="share"][data-i="2"]'));
    expect(pg.sent()).toContainEqual({ type: "shareChannel", index: 2 });
    pg.send({ type: "channelShare", index: 2, name: "Family", key: "11".repeat(16), link: "meshcore://channel/add?name=Family&secret=" + "11".repeat(16) });
    await pg.wait(10);
    expect(pg.$$("#chdlg .sub code").map((c: any) => text(c))).toEqual(["11".repeat(16), "meshcore://channel/add?name=Family&secret=" + "11".repeat(16)]);
    pg.click(pg.$('[data-cd="rename"][data-i="2"]'));
    type("cdRename", "Kin");
    pg.click(pg.$('[data-cd="rnyes"]'));
    expect(pg.sent()).toContainEqual({ type: "renameChannel", index: 2, name: "Kin" });
    pg.send({ type: "channelSaved", index: 2 });
    await pg.wait(10);
    pg.click(pg.$('[data-cd="rm"][data-i="1"]'));
    expect(text(pg.$("#chdlg .sub"))).toMatch(/^Remove “#hikers” from the radio\? Its saved messages stay/);
    expect(pg.sent().filter((m: any) => m.type === "removeChannel")).toEqual([]);   // only once confirmed
    pg.click(pg.$('[data-cd="rmyes"]'));
    expect(pg.sent()).toContainEqual({ type: "removeChannel", index: 1 });
    pg.$("#chdlg").dispatchEvent(new pg.window.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    expect(pg.$("#chdlg").classList.contains("show")).toBe(false);
    expect(pg.errors).toEqual([]);
  });

  it("only lists the channels away from the PC running Watch, and has no + on radios whose channels can't change", async () => {
    await open({ canEditSettings: false });
    expect(rows()).toEqual(["🌐Publicslot 0", "##hikersslot 1", "🔒Familyslot 2"]);
    expect(pg.$("#cdForm")).toBeNull();
    expect(text(pg.$("#chdlg .hint"))).toBe("Channels can only be changed on the PC running Watch.");
    pg = page = await bootPage({});
    pg.send(snapshot({ channels: CHANS }));                                       // a Meshtastic radio
    await pg.wait(50);
    expect(pg.$("#chAdd")).toBeNull();
    expect(pg.errors).toEqual([]);
  });
});

describe("readings table", () => {
  const readingsApi = (url: URL) => url.pathname === "/api/readings"
    ? { body: { environment: [{ num: B, time: now - 60e3, temperature: 21.5, humidity: 48.2, pressure: 1013.4 }] } } : api([])(url);
  const cells = (p: Page) => p.$$("#rtable tbody tr").map((r: any) => [...r.children].map((td: any) => text(td)));
  const heads = (p: Page) => p.$$("#rtable th").map((t: any) => text(t).replace(/ [▴▾]$/, ""));

  it("shows every node's readings in a table over the map, sorted by a clicked column and remembered", async () => {
    page = await bootPage({ api: readingsApi });
    page.send(snapshot({ nodes: [
      { num: ME, name: "Base", short: "BASE", lastHeard: now, battery: 101, voltage: 4.9, lat: 47.0, lon: -122.0 },
      { num: A, name: "Alpha", short: "AL", lastHeard: now - 3600e3, battery: 15, voltage: 3.5, snr: 6.25, hopsAway: 0, role: "ROUTER", lat: 47.1, lon: -122.0 },
      { num: B, name: "Bravo", short: "BR", lastHeard: now - 60e3, battery: 80, snr: -4, hopsAway: 2, channelUtil: 12.5 },
    ] }));
    await page.wait(100);
    page.click(page.$("#nTable"));
    await page.wait(50);
    expect(page.$("#rtable").classList.contains("show")).toBe(true);
    expect(page.$("#nTable").getAttribute("aria-expanded")).toBe("true");
    // Only columns something reported (no air time here); sensor values from the history
    expect(heads(page)).toEqual(["Node", "Role", "Heard", "Hops", "Signal", "Distance", "Battery", "Voltage", "Ch. use", "Temp.", "Humidity", "Pressure"]);
    expect(cells(page).map((r: string[]) => r[0])).toEqual(["BASEBase", "BRBravo", "ALAlpha"]); // most recently heard first
    const bravo = cells(page)[1];
    expect(bravo.slice(2, 5)).toEqual(["1m ago", "2", "-4 dB"]);
    expect(bravo.slice(-3)).toEqual([expect.stringMatching(/^(21\.5 °C|70\.7 °F)$/), "48%", "1013 hPa"]);
    expect(cells(page)[2][5]).toBe("11 km");
    expect(page.$$("#rtable tbody tr")[2].children[6].classList.contains("low")).toBe(true); // 15%: low battery in red
    page.click(page.$('[data-rts="battery"]'));                                    // most first
    expect(cells(page).map((r: string[]) => r[6])).toEqual(["Plugged in", "80%", "15%"]);
    page.click(page.$('[data-rts="battery"]'));                                    // again: least first
    expect(cells(page).map((r: string[]) => r[6])).toEqual(["15%", "80%", "Plugged in"]);
    page.click(page.$('[data-rts="snr"]'));                                        // this radio has none: always last
    expect(cells(page).map((r: string[]) => r[4])).toEqual(["6.25 dB", "-4 dB", "—"]);
    expect(JSON.parse(page.window.localStorage.getItem("readingsSort"))).toEqual({ key: "snr", dir: -1 });
    expect(page.$("#rtable th.on").getAttribute("aria-sort")).toBe("descending");
    expect(page.errors).toEqual([]);
  });

  it("filters by name or ID, follows node updates, and opens a node's card from its row", async () => {
    page = await bootPage({ api: readingsApi });
    page.send(snapshot());
    await page.wait(100);
    page.click(page.$("#nTable"));
    await page.wait(50);
    const n = cells(page).length;
    const q = page.$("#rtq");
    q.value = "alp"; q.dispatchEvent(new page.window.Event("input", { bubbles: true }));
    expect(cells(page).map((r: string[]) => r[0])).toEqual([expect.stringContaining("Alpha")]);
    expect(text(page.$("#rtable .rt-hd small"))).toBe(`1 of ${n} nodes`);
    page.send({ type: "node", node: { num: A, name: "Alpha", short: "AL", lastHeard: Date.now(), battery: 42 } });
    await page.wait(50);
    expect(cells(page)[0]).toContain("42%");
    page.click(page.$$("#rtable tbody tr")[0]);
    expect(page.$("#rtable").classList.contains("show")).toBe(false);              // closes, and shows the node
    expect(page.$("#card").classList.contains("show")).toBe(true);
    expect(text(page.$("#card"))).toContain("Alpha");
    page.click(page.$("#nTable"));
    await page.wait(20);
    expect(page.$("#rtq").value).toBe("alp");                                       // the search is kept
    page.$("#rtable").dispatchEvent(new page.window.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    expect(page.$("#rtable").classList.contains("show")).toBe(false);
    expect(page.errors).toEqual([]);
  });
});

describe("mesh health report", () => {
  const report = { time: now, nodes: 3, issues: [
    { kind: "battery", nums: [A], battery: 15 },
    { kind: "quiet", nums: [B], lastHeard: now - 30 * 3600e3, quietMs: 30 * 3600e3 },
    { kind: "weak", nums: [A, B], snr: -12.5, last: now - 120e3 },
    { kind: "name", nums: [A, 0x7777], name: "Alpha" },
    { kind: "future", nums: [A] },                                                // a kind this page doesn't know: left out
  ] };
  let calls = 0, answer: any = report;
  const healthApi = (url: URL) => {
    if (url.pathname === "/api/health") { calls++; return answer instanceof Error ? { status: 500, body: {} } : { body: answer }; }
    return api([])(url);
  };

  it("lists what needs a look, grouped, with names that open the node", async () => {
    calls = 0; answer = report;
    page = await bootPage({ api: healthApi });
    page.send(snapshot());
    await page.wait(100);
    expect(calls).toBe(0);                                                          // only checked when opened
    page.click(page.$("#nHealth"));
    await page.wait(50);
    expect(page.$("#health").classList.contains("show")).toBe(true);
    expect(page.$("#nHealth").getAttribute("aria-expanded")).toBe("true");
    expect(calls).toBe(1);
    expect(page.$$("#health h4").map((h: any) => text(h))).toEqual(["Low batteries 1", "Repeaters gone quiet 1", "Weak links 1", "Duplicate names 1"]);
    expect(text(page.$("#health .rt-hd small"))).toMatch(/^4 to look at · checked /);
    const items = page.$$("#health li").map((l: any) => text(l));
    expect(items[0]).toBe("Alpha 15%");
    expect(items[1]).toMatch(/^Bravo not heard for 30 h, last /);
    expect(items[2]).toBe("Alpha ↔ Bravo -12.5 dB 2m ago");
    expect(items[3]).toContain("!00007777");                                        // an unknown node shows by its ID
    page.click(page.$("#nTable"));                                                  // the table takes its place
    expect(page.$("#health").classList.contains("show")).toBe(false);
    page.click(page.$("#nHealth"));
    expect(page.$("#rtable").classList.contains("show")).toBe(false);
    await page.wait(50);
    page.click(page.$$('#health [data-hn]')[1]);                                    // Bravo
    expect(page.$("#health").classList.contains("show")).toBe(false);
    expect(text(page.$("#card"))).toContain("Bravo");
    expect(page.errors).toEqual([]);
  });

  it("says when all is clear, checks again on request, and closes with Esc", async () => {
    calls = 0; answer = { time: now, nodes: 3, issues: [] };
    page = await bootPage({ api: healthApi });
    page.send(snapshot());
    await page.wait(100);
    page.click(page.$("#nHealth"));
    await page.wait(50);
    expect(text(page.$("#health .ok"))).toBe("✓ Nothing to report across 3 nodes.");
    answer = new Error("down");
    page.click(page.$("#hlRefresh"));
    await page.wait(50);
    expect(calls).toBe(2);
    expect(text(page.$("#health .rt-hd"))).toContain("Could not check the mesh");  // the last report stays
    expect(page.$("#health .ok")).toBeTruthy();
    page.$("#health").dispatchEvent(new page.window.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    expect(page.$("#health").classList.contains("show")).toBe(false);
    expect(page.errors).toEqual([]);
  });
});

describe("panel layout", () => {
  const saved = (p: Page) => JSON.parse(p.window.localStorage.getItem("layout") || "{}");

  const shownTab = (p: Page) => p.$$("#right .sec:not(.off)").map((e: any) => e.dataset.sec);
  const tab = (p: Page, s: string) => p.$(`#sideTabs [data-side="${s}"]`);

  it("shows one of Messages, Alerts and Traffic at a time, from its tab, and remembers it", async () => {
    page = await bootPage();
    page.send(snapshot());
    await page.wait(200);
    expect(shownTab(page)).toEqual(["messages"]);                 // Messages first
    expect(tab(page, "messages").getAttribute("aria-selected")).toBe("true");
    page.click(tab(page, "traffic"));
    expect(shownTab(page)).toEqual(["traffic"]);
    expect(tab(page, "traffic").classList.contains("on")).toBe(true);
    expect(tab(page, "messages").getAttribute("aria-selected")).toBe("false");
    expect(saved(page).tab).toBe("traffic");
    expect(page.window.location.hash).toBe("#traffic");           // can be bookmarked
    page.click(tab(page, "alerts"));
    expect(shownTab(page)).toEqual(["alerts"]);
    expect(page.$$("#right .vgut, #right button.fold").length).toBe(0);
    expect(page.errors).toEqual([]);
  });

  it("opens the tab the address names", async () => {
    page = await bootPage({ url: "http://localhost:3000/#alerts" });
    page.send(snapshot());
    await page.wait(200);
    expect(shownTab(page)).toEqual(["alerts"]);
    expect(page.errors).toEqual([]);
  });

  it("counts packets and alerts on their tabs, and flashes Alerts when one comes in on another tab", async () => {
    page = await bootPage();
    page.send(snapshot({ packets: [] }));
    await page.wait(200);
    page.send({ type: "packet", time: Date.now(), from: A, to: BCAST, relay: null, hops: 0, port: "TEXT_MESSAGE_APP", mqtt: false });
    page.send({ type: "alert", alert: { id: 1, time: Date.now(), num: A, kind: "back", text: "Alpha is back" } });
    await page.wait(50);
    expect(text(page.$("#fcount"))).toBe("1");
    expect(text(page.$("#acount"))).toBe("1");
    expect(tab(page, "alerts").classList.contains("ping")).toBe(true);
    page.click(tab(page, "alerts"));
    expect(tab(page, "alerts").classList.contains("ping")).toBe(false);
    page.send({ type: "alert", alert: { id: 2, time: Date.now(), num: A, kind: "quiet", text: "Alpha went quiet" } });
    await page.wait(50);
    expect(tab(page, "alerts").classList.contains("ping")).toBe(false);  // already looking at them
    expect(text(page.$("#acount"))).toBe("2");
    expect(page.errors).toEqual([]);
  });

  it("hides and shows a side column from the map's edge", async () => {
    page = await bootPage();
    page.send(snapshot());
    await page.wait(200);
    const body = page.window.document.body;
    page.click(page.$("#edgeL"));
    expect(body.classList.contains("noLeft")).toBe(true);
    expect(body.style.getPropertyValue("--lw")).toBe("0px");
    expect(saved(page).left).toBe(false);
    page.click(page.$("#edgeR"));
    expect(body.classList.contains("noRight")).toBe(true);
    page.click(page.$("#edgeL"));
    expect(body.classList.contains("noLeft")).toBe(false);
    expect(body.style.getPropertyValue("--lw")).not.toBe("0px");
    expect(page.errors).toEqual([]);
  });

  it("restores a saved layout on a fresh page", async () => {
    page = await bootPage({ localStorage: { layout: JSON.stringify({ right: false, rw: 420, tab: "alerts", timeline: false }) } });
    page.send(snapshot());
    await page.wait(200);
    expect(page.window.document.body.classList.contains("noRight")).toBe(true);
    expect(shownTab(page)).toEqual(["alerts"]);
    expect(page.$("#timeline").classList.contains("folded")).toBe(true);
    expect(text(page.$("#tlFold"))).toBe("Timeline ▸");
    page.click(page.$("#edgeR"));
    expect(page.window.document.body.style.getPropertyValue("--rw")).toBe("420px");
    page.click(page.$("#tlFold"));
    expect(page.$("#timeline").classList.contains("folded")).toBe(false);
    expect(saved(page).timeline).toBe(true);
    expect(page.errors).toEqual([]);
  });

  it("ignores a broken saved layout", async () => {
    page = await bootPage({ localStorage: { layout: "{not json" } });
    page.send(snapshot());
    await page.wait(200);
    expect(page.window.document.body.classList.contains("noLeft")).toBe(false);
    expect(shownTab(page)).toEqual(["messages"]);
    expect(page.errors).toEqual([]);
  });

  it("counts unread messages on the Messages tab while another tab is open", async () => {
    page = await bootPage();
    page.send(snapshot());
    await page.wait(200);
    expect(text(page.$("#mcount"))).toBe("");
    page.click(tab(page, "traffic"));
    page.send({ type: "text", time: Date.now(), from: A, to: BCAST, channel: 0, text: "while on Traffic" });
    await page.wait(100);
    expect(text(page.$("#mcount"))).toBe("1");
    page.click(tab(page, "messages"));                             // opening it reads them
    await page.wait(50);
    expect(text(page.$("#mcount"))).toBe("");
    expect(page.errors).toEqual([]);
  });

  it("drops the Traffic tab for a radio without traffic, showing Messages if Traffic was open", async () => {
    page = await bootPage({ localStorage: { layout: JSON.stringify({ tab: "traffic" }) } });
    page.send(snapshot({ caps: { traffic: false, neighbors: false, ping: false, favorites: false, refresh: false, scan: false } }));
    await page.wait(200);
    expect(page.$("#trafficBox").style.display).toBe("none");
    expect(tab(page, "traffic").hidden).toBe(true);
    expect(shownTab(page)).toEqual(["messages"]);
    expect(page.errors).toEqual([]);
  });
});

describe("traffic animation", () => {
  it("keeps running when a frame's time is a little before an animation started (as Chrome can report it)", async () => {
    page = await bootPage();
    const w = page.window;
    w.requestAnimationFrame = (cb: (t: number) => void) => w.setTimeout(() => cb(w.performance.now() - 40), 16);
    page.send(snapshot({ packets: [] }));
    await page.wait(200);
    page.send({ type: "packet", time: now, from: A, to: BCAST, relay: null, hops: 0, port: "TEXT_MESSAGE_APP", snr: 5, mqtt: false });
    await page.wait(100);
    expect(w.eval("anims.length")).toBe(1);
    await page.wait(900 + 1600 + 400);                           // one hop, then the fade
    expect(page.errors).toEqual([]);
    expect(w.eval("anims.length + pulses.length")).toBe(0);      // finished, not frozen part way
  });
});

describe("traffic rows", () => {
  it("shows a packet's region, how long ago it was heard, and Meshtastic's own packet types", async () => {
    page = await bootPage();
    page.send(snapshot({ packets: [] }));
    await page.wait(200);
    expect(page.$$("#legend .k[data-k] .tn").map((e: any) => e.firstChild.textContent))
      .toEqual(["Messages", "Position", "Node info", "Telemetry", "Routing / acks", "Traceroute / neighbors", "Encrypted / other"]);
    page.send({ type: "packet", time: Date.now() - 75e3, from: A, to: BCAST, relay: null, hops: 1, port: "ADVERT", mqtt: false, region: "sea" });
    page.send({ type: "packet", time: Date.now() - 5e3, from: A, to: BCAST, relay: null, hops: 1, port: "ADVERT", mqtt: false, region: "" });
    page.send({ type: "packet", time: Date.now(), from: B, to: BCAST, relay: null, hops: 0, port: "POSITION_APP", mqtt: false });
    await page.wait(50);
    const rows = page.$$("#feed .row");
    expect(text(rows[0])).toMatch(/^\d+s ago⌖ position 0→ Bravo → all$/);
    expect(rows[0].querySelector(".rg")).toBeNull();                              // not tagged with a region
    expect(text(rows[1].querySelector(".rg"))).toBe("?");
    expect(rows[1].querySelector(".rg").title).toMatch(/isn't in your list/);
    expect(text(rows[2].querySelector(".rg"))).toBe("sea");
    expect(text(rows[2].querySelector("time"))).toBe("1m ago");
    expect(page.errors).toEqual([]);
  });

  it("tags packets heard on a MediaMesh radio's second radio, and can show only those or only the main radio's", async () => {
    page = await bootPage();
    page.send(snapshot({ packets: [{ time: Date.now() - 60e3, from: A, to: BCAST, relay: null, hops: 1, port: "ADVERT", mqtt: false, pid: "old" }] }));
    await page.wait(200);
    const sel = page.$("#feedRadio");
    expect(sel.hidden).toBe(true);                                               // nothing heard on a second radio yet
    page.send({ type: "packet", time: Date.now(), from: B, to: BCAST, relay: null, hops: 0, port: "ADVERT", mqtt: false, pid: "mm", radio2: true });
    page.send({ type: "packet", time: Date.now(), from: A, to: BCAST, relay: null, hops: 2, port: "ADVERT", mqtt: false, pid: "old", repeat: true, radio2: true });
    await page.wait(50);
    expect(sel.hidden).toBe(false);
    const pg = page, rows = pg.$$("#feed .row"), shown = () => rows.filter((r: any) => pg.window.getComputedStyle(r).display !== "none").length;
    expect(text(rows[0].querySelector(".rg.mm"))).toBe("MM");
    expect(text(rows[1].querySelector(".rg.mm"))).toBe("MM");                   // a copy came in on the second radio too
    expect([...rows[1].classList]).toEqual(expect.arrayContaining(["r1", "r2"]));
    const pick = (v: string) => { sel.value = v; sel.dispatchEvent(new pg.window.Event("change", { bubbles: true })); };
    pick("r2");
    expect(shown()).toBe(2);
    pick("r1");
    expect(shown()).toBe(1);                                                     // only the one the main radio heard
    expect(page.window.localStorage.getItem("feedRadio")).toBe("r1");
    pick("");
    expect(shown()).toBe(2);
    expect(page.errors).toEqual([]);
  });

  it("shows MediaMesh traffic on the map: a hollow dot, a radio choice for packets and links, and the nodes it heard", async () => {
    page = await bootPage();
    page.send(snapshot({ links: [{ a: ME, b: A, count: 4, last: now - 60e3, snr: -9, heard1: 4 }] }));
    await page.wait(200);
    expect(page.$("#mr")).toBeNull();                                                    // no second radio heard yet
    expect(page.$$("#chips button").map((b: any) => b.dataset.f)).not.toContain("mm");
    page.send({ type: "node", node: { num: B, name: "Bravo", lat: 47.2, lon: -122.2, lastHeard: Date.now(), mm: Date.now() - 120e3 } });
    page.send({ type: "packet", time: Date.now(), from: B, to: BCAST, relay: null, hops: 0, port: "ADVERT", mqtt: false, pid: "mm", radio2: true, snr: 3 });
    await page.wait(50);
    const w = page.window as any, dots = () => w.eval("anims.map(a => a.hollow)");
    expect(dots()).toEqual([true]);                                                      // its dot is a ring
    expect(page.$("#mr")).not.toBeNull();
    const lines = () => w.eval(`[...links.values()].filter(l => map.hasLayer(l.line)).map(l => l.x === ${A} || l.y === ${A} ? "A" : "B").sort()`);
    expect(lines()).toEqual(["A", "B"]);
    const pick = (v: string) => { const s = page!.$("#mr"); s.value = v; s.dispatchEvent(new w.Event("change", { bubbles: true })); };
    pick("r2");
    expect(lines()).toEqual(["B"]);
    expect(w.localStorage.getItem("mapRadio")).toBe("r2");
    page.send({ type: "packet", time: Date.now(), from: A, to: BCAST, relay: null, hops: 0, port: "ADVERT", mqtt: false, pid: "main" });
    await page.wait(20);
    expect(dots()).toEqual([true]);                                                      // the main radio's packet isn't animated
    pick("r1");
    expect(lines()).toEqual(["A"]);
    pick("");
    page.click(page.$('#chips [data-f="mm"]')); await page.wait(30);
    expect(page.$$("#nodes .row").length).toBe(1);
    page.click(page.$(`#nodes .row[data-n="${B}"]`));
    expect(text(page.$("#card"))).toContain("Heard on MediaMesh 2m ago");
    expect(page.errors).toEqual([]);
  });
});

describe("packet routes", () => {
  const C = 0x444444cc;
  const routed = () => snapshot({ packets: [], links: [], nodes: [...snapshot().nodes, { num: C, name: "Charlie", lat: 47.3, lon: -122.3, lastHeard: now }] });

  it("animates a packet along every repeater it passed, and links only the hop this radio heard", async () => {
    page = await bootPage();
    page.send(routed());
    await page.wait(200);
    page.send({ type: "packet", time: Date.now(), from: A, to: BCAST, relay: B, hops: 2, route: [C, B], port: "GRP_TXT", snr: 4, mqtt: false });
    await page.wait(50);
    const w = page.window;
    expect(w.eval("anims.length")).toBe(1);
    expect(w.eval("anims[0].segs.map(s => [s.from, s.to])")).toEqual([[A, C], [C, B], [B, ME]]);
    expect(w.eval("[...links.values()].map(l => [l.x, l.y])")).toEqual([[B, ME]]); // not A-C or C-B: those were the repeaters' hops
    expect(page.errors).toEqual([]);
  });

  it("replays a saved route from the timeline", async () => {
    page = await bootPage();
    page.send(routed());
    await page.wait(200);
    page.window.eval(`traffic(${JSON.stringify({ type: "packet", time: now - 1000, from: A, to: BCAST, relay: B, hops: 2, route: [C, B], port: "GRP_TXT", mqtt: false })}, 'replay')`);
    expect(page.window.eval("anims.at(-1).segs.length")).toBe(3);
    expect(page.errors).toEqual([]);
  });
});

describe("MeshCore radios", () => {
  const MC = { key: "meshcore:serial:COM5", connection: { kind: "meshcore", mode: "serial", target: "COM5" }, label: "MeshCore USB COM5", nodeNum: ME, name: "Demo Base", history: "data/radios/11111111.db" };
  const MC_CAPS = { traffic: true, neighbors: false, ping: true, favorites: false, refresh: false, scan: true };
  const mcApi = (url: URL) => {
    if (url.pathname === "/api/radios") return { body: { current: MC, recent: [
      { kind: "meshcore", mode: "serial", target: "COM5", nodeNum: ME, name: "Demo Base", lastUsed: 2 },
      { mode: "serial", target: "COM4", nodeNum: A, name: "Homebase", lastUsed: 1 }] } };
    if (url.pathname === "/api/radios/serial") return { body: { ports: [{ path: "COM7", manufacturer: "Silicon Labs" }] } };
    if (url.pathname === "/api/radios/ble") return { body: { radios: [{ name: "MeshCore-Base", id: "y", rssi: -61 }] } };
    return api([])(url);
  };

  it("shows the route a failed trace was sent along, on the card and as a dashed line on the map", async () => {
    page = await bootPage({ api: mcApi });
    page.send(snapshot({ radio: MC, kind: "meshcore", caps: MC_CAPS, packets: [], links: [], pings: [], neighbors: [] }));
    await page.wait(50);
    page.evalInPage(`selectNode(${B},false)`);
    page.click(page.$(`#card [data-ping="${B}"]`));
    page.send({ type: "ping", num: B, state: "sending", t0: Date.now() });
    page.send({ type: "ping", num: B, state: "fail", error: "No answer within 13s: the route its last advert took (2 hops) may no longer work",
      route: [A, 0xffffffff], routeBack: [0xffffffff, A], hops: ["22", "99"] });
    await page.wait(20);
    expect(text(page.$("#card .hop.tried"))).toBe("Tried: You → AL → ?99 → Bravo, and back the same way");
    expect(page.evalInPage<number>("triedLayer.getLayers().length")).toBe(2); // you → Alpha → Bravo (the unknown hop has no position)
    page.evalInPage("clearDm()");
    expect(page.evalInPage<number>("triedLayer.getLayers().length")).toBe(0);

    // a saved failed trace still shows its route after a reload (unknown hops as "?")
    page.send(snapshot({ radio: MC, kind: "meshcore", caps: MC_CAPS, packets: [], links: [], neighbors: [],
      pings: [{ time: Date.now() - 5e3, num: B, ok: false, error: "No answer", route: [A], routeBack: [A] }] }));
    await page.wait(20);
    page.evalInPage(`selectNode(${B},false)`);
    expect(text(page.$("#card .hop.tried"))).toBe("Tried: You → AL → Bravo, and back the same way");
    expect(page.errors).toEqual([]);
  });

  it("hides what a MeshCore radio can't do, and names channel senders it only knows by name", async () => {
    page = await bootPage({ api: mcApi });
    page.send(snapshot({ radio: MC, kind: "meshcore", caps: MC_CAPS, packets: [], links: [], pings: [], neighbors: [],
      messages: [{ type: "text", time: now - 10e3, from: 0, to: BCAST, channel: 0, text: "anyone on?", fromName: "Stranger" }] }));
    await page.wait(400);
    expect(text(page.$("#nScan"))).toBe("Advert");                         // Scan sends this radio's advert
    expect(page.$("#nScan").title).toMatch(/^Send this radio's advert across the mesh/);
    expect(page.$("#nRefresh").style.display).toBe("");                     // re-reading the contacts works
    expect(page.$("[data-nb]")).toBeNull();                                  // no neighbor reports
    expect(page.$("#legend .dl")).not.toBeNull();
    expect(text(page.$("#msgs .row"))).toContain("Stranger");
    page.click(page.$(`#nodes .row[data-n="${A}"]`));
    await page.wait(50);
    expect(page.$("#card [data-ping]")).not.toBeNull();                    // ping: a trace or path discovery
    page.click(page.$("#card [data-ping]"));
    expect(page.sent().at(-1)).toEqual({ type: "ping", num: A });
    page.send({ type: "ping", num: A, state: "sending", t0: Date.now() });
    await page.wait(30);
    expect(page.$("#card button[disabled]")?.textContent).toBe("Pinging…");
    page.send({ type: "ping", num: A, state: "ok", rtt: 3400, route: [B], routeBack: [B, BCAST], snrTowards: [], snrBack: [] });
    await page.wait(30);
    expect(text(page.$("#card .pr.ok"))).toBe("✓ 3.4s round trip · 2 hops there, 3 back");
    expect(page.$("#card .hop").innerHTML.split("<br>").map((h: string) => h.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim()))
      .toEqual(["There: You → Bravo → AL", "Back: AL → Bravo → ? → You"]);
    expect(page.$("#card [data-ping]")?.title ?? page.$("#card button[title*=ping]")?.title).toMatch(/to spare the mesh/);
    expect(page.$("#card [data-refresh]")).toBeNull();
    expect(page.$("#card [data-fav]")).not.toBeNull();                       // favorites stay (kept in the app)
    expect(page.errors).toEqual([]);
  });

  it("shows teammates with their team colour, callsign and SOS, and a Team filter", async () => {
    page = await bootPage({ api: mcApi });
    const team = { callsign: "Echo-2", role: "Medic", color: "#009688", status: "Need help", battery: 64, speed: 1.5, heading: 90, channel: 0, at: now - 120e3 };
    page.send(snapshot({ radio: MC, kind: "meshcore", caps: MC_CAPS, packets: [], links: [], pings: [], neighbors: [],
      nodes: [{ num: ME, name: "Me", lat: 47, lon: -122, lastHeard: now }, { num: A, name: "Alpha", short: "AL", lat: 47.1, lon: -122.1, lastHeard: now, team },
        { num: B, name: "Bravo", lat: 47.2, lon: -122.2, lastHeard: now }] }));
    await page.wait(400);
    const mk = page.$(".mk.team");
    expect(mk.style.getPropertyValue("--tc")).toBe("#009688");                // a ring in its team colour
    expect(page.$(".mk.sos")).toBeNull();
    expect(page.$(`#nodes .row[data-n="${A}"] .tdot`).title).toBe("Team: Echo-2 · Medic · Need help");
    page.click(page.$('#chips [data-f="team"]')); await page.wait(30);
    expect(page.$$("#nodes .row").map((r: any) => +r.dataset.n)).toEqual([A]);
    page.click(page.$('#chips [data-f="all"]')); await page.wait(30);
    page.click(page.$(`#nodes .row[data-n="${A}"]`)); await page.wait(30);
    expect(text(page.$("#card .team"))).toBe("Echo-2 · Medic · Need help · 🔋 64% · 5 km/h toward 90°Team beacon 2m ago on Channel 0");
    page.send({ type: "node", node: { num: A, name: "Alpha", short: "AL", lat: 47.1, lon: -122.1, lastHeard: now, team: { ...team, sos: true } } });
    await page.wait(30);
    expect(page.$(".mk.sos")).not.toBeNull();                                // red and pulsing on the map
    expect(text(page.$("#card .team .sos"))).toBe("🆘 SOS active");
    page.send({ type: "alert", alert: { id: 9, time: now, num: A, kind: "team", text: "🆘 SOS / 911 from Echo-2: fell", seen: false } });
    await page.wait(30);
    expect(page.$("#alerts .kind.team")).not.toBeNull();
    expect(text(page.$("#alerts .kind.team"))).toBe("Team");
    expect(page.errors).toEqual([]);
  });

  it("marks nodes that aren't in the radio's contacts, and adds and removes them", async () => {
    page = await bootPage({ api: mcApi });
    const bravo = { num: B, name: "Bravo", short: "BR", lat: 47.2, lon: -122.2, lastHeard: now, contact: false };
    page.send(snapshot({ radio: MC, kind: "meshcore", caps: MC_CAPS, contactsMax: 100, packets: [], links: [], pings: [], neighbors: [],
      nodes: [{ num: ME, name: "Me", lat: 47, lon: -122, lastHeard: now }, { num: A, name: "Alpha", short: "AL", lat: 47.1, lon: -122.1, lastHeard: now, contact: true }, bravo] }));
    await page.wait(400);
    expect(page.$(`#nodes .row[data-n="${B}"]`).classList.contains("out")).toBe(true);
    expect(page.$(`#nodes .row[data-n="${A}"]`).classList.contains("out")).toBe(false);
    expect(page.$(".mk.out")).not.toBeNull();                                // dimmed on the map too
    expect(text(page.$("#nsum"))).toContain("1 of 100 contacts on the radio");
    page.click(page.$('#chips [data-f="radio"]')); await page.wait(30);
    expect(page.$$("#nodes .row").map((r: any) => +r.dataset.n)).toEqual([A]);
    page.click(page.$('#chips [data-f="all"]')); await page.wait(30);
    page.click(page.$(`#nodes .row[data-n="${B}"]`)); await page.wait(30);
    expect(text(page.$("#card"))).toContain("Not in your radio's contacts");
    page.click(page.$("#card [data-contact]"));
    expect(page.sent().at(-1)).toEqual({ type: "addContact", num: B });
    page.send({ type: "contact", num: B, action: "add", state: "sending" }); await page.wait(30);
    expect(text(page.$("#card .btns"))).toContain("Adding…");
    page.send({ type: "node", node: { ...bravo, contact: true } });
    page.send({ type: "contact", num: B, action: "add", state: "ok" }); await page.wait(30);
    expect(text(page.$("#status"))).toMatch(/Bravo added to your radio's contacts/);
    expect(text(page.$("#card"))).not.toContain("Not in your radio's contacts");
    let asked = "";
    page.window.confirm = (q: string) => { asked = q; return true; };
    page.click(page.$("#card [data-contact]"));
    expect(asked).toMatch(/^Remove Bravo from your radio's contacts\?/);
    expect(page.sent().at(-1)).toEqual({ type: "removeContact", num: B });
    page.send({ type: "contact", num: B, action: "remove", state: "fail", error: "The radio didn't answer (removing a contact)" });
    expect(text(page.$("#status"))).toMatch(/Could not remove Bravo: The radio didn't answer/);
    expect(page.errors).toEqual([]);
  });

  it("logs in to a room server or repeater from its card, shows its status, and its posts by author", async () => {
    page = await bootPage({ api: mcApi });
    const room = { num: B, name: "Trail Room", short: "Trai", role: "ROOM", lat: 47.2, lon: -122.2, lastHeard: now, contact: true };
    page.send(snapshot({ radio: MC, kind: "meshcore", caps: { ...MC_CAPS, login: true }, packets: [], links: [], pings: [], neighbors: [],
      nodes: [{ num: ME, name: "Me", lat: 47, lon: -122, lastHeard: now }, { num: A, name: "Alpha", short: "AL", lat: 47.1, lon: -122.1, lastHeard: now, role: "COMPANION" }, room],
      messages: [{ type: "text", time: now - 5e3, from: B, to: ME, channel: 0, text: "Trail is muddy", fromName: "Alpha" }] }));
    await page.wait(400);
    page.click(page.$(`#nodes .row[data-n="${A}"]`)); await page.wait(30);
    expect(page.$("#card [data-login]")).toBeNull();                         // a companion takes no login
    page.click(page.$(`#nodes .row[data-n="${B}"]`)); await page.wait(30);
    expect(text(page.$("#card .login"))).toContain("Log in to get its posts");
    page.$("#card [data-pw]").value = "secret";
    page.click(page.$("#card [data-login]"));
    expect(page.sent().at(-1)).toEqual({ type: "login", num: B, password: "secret" });
    expect(page.$("#card [data-pw]").value).toBe("");                        // not left in the page
    page.send({ type: "login", num: B, state: "sending" }); await page.wait(30);
    expect(text(page.$("#card [data-login]"))).toBe("Logging in…");
    page.send({ type: "login", num: B, state: "fail", error: "Wrong password" }); await page.wait(30);
    expect(text(page.$("#card .login .err"))).toBe("Wrong password");
    page.send({ type: "login", num: B, state: "ok", admin: false }); await page.wait(30);
    expect(text(page.$("#card .login .ok"))).toBe("✓ Logged in as guest");
    expect(text(page.$("#status"))).toMatch(/Logged in to Trail Room as guest/);
    page.click(page.$("#card [data-status]"));
    expect(page.sent().at(-1)).toEqual({ type: "nodeStatus", num: B });
    page.send({ type: "status", num: B, state: "ok", status: { voltage: 4.012, battery: 79, uptime: 90061, airTx: 3720, noise: -109, rssi: -84, snr: 6.5,
      received: 1200, sent: 800, receivedFlood: 900, receivedDirect: 300, sentFlood: 500, sentDirect: 300, queue: 2 } });
    await page.wait(30);
    expect(text(page.$("#card .login .tiles"))).toBe("Battery 4.01 V · 79% Uptime 1d 1h Air time TX 1h 2m Noise -109 dBm Last RSSI -84 dBm Last SNR 6.5 dB Packets in 1200 Packets out 800");
    page.click(page.$('#msgtabs [data-mt="dm"]')); await page.wait(30);
    expect(text(page.$("#msgs .row"))).toContain("Alpha in Trai");                // a room post: its author, in the room
    page.send({ type: "link", link: { state: "reconnecting", label: "x", attempt: 1, since: now } }); await page.wait(30);
    expect(page.$("#card [data-login]")).not.toBeNull();                     // the radio forgets logins when it reconnects
    expect(page.errors).toEqual([]);
  });

  it("chooses how logins and commands go to a repeater: its saved path, flood, or a path typed in", async () => {
    page = await bootPage({ api: mcApi });
    const relay = { num: 0xa1000001, name: "Hill", role: "REPEATER", lastHeard: now, contact: true };
    const rep = { num: B, name: "Ridge Relay", short: "RR", role: "REPEATER", lat: 47.2, lon: -122.2, lastHeard: now, contact: true, hopsAway: 2 };
    page.send(snapshot({ radio: MC, kind: "meshcore", caps: { ...MC_CAPS, login: true }, packets: [], links: [], pings: [], neighbors: [],
      nodes: [{ num: ME, name: "Me", lat: 47, lon: -122, lastHeard: now }, rep, relay], logins: [] }));
    await page.wait(300);
    page.click(page.$(`#nodes .row[data-n="${B}"]`)); await page.wait(30);
    const sel = () => page!.$(`#card [data-rroute="${B}"]`), pick = (v: string) => { const el = sel(); el.value = v; el.dispatchEvent(new page!.window.Event("change", { bubbles: true })); };
    expect(sel().value).toBe("direct");
    expect(text(sel().selectedOptions[0])).toBe("Direct (radio's saved path: 2 hops)");
    pick("flood");
    expect(page.sent().at(-1)).toEqual({ type: "repeaterRoute", num: B, mode: "flood" });
    page.send({ type: "repeaterRoute", num: B, mode: "flood" }); await page.wait(30);
    expect(sel().value).toBe("flood");
    expect(text(page.$("#card .rroute .note"))).toMatch(/^Floods every time/);
    pick("path"); await page.wait(30);                                               // nothing sent until Use
    expect(page.sent().at(-1)).toEqual({ type: "repeaterRoute", num: B, mode: "flood" });
    page.$(`#card [data-rpath="${B}"]`).value = "a1, 33";
    page.click(page.$(`#card [data-rpathuse="${B}"]`));
    expect(page.sent().at(-1)).toEqual({ type: "repeaterRoute", num: B, mode: "path", path: "a1, 33" });
    page.$(`#card [data-rpath="${B}"]`).blur?.();
    page.send({ type: "repeaterRoute", num: B, mode: "path", path: "a1,33" }); await page.wait(30);
    expect(text(page.$("#card .rroute .note"))).toBe("Using a1 Hill › 33 Ridge Relay");
    page.send({ type: "login", num: B, state: "ok", admin: true, via: "direct" }); await page.wait(30);
    expect(text(page.$("#card .login .ok"))).toBe("✓ Logged in as admin · by direct");
    expect(sel().value).toBe("path");                                                // still there once logged in
    expect(page.errors).toEqual([]);
  });

  it("chooses a contact's message route, and a separate MediaMesh path for its photos", async () => {
    page = await bootPage({ api: mcApi });
    const sam = { num: B, name: "Sam", short: "Sam", role: "COMPANION", lastHeard: now, contact: true, hopsAway: 1 };
    const snap = (canEditSettings: boolean) => snapshot({ radio: MC, kind: "meshcore", caps: { ...MC_CAPS, login: true, photos: true }, packets: [], links: [], pings: [], neighbors: [],
      nodes: [{ num: ME, name: "Me", lastHeard: now }, sam], logins: [], canEditSettings });
    page.send(snap(true)); await page.wait(300);
    page.click(page.$(`#nodes .row[data-n="${B}"]`)); await page.wait(30);
    const pick = (sel: string, v: string) => { const el = page!.$(sel); el.value = v; el.dispatchEvent(new page!.window.Event("change", { bubbles: true })); };
    expect(page.$("#card [data-login]")).toBeNull();
    pick(`#card [data-rroute="${B}"]`, "path"); await page.wait(30);
    page.$(`#card [data-rpath="${B}"]`).value = "a1,b2";
    page.click(page.$(`#card [data-rpathuse="${B}"]`));
    expect(page.sent().at(-1)).toEqual({ type: "repeaterRoute", num: B, mode: "path", path: "a1,b2" });
    page.$(`#card [data-rpath="${B}"]`).blur?.();
    page.send({ type: "repeaterRoute", num: B, mode: "path", path: "a1,b2" }); await page.wait(30);
    expect(page.$("#txt").placeholder).toContain("via a1 › b2");
    pick(`#card [data-mroute="${B}"]`, "path"); await page.wait(30);
    page.$(`#card [data-mpath="${B}"]`).value = "c3";
    page.click(page.$(`#card [data-mpathuse="${B}"]`));
    expect(page.sent().at(-1)).toEqual({ type: "mediaRoute", num: B, path: "c3" });
    page.$(`#card [data-mpath="${B}"]`).blur?.();
    page.send({ type: "mediaRoute", num: B, path: "c3" }); await page.wait(30);
    expect(page.$(`#card [data-mpath="${B}"]`).value).toBe("c3");
    pick(`#card [data-mroute="${B}"]`, "auto");
    expect(page.sent().at(-1)).toEqual({ type: "mediaRoute", num: B, path: null });
    // The button by the message box leads to it; a node that isn't a contact says what to do first
    page.click(page.$("#pathBtn")); await page.wait(30);
    expect(page.window.document.activeElement).toBe(page.$(`#card [data-rroute="${B}"]`));
    page.send({ type: "settings", settings: { fields: [{ key: "mediaPath.ch.1", section: "Channels & regions", label: "Hikers: photo & voice path", type: "text", value: "a1", optional: true }] } });
    page.send({ type: "channels", channels: [{ index: 0, name: "Public", named: true }, { index: 1, name: "Hikers", named: true }] }); await page.wait(30);
    page.click(page.$("#card .x")); page.click(page.$('#msgtabs [data-mt="ch1"]')); await page.wait(30);
    expect(page.$("#pathBtn").className).toBe("on");
    page.click(page.$("#pathBtn")); await page.wait(30);
    expect(page.window.document.activeElement).toBe(page.$('[data-set="mediaPath.ch.1"]'));
    page.click(page.$("#spClose")); page.click(page.$('#msgtabs [data-mt="ch0"]')); page.click(page.$("#pathBtn")); await page.wait(30);
    expect(text(page.$("#status"))).toContain("always flood");
    page.click(page.$(`#nodes .row[data-n="${B}"]`));
    page.send({ type: "node", node: { ...sam, contact: false } }); await page.wait(100);
    page.$(`#card [data-rroute="${B}"]`)?.blur?.();
    expect(text(page.$("#card .rroute"))).toContain("first use Add to radio");
    page.send(snap(false)); await page.wait(100);                                    // not the PC running Watch: no photos from there
    expect(page.$("#card [data-mroute]")).toBeNull();
    expect(page.$(`#card [data-rroute="${B}"]`)).not.toBeNull();
    expect(page.errors).toEqual([]);
  });

  it("lists the repeaters heard while a path is typed, and puts the one picked in it", async () => {
    page = await bootPage({ api: mcApi });
    const rep = (num: number, name: string, more = {}) => ({ num, name, role: "REPEATER", lastHeard: now - 3_600_000, contact: false, ...more });
    page.send(snapshot({ radio: MC, kind: "meshcore", caps: { ...MC_CAPS, login: true, photos: true }, packets: [], links: [], pings: [], neighbors: [], logins: [], canEditSettings: true,
      nodes: [{ num: ME, name: "Me", lastHeard: now }, { num: B, name: "Sam", role: "COMPANION", lastHeard: now, contact: true },
        rep(0xa1000001, "Hill", { hopsAway: 2, lastHeard: now - 60_000 }), rep(0xb2000002, "Oak Ridge", { hopsAway: 0 }),
        rep(0xc3000003, "Tower", { hopsAway: 3, mm: now - 120_000 }), rep(0xd4000004, "Never heard", { lastHeard: 0 })] }));
    await page.wait(300);
    page.click(page.$(`#nodes .row[data-n="${B}"]`)); await page.wait(30);
    const doc = page.window.document, E = page.window.Event, K = (page.window as any).KeyboardEvent;
    const names = () => [...doc.querySelectorAll("#hopList .hopt")].map((o: any) => text(o.querySelector("span")));
    const type = (el: any, v: string) => { el.value = v; el.dispatchEvent(new E("input", { bubbles: true })); };
    const key = (el: any, k: string) => el.dispatchEvent(new K("keydown", { key: k, bubbles: true, cancelable: true }));
    const open = (sel: string) => { const el = page!.$(sel); el.value = "path"; el.dispatchEvent(new E("change", { bubbles: true })); };
    open(`#card [data-rroute="${B}"]`);
    const box = page.$(`#card [data-rpath="${B}"]`);
    expect(names()).toEqual(["Oak Ridge", "Hill", "Tower"]);                          // heard directly first, then the latest
    type(box, "a"); expect(names()).toEqual(["Oak Ridge", "Hill"]);                   // in the name, or the key's start
    type(box, "oak r"); expect(names()).toEqual(["Oak Ridge"]);
    page.click(page.$("#hopList .hopt"));
    expect(box.value).toBe("b2,");
    expect(names()).toEqual(["Hill", "Tower"]);                                       // on to the next hop, without the one used
    key(box, "ArrowDown"); key(box, "Enter");
    expect(box.value).toBe("b2,a1,");
    type(box, "b2 a1 c"); expect(names()).toEqual(["Tower"]);                         // typed with spaces
    type(box, "b2,zz"); expect(text(page.$("#hopList"))).toBe("No repeater heard matches");
    type(box, "b2,a1,"); page.$("#card").dispatchEvent(new E("scroll"));
    expect(page.$("#hopList").hidden).toBe(false);                                   // scrolling keeps it, by its box
    key(box, "Escape");
    expect(page.$("#hopList").hidden).toBe(true);
    key(box, "Enter");                                                               // none lit: uses the path
    expect(page.sent().at(-1)).toEqual({ type: "repeaterRoute", num: B, mode: "path", path: "b2,a1," });
    box.blur();
    page.send({ type: "repeaterRoute", num: B, mode: "path", path: "b2,a1" }); await page.wait(30);
    open(`#card [data-mroute="${B}"]`);
    expect(names()).toEqual(["Tower", "Hill", "Oak Ridge"]);                          // photos: heard on MediaMesh first
    page.$(`#card [data-mpath="${B}"]`).blur();
    expect(page.$("#hopList").hidden).toBe(true);
    // A channel's path in Settings: the pick is an edit to save, and the list stops at the most it takes
    page.send({ type: "settings", settings: { fields: [{ key: "mediaPath.ch.1", section: "Channels & regions", label: "Hikers: photo & voice path", type: "text", value: "", optional: true }] } });
    page.click(page.$("#setBtn")); await page.wait(30);
    const set = page.$('[data-set="mediaPath.ch.1"]'); set.focus();
    page.click(page.$("#hopList .hopt"));
    expect(set.value).toBe("c3,");
    expect(text(page.$(".sp-bar .n"))).toBe("1 change not saved");
    type(set, "c3,a1,b2,d4,"); expect(text(page.$("#hopList"))).toBe("That's the most this path can take (4)");
    key(set, "Escape");
    expect([page.$("#hopList").hidden, page.$("#spClose") != null && !page.$("#spTitle").closest("[hidden]")]).toEqual([true, true]); // Settings stays open
    expect(page.errors).toEqual([]);
  });

  it("manages a repeater logged in to as admin: its settings, actions and a command line", async () => {
    page = await bootPage({ api: mcApi });
    const rep = { num: B, name: "Ridge Relay", short: "RR", role: "REPEATER", lat: 47.2, lon: -122.2, lastHeard: now, contact: true };
    page.send(snapshot({ radio: MC, kind: "meshcore", caps: { ...MC_CAPS, login: true }, packets: [], links: [], pings: [], neighbors: [], canEditSettings: true,
      nodes: [{ num: ME, name: "Me", lat: 47, lon: -122, lastHeard: now }, rep], logins: [{ num: B, admin: false }] }));
    await page.wait(300);
    page.click(page.$(`#nodes .row[data-n="${B}"]`)); await page.wait(30);
    expect(page.$("#card [data-manage]")).toBeNull();                        // a guest can't manage it
    page.send({ type: "login", num: B, state: "ok", admin: true }); await page.wait(30);
    page.click(page.$("#card [data-manage]")); await page.wait(30);
    expect(page.sent().at(-1)).toEqual({ type: "repeaterSettings", num: B });
    expect(text(page.$("#radios .rp-t"))).toMatch(/^Manage Ridge Relay/);
    const fields = [
      { key: "name", section: "Repeater", label: "Name", type: "text", value: "Ridge Relay", maxBytes: 31 },
      { key: "lat", section: "Position it advertises", label: "Latitude", type: "number", value: 47.2 },
      { key: "lon", section: "Position it advertises", label: "Longitude", type: "number", value: -122.2 },
      { key: "radio.sf", section: "Radio", label: "Spreading factor", type: "select", value: 7, restart: true, options: [{ value: 7, label: "SF7" }, { value: 8, label: "SF8" }] },
      { key: "repeat", section: "Repeating", label: "Repeat packets", type: "bool", value: true },
    ];
    page.send({ type: "repeaterSettings", num: B, state: "loading", fields: fields.slice(0, 2), read: 2, of: 12 }); await page.wait(30);
    expect(text(page.$("#radios .note"))).toMatch(/Reading its settings over the mesh: 2 of 12/);
    page.send({ type: "repeaterSettings", num: B, state: "ok", fields, failed: [] }); await page.wait(30);
    const f = (k: string) => page!.$(`#radios [data-rset="${k}"]`);
    expect(f("name").value).toBe("Ridge Relay");
    expect(text(page.$("#radios .sf .rs"))).toBe("takes effect when it restarts");
    f("name").value = "Ridge 2"; f("name").dispatchEvent(new page.window.Event("input", { bubbles: true }));
    f("repeat").checked = false; f("repeat").dispatchEvent(new page.window.Event("change", { bubbles: true }));
    f("radio.sf").value = "8"; f("radio.sf").dispatchEvent(new page.window.Event("change", { bubbles: true }));
    page.click(page.$("#rSave"));
    expect(page.sent().at(-1)).toEqual({ type: "saveRepeater", num: B, settings: { name: "Ridge 2", repeat: false, "radio.sf": 8 } });
    page.send({ type: "repeaterSaved", num: B, state: "fail", results: [{ key: "name", label: "Name", ok: true, reply: "OK" },
      { key: "radio", label: "Radio", ok: true, reply: "OK - reboot to apply" }, { key: "repeat", label: "Repeat packets", ok: false, reply: "No answer within 12s" }] });
    await page.wait(30);
    expect(page.$$("#radios .err").map(text)).toContain("Repeat packets: No answer within 12s");
    expect(page.$$("#radios .saved").map(text).join(" ")).toMatch(/take effect when it restarts/);
    expect(page.$("#rSave").disabled).toBe(false);                            // the one not saved is still changed

    page.click(page.$('#radios [data-rcmd="advert"]'));
    expect(page.sent().at(-1)).toMatchObject({ type: "repeaterCmd", num: B, text: "advert" });
    let asked = "";
    page.window.confirm = (q: string) => { asked = q; return false; };
    page.click(page.$('#radios [data-rcmd="reboot"]'));
    expect(asked).toMatch(/^Restart Ridge Relay\?/);
    expect(page.sent().at(-1)).toMatchObject({ text: "advert" });             // not sent: cancelled
    page.$("#rCmd").value = "get radio";
    page.$("#rCmd").dispatchEvent(new page.window.KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    const sent = page.sent().at(-1);
    expect(sent).toMatchObject({ type: "repeaterCmd", num: B, text: "get radio" });
    expect(text(page.$("#radios .r-log pre"))).toBe("Waiting for its answer…");
    page.send({ type: "repeaterCmd", num: B, id: sent.id, text: "get radio", state: "ok", reply: "> 910.525,62.5,7,5" }); await page.wait(30);
    expect(text(page.$("#radios .r-log pre"))).toBe("> 910.525,62.5,7,5");
    expect(text(page.$("#radios .r-log b"))).toBe("> get radio");
    expect(page.errors).toEqual([]);
  });

  it("says why a device can't be used, instead of retrying", async () => {
    page = await bootPage({ api: mcApi });
    page.send(snapshot({ radio: MC, kind: "meshcore", caps: MC_CAPS, packets: [], links: [], pings: [], neighbors: [],
      link: { state: "failed", label: "MeshCore USB COM5", attempt: 1, since: now, error: "This device sends back what it is sent, like a MeshCore repeater" } }));
    await page.wait(50);
    expect(text(page.$("#status"))).toMatch(/^Can't use this radio Demo Base · MeshCore USB COM5\s*This device sends back what it is sent/);
    expect(page.errors).toEqual([]);
  });

  it("sends an advert for Scan, and shows this radio's noise floor", async () => {
    page = await bootPage({ api: mcApi });
    page.send(snapshot({ radio: MC, kind: "meshcore", caps: MC_CAPS, packets: [], links: [], pings: [], neighbors: [],
      nodes: [{ num: ME, name: "Demo Base", short: "Demo", lastHeard: now, channelUtil: 12.5, airUtilTx: 1.2, noise: -112 }] }));
    await page.wait(50);
    page.click(page.$("#nScan"));
    expect(page.sent().at(-1)).toEqual({ type: "scanNodes" });
    page.send({ type: "scan", state: "sent", advert: true, readyAt: Date.now() + 10 * 60e3 });
    expect(text(page.$("#nScan"))).toBe("Sending…");
    page.send({ type: "scan", state: "done", advert: true, readyAt: Date.now() + 10 * 60e3 });
    expect(text(page.$("#nScan"))).toBe("Advert 10 min");
    expect(page.$("#nScan").title).toBe("One advert every 10 minutes (10 minutes to go)");
    expect(text(page.$("#status"))).toMatch(/Advert sent: nodes that hear it can add you/);
    page.send({ type: "scan", state: "fail", advert: true, error: "The radio didn't answer (advert)", readyAt: 0 });
    expect(text(page.$("#nScan"))).toBe("Advert");
    expect(text(page.$("#status"))).toMatch(/Advert failed: The radio didn't answer/);
    page.click(page.$(`#nodes .row[data-n="${ME}"]`)); await page.wait(30);
    expect(text(page.$("#card"))).toMatch(/Channel util\. 12\.5%.*Air time TX 1\.2%.*Noise -112 dBm/);
    expect(page.errors).toEqual([]);
  });

  it("shows MeshCore traffic: its packet types, unknown senders, relays named exactly", async () => {
    page = await bootPage({ api: mcApi });
    page.send(snapshot({ radio: MC, kind: "meshcore", caps: MC_CAPS, links: [], pings: [], neighbors: [], messages: [], packets: [
      { type: "packet", time: now - 60e3, from: A, to: BCAST, relay: null, hops: 0, port: "ADVERT", snr: 6.5, mqtt: false }] }));
    await page.wait(300);
    expect(page.$("#feedHd").style.display).toBe("");
    expect(page.$$("#legend .k[data-k] .tn").map((e: any) => e.firstChild.textContent))   // every MeshCore packet type, no Position or Telemetry
      .toEqual(["Advert", "Channel msg", "Direct msg", "Request", "Response", "Ack", "Path", "Trace", "Anon request", "Group data", "Multipart", "Control", "Raw custom", "Other"]);
    expect(text(page.$('#legend .k[data-k="mc_chan"] .d'))).toBe("A message on a channel");
    expect(text(page.$("#feed .row"))).toMatch(/⦿ advert 0→ flood AL → all · 6.5 dB$/);
    page.click(page.$(`#nodes .row[data-n="${B}"]`)); await page.wait(30);
    expect(text(page.$("#card"))).toContain("heard 1h ago");
    page.send({ type: "packet", time: now, from: 0, to: BCAST, relay: B, hops: 2, port: "GRP_TXT", snr: -4, mqtt: false });
    page.send({ type: "packet", time: now, from: 0, to: 0, relay: null, hops: null, port: "ACK", mqtt: false });
    await page.wait(400);                                                     // legend counts update after 250 ms
    const rows = page.$$("#feed .row").map(text);
    expect(rows[0]).toMatch(/^\d+s ago✓ ack rt→ unknown → unknown$/);         // along a set route: no hop count
    expect(rows[1]).toMatch(/# channel text 2→ unknown → all · via Bravo · -4 dB$/); // relay is a whole node number
    expect(page.$("#feed .row .ty").style.color).toBe("rgb(154, 165, 177)");   // each type its own color
    expect(text(page.$("#card"))).toContain("heard now");                    // the relay was heard directly: updated at once
    expect(text(page.$(`#nodes .row[data-n="${B}"] .ago`))).toBe("now");
    expect(text(page.$('#legend .k[data-k="mc_chan"] b'))).toBe("1");
    // a node not seen before: the start of its key, as the MeshCore app shows it
    page.send({ type: "packet", time: now, from: 0, to: 0, relay: null, hops: 1, port: "REQ", mqtt: false, fromKey: "a3", toKey: "e7" });
    await page.wait(30);
    expect(text(page.$("#feed .row"))).toMatch(/1→ a3 → e7$/);
    page.click(page.$("#feed .row"));
    expect(text(page.$("#status"))).toContain("its key starts a3");
    expect(page.errors).toEqual([]);
  });

  it("shows who sent a Traffic packet when it is clicked, looking a name-only sender up in the node search", async () => {
    page = await bootPage({ api: mcApi });
    page.send(snapshot({ radio: MC, kind: "meshcore", caps: MC_CAPS, links: [], pings: [], neighbors: [], messages: [], packets: [
      { type: "packet", time: now - 9e3, from: A, to: BCAST, relay: null, hops: 0, port: "ADVERT", mqtt: false },
      { type: "packet", time: now - 8e3, from: 0, to: BCAST, relay: null, hops: 1, port: "GRP_TXT", mqtt: false, fromName: "Bravo" },
      { type: "packet", time: now - 7e3, from: 0, to: BCAST, relay: null, hops: 1, port: "GRP_TXT", mqtt: false, fromName: "Car Kit" },
      { type: "packet", time: now - 6e3, from: 0, to: 0, relay: null, hops: null, port: "ACK", mqtt: false }] }));
    await page.wait(300);
    const row = (re: RegExp) => page!.$$("#feed .row").find((r: any) => re.test(text(r)));
    page.click(row(/advert 0→ flood AL → all/));
    expect(text(page.$("#card"))).toContain("Alpha");                         // its card opens (and the map goes to it)
    page.click(row(/Car Kit → all/));
    expect(page.$("#nfilter").value).toBe("Car Kit");                         // not in the list: searched for by name
    expect(text(page.$("#status"))).toContain("Car Kit isn't in the node list yet");
    page.click(row(/Bravo → all/));                                          // a name that is in the list: that node
    expect(page.$("#nfilter").value).toBe("");
    expect(text(page.$("#card"))).toContain("Bravo");
    page.click(row(/unknown → unknown/));
    expect(text(page.$("#status"))).toContain("The sender of this packet isn’t known");
    expect(page.errors).toEqual([]);
  });

  it("shows how many repeats of a MeshCore channel message were heard, and from which repeaters", async () => {
    page = await bootPage({ api: mcApi });
    page.send(snapshot({ radio: MC, kind: "meshcore", caps: MC_CAPS, links: [], pings: [], neighbors: [], messages: [], packets: [] }));
    await page.wait(100);
    page.send({ type: "text", time: Date.now(), from: ME, to: BCAST, channel: 0, text: "anyone out there?", id: 905 });
    page.send({ type: "textStatus", id: 905, ok: true });
    await page.wait(20);
    const mine = () => page!.$("#msgs .row.mine .st");
    expect(text(mine())).toBe("✓ sent");
    page.send({ type: "textHeard", id: 905, copies: 1, by: [B] });
    await page.wait(20);
    expect(text(mine())).toBe("✓ heard 1 repeat");
    page.send({ type: "textHeard", id: 905, copies: 3, by: [B, A] });
    await page.wait(20);
    expect(text(mine())).toBe("✓ heard 3 repeats");
    expect(mine().title).toBe("Repeaters passed it on 3 times, heard from Bravo, Alpha");
    expect(page.errors).toEqual([]);
  });

  it("shows on others' message cards how many hops they came and how many repeats were heard", async () => {
    page = await bootPage({ api: mcApi });
    page.send(snapshot({ radio: MC, kind: "meshcore", caps: MC_CAPS, links: [], pings: [], neighbors: [], messages: [], packets: [] }));
    await page.wait(100);
    const t = Date.now();
    page.send({ type: "text", mid: 51, time: t, from: B, to: BCAST, channel: 0, text: "over the ridge", path: { hops: 2, route: [{ id: "99" }, { id: "7f" }], repeats: 1 } });
    page.send({ type: "text", mid: 52, time: t, from: A, to: BCAST, channel: 0, text: "right here", path: { hops: 0, snr: 6 } });
    page.send({ type: "text", mid: 53, time: t, from: A, to: BCAST, channel: 0, text: "hops not known", path: { hops: null } });
    page.send({ type: "text", mid: 54, time: t, from: A, to: BCAST, channel: 0, text: "no route at all" });
    await page.wait(20);
    const tag = (s: string) => page!.$$("#msgs .row").find((r: any) => text(r).includes(s)).querySelector(".st.hops");
    expect(text(tag("over the ridge"))).toBe("2 hops · 1 repeat");
    expect(tag("over the ridge").title).toBe("Came through 2 repeaters, then heard 1 more time as other repeaters passed it on");
    expect(text(tag("right here"))).toBe("direct");
    expect(tag("hops not known")).toBeNull();
    expect(tag("no route at all")).toBeNull();
    // more copies heard later update the card, and the route says so too
    page.send({ type: "messagePath", mid: 51, path: { hops: 2, route: [{ id: "99" }, { id: "7f" }], repeats: 3 } });
    await page.wait(20);
    expect(text(tag("over the ridge"))).toBe("2 hops · 3 repeats");
    page.click(page.$('#msgs [data-path="51"]'));
    await page.wait(20);
    expect(text(page.$("#msgs .mpath"))).toContain("2 hops · heard 3 more times from repeaters");
    expect(page.errors).toEqual([]);
  });

  it("tags channel messages with their region, and says which region the composer sends in", async () => {
    const regions = (ch0: string) => ({ fields: [
      { key: "region.name", section: "Channels & regions", label: "Default region", type: "text", value: "sea" },
      { key: "region.ch.0", section: "Channels & regions", label: "Public", type: "select", value: ch0,
        options: [{ value: "", label: "Default (sea)" }, { value: "-", label: "No region" }, { value: "pnw", label: "pnw" }] },
    ] });
    page = await bootPage({ api: mcApi });
    page.send(snapshot({ radio: MC, kind: "meshcore", caps: { ...MC_CAPS, settings: true }, links: [], pings: [], neighbors: [], messages: [], packets: [], settings: regions("pnw"), canEditSettings: true }));
    await page.wait(100);
    const t = Date.now();
    page.send({ type: "text", mid: 61, time: t, from: B, to: BCAST, channel: 0, text: "tagged sea", path: { hops: 1, region: "sea" } });
    page.send({ type: "text", mid: 62, time: t, from: A, to: BCAST, channel: 0, text: "tagged unknown", path: { hops: 1, region: "" } });
    page.send({ type: "text", mid: 63, time: t, from: A, to: BCAST, channel: 0, text: "not tagged", path: { hops: 1 } });
    page.send({ type: "text", mid: 64, time: t, from: ME, to: BCAST, channel: 0, text: "mine untagged", path: { region: "-" } });
    await page.wait(20);
    const tag = (s: string) => page!.$$("#msgs .row").find((r: any) => text(r).includes(s))?.querySelector(".st.rgn");
    expect(text(tag("tagged sea"))).toBe("sea");
    expect(text(tag("tagged unknown"))).toBe("region ?");
    expect(tag("not tagged")).toBeFalsy();
    expect(text(tag("mine untagged"))).toBe("no region");
    expect(page.$("#txt").placeholder).toMatch(/· region pnw$/);              // Public has its own region
    page.send({ type: "settings", settings: regions("") });
    await page.wait(20);
    expect(page.$("#txt").placeholder).toMatch(/· region sea$/);              // back to the default
    page.send({ type: "settings", settings: regions("-") });
    await page.wait(20);
    expect(page.$("#txt").placeholder).toMatch(/· no region$/);
    expect(page.errors).toEqual([]);
  });

  it("labels photo pieces and requests for pieces in the Traffic feed", async () => {
    page = await bootPage({ api: mcApi });
    page.send(snapshot({ radio: MC, kind: "meshcore", caps: MC_CAPS, links: [], pings: [], neighbors: [], messages: [],
      packets: [{ time: Date.now() - 5000, from: A, to: BCAST, relay: null, hops: 0, port: "GRP_DATA", mqtt: false, media: "ask" }] }));
    page.send({ type: "packet", time: Date.now(), from: B, to: BCAST, relay: null, hops: 1, port: "GRP_DATA", mqtt: false, pid: "p1", media: "piece", radio2: true });
    page.send({ type: "packet", time: Date.now(), from: B, to: BCAST, relay: null, hops: 0, port: "GRP_DATA", mqtt: false, pid: "p2" });
    await page.wait(200);
    const types = page.$$("#feed .row .ty").map((e: any) => text(e));
    expect(types).toEqual(["▦ channel data", "📷 photo piece", "📷 piece request"]); // newest first; the oldest from history
    expect(page.$$("#feed .row .ty")[1].title).toContain("A piece of a photo or video");
    expect(text(page.$$("#feed .row")[1])).toContain("Bravo → all");
    expect(page.errors).toEqual([]);
  });

  it("counts a channel message as sent once a repeater passes it on, even after the radio's answer timed out", async () => {
    page = await bootPage({ api: mcApi });
    page.send(snapshot({ radio: MC, kind: "meshcore", caps: MC_CAPS, links: [], pings: [], neighbors: [], messages: [], packets: [] }));
    await page.wait(100);
    page.send({ type: "text", time: Date.now(), from: ME, to: BCAST, channel: 0, text: "Good morning", id: 910 });
    page.send({ type: "textStatus", id: 910, ok: false, error: "The radio didn't answer (send)" });
    await page.wait(20);
    const mine = () => page!.$("#msgs .row.mine");
    expect(text(mine())).toContain("The radio didn't answer");
    page.send({ type: "textHeard", id: 910, copies: 1, by: [B] });
    await page.wait(20);
    expect(text(mine().querySelector(".st"))).toBe("✓ heard 1 repeat");
    expect(text(mine())).not.toContain("didn't answer");
    expect(page.errors).toEqual([]);
  });

  it("says when no repeater passed a MeshCore channel message on, and sends it again", async () => {
    page = await bootPage({ api: mcApi });
    page.send(snapshot({ radio: MC, kind: "meshcore", caps: MC_CAPS, links: [], pings: [], neighbors: [], messages: [], packets: [] }));
    await page.wait(100);
    page.send({ type: "text", time: Date.now(), from: ME, to: BCAST, channel: 1, text: "a long one that got lost", id: 906 });
    page.send({ type: "text", time: Date.now(), from: ME, to: BCAST, channel: 1, text: "a short one", id: 907 });
    page.send({ type: "textStatus", id: 906, ok: true });
    page.send({ type: "textStatus", id: 907, ok: true });
    await page.wait(20);
    const row = (t: string) => page!.$$("#msgs .row.mine").find((r: any) => text(r).includes(t));
    expect(text(row("got lost").querySelector(".st"))).toBe("✓ sent");              // not yet: repeaters take a moment
    page.send({ type: "textHeard", id: 907, copies: 1, by: [B] });
    page.window.eval("msgs.forEach(m => { if (m.okAt) m.okAt -= 11e3 }); renderMsgs()"); // 10 s later
    await page.wait(20);
    expect(text(row("got lost"))).toContain("⚠ not heard by a repeater");
    expect(text(row("short one"))).toContain("✓ heard 1 repeat");                     // heard: no Resend
    expect(row("short one").querySelector("[data-resend]")).toBeNull();
    page.click(row("got lost").querySelector("[data-resend]"));
    expect(page.sent().filter((m: any) => m.type === "send")).toEqual([{ type: "send", text: "a long one that got lost", channel: 1 }]);
    await page.wait(20);
    expect(row("got lost").querySelector("[data-resend]")).toBeNull();                // once
    expect(text(row("got lost"))).toContain("· sent again");
    page.send({ type: "textHeard", id: 906, copies: 1, by: [B] });                     // heard after all
    await page.wait(20);
    expect(text(row("got lost").querySelector(".st"))).toBe("✓ heard 1 repeat");
    expect(page.errors).toEqual([]);
  });

  it("resends a reply as a reply, and never offers Resend for direct messages or Meshtastic", async () => {
    page = await bootPage({ api: mcApi });
    page.send(snapshot({ radio: MC, kind: "meshcore", caps: MC_CAPS, links: [], pings: [], neighbors: [], packets: [], messages: [
      { type: "text", mid: 40, time: now - 60e3, from: A, to: BCAST, channel: 0, text: "who's out?" }] }));
    await page.wait(100);
    page.send({ type: "text", time: Date.now(), from: ME, to: BCAST, channel: 0, text: "me", id: 908, replyTo: 40, quote: { from: A, text: "who's out?" } });
    page.send({ type: "text", time: Date.now(), from: ME, to: A, channel: 0, text: "dm", id: 909 });
    page.send({ type: "textStatus", id: 908, ok: true });
    page.send({ type: "textStatus", id: 909, ok: true });
    page.window.eval("msgs.forEach(m => { if (m.okAt) m.okAt -= 11e3 }); renderMsgs()");
    await page.wait(20);
    page.click(page.$("#msgs [data-resend]"));
    expect(page.sent().filter((m: any) => m.type === "send")).toEqual([{ type: "send", text: "me", replyTo: 40 }]);
    expect(page.window.eval("msgs.find(m => m.id === 909).okAt")).toBeUndefined();   // a direct message has its own delivery check
    expect(page.errors).toEqual([]);
  });

  it("shows a MeshCore message's route, and how each copy of our own came back", async () => {
    page = await bootPage({ api: mcApi });
    page.send(snapshot({ radio: MC, kind: "meshcore", caps: MC_CAPS, links: [], pings: [], neighbors: [], packets: [], messages: [
      { type: "text", time: now - 90e3, mid: 11, from: A, to: BCAST, channel: 0, text: "over the ridge",
        path: { hops: 2, route: [{ id: "33", num: B }, { id: "99" }], snr: 5.5 } },
      { type: "text", time: now - 60e3, mid: 12, from: ME, to: BCAST, channel: 0, text: "saved earlier",
        path: { copies: [{ route: [{ id: "33", num: B }] }, { route: [{ id: "33", num: B }, { id: "aa", num: A }] }] } },
    ] }));
    await page.wait(100);
    const route = () => page!.$("#msgs .mpath");                                       // (lines are <br>s: no space between)
    expect(text(page.$("#msgs [data-mid='12'] .st"))).toBe("✓ heard 2 repeats");        // from the saved route, after a reload
    expect(route()).toBeNull();
    page.click(page.$("#msgs [data-path='11']"));
    expect(text(route())).toBe("Alpha → 33 → ?99 → You2 hops · SNR 5.5 dBShow on map"); // repeaters by key start
    expect(route().querySelector(".kh").title).toBe("Bravo");                            // its name when pointed at
    expect(route().querySelector(".unk").title).toBe("No known repeater, or more than one, has an ID starting 99");
    page.click(page.$("#msgs [data-pathmap='11']"));                                      // animates it on the map
    page.click(page.$("#msgs [data-path='11']"));                                         // and closes again
    expect(route()).toBeNull();

    page.send({ type: "text", time: Date.now(), mid: 13, from: ME, to: BCAST, channel: 0, text: "anyone out there?", id: 905 });
    await page.wait(20);
    expect(page.$("#msgs [data-path='13']")).toBeNull();                                   // nothing heard back yet
    page.send({ type: "messagePath", mid: 13, path: { copies: [{ route: [{ id: "33", num: B }], snr: 4 }] } });
    await page.wait(20);
    page.click(page.$("#msgs [data-path='13']"));
    expect(text(route())).toBe("Heard back 1 time:You → 33 · SNR 4 dBShow on map");
    expect(page.errors).toEqual([]);
  });

  it("shows a Meshtastic message's hops, the node it was heard from, its signal, and MQTT", async () => {
    page = await bootPage();
    page.send(snapshot({ messages: [
      { type: "text", time: now - 90e3, mid: 21, from: B, to: BCAST, channel: 0, text: "far away",
        path: { hops: 3, relay: { id: "aa", num: A }, snr: -7, rssi: -110 } },
      { type: "text", time: now - 60e3, mid: 22, from: A, to: BCAST, channel: 0, text: "over the internet", path: { hops: 0, mqtt: true } },
      { type: "text", time: now - 30e3, mid: 23, from: A, to: BCAST, channel: 0, text: "from before routes were kept" },
    ] }));
    await page.wait(100);
    page.click(page.$("#msgs [data-path='21']"));
    expect(text(page.$("#msgs .mpath"))).toBe("Bravo → … → Alpha → You (last relay: a best guess)3 hops · SNR -7 dB · RSSI -110 dBmShow on map");
    page.click(page.$("#msgs [data-path='22']"));
    expect(text(page.$("#msgs .mpath"))).toBe("Straight from the sender, no repeaters · via MQTT (the internet), not the air");
    expect(page.$("#msgs [data-path='23']")).toBeNull();                                   // no route saved: no button
    expect(page.errors).toEqual([]);
  });

  it("lists each MeshCore packet once, counting the copies repeaters pass on, with names the packet gave", async () => {
    page = await bootPage({ api: mcApi });
    page.send(snapshot({ radio: MC, kind: "meshcore", caps: MC_CAPS, links: [], pings: [], neighbors: [], messages: [], packets: [
      { type: "packet", time: now - 60e3, from: 0, to: BCAST, relay: null, hops: 0, port: "ADVERT", mqtt: false, fromName: "Car Kit", pid: "a1", heard: 4 }] }));
    await page.wait(300);
    expect(text(page.$("#feed .row"))).toMatch(/advert 0→ flood ?👁 4 Car Kit → all$/);
    expect(page.$("#feed .row .heard").title).toBe("Heard 4 times: repeaters passed it on");
    page.send({ type: "packet", time: now, from: 0, to: BCAST, relay: null, hops: 0, port: "GRP_TXT", mqtt: false, fromName: "Passing Through", pid: "b2" });
    page.send({ type: "packet", time: now, from: 0, to: BCAST, relay: B, hops: 1, port: "GRP_TXT", mqtt: false, pid: "b2", repeat: true });
    page.send({ type: "packet", time: now, from: 0, to: BCAST, relay: A, hops: 2, port: "GRP_TXT", mqtt: false, pid: "b2", repeat: true });
    page.send({ type: "packet", time: now, from: 0, to: BCAST, relay: A, hops: 1, port: "ADVERT", mqtt: false, pid: "a1", repeat: true });
    await page.wait(400);
    const rows = page.$$("#feed .row").map(text);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatch(/channel text 0–2→ 👁 3 Passing Through → all$/);      // over all its copies
    expect(page.$("#feed .row .hp").title).toBe("Its copies came through 0 to 2 repeaters");
    expect(rows[1]).toMatch(/advert 0–1→ flood ?👁 5 Car Kit → all$/);
    expect(text(page.$("#fcount"))).toBe("2");
    expect(text(page.$('#legend .k[data-k="mc_chan"] b'))).toBe("1");       // copies aren't counted again
    expect(page.errors).toEqual([]);
  });

  it("tells a nearby advert from a flood, and shows the saved range of hops", async () => {
    page = await bootPage({ api: mcApi });
    const pkt = (more: object) => ({ type: "packet", time: now, from: 0, to: BCAST, relay: null, mqtt: false, fromName: "Car Kit", ...more });
    page.send(snapshot({ radio: MC, kind: "meshcore", caps: MC_CAPS, links: [], pings: [], neighbors: [], messages: [],
      packets: [pkt({ hops: 0, hopsMin: 0, hopsMax: 3, heard: 6, port: "ADVERT", pid: "f" })] }));
    await page.wait(300);
    const row = () => page!.$("#feed .row"), adv = () => row().querySelector(".adv");
    expect([text(row().querySelector(".hp")), text(adv())]).toEqual(["0–3→", "flood"]);
    page.send(pkt({ hops: null, port: "ADVERT", pid: "n" })); await page.wait(50);
    expect([text(row().querySelector(".hp")), text(adv())]).toEqual(["0→", "nearby"]);
    expect(row().querySelector(".hp").title).toMatch(/repeaters don’t pass a nearby advert on/);
    page.send(pkt({ hops: 2, port: "ADVERT", pid: "n", repeat: true })); await page.wait(50);  // the same one, flooded after all
    expect([text(row().querySelector(".hp")), text(adv())]).toEqual(["2→", "flood"]);
    page.send(pkt({ hops: null, port: "TXT_MSG", pid: "d" })); await page.wait(50);             // along a route: as before
    expect([text(row().querySelector(".hp")), adv().hidden]).toEqual(["rt→", true]);
    expect(page.errors).toEqual([]);
  });

  it("connects a MeshCore radio by Bluetooth, USB or WiFi, and marks the one in use", async () => {
    page = await bootPage({ api: mcApi });
    page.send(snapshot({ radio: MC, kind: "meshcore", caps: MC_CAPS }));
    await page.wait(100);
    page.click(page.$("#radioBtn")); await page.wait(50);
    expect(text(page.$("#radios .opt.cur"))).toMatch(/Demo Base MeshCore USB COM5/);
    page.click(page.$("#pAdd")); await page.wait(20);
    page.click(page.$('#radios .rp-kind [data-kind="meshcore"]')); await page.wait(20);
    page.click(page.$("#pScan")); await page.wait(50);                        // Bluetooth: scans for MeshCore radios
    expect(page.fetched).toContain("/api/radios/ble?seconds=6&kind=meshcore");
    page.click(page.$('#radios .opt[data-target="MeshCore-Base"]'));
    expect(page.sent()).toContainEqual({ type: "connect", mode: "ble", target: "MeshCore-Base", kind: "meshcore" });
    page.click(page.$("#radioBtn")); await page.wait(50);
    page.$("#pHost").value = "192.168.1.60";
    page.$("#pWifi").dispatchEvent(new page.window.Event("submit", { bubbles: true, cancelable: true }));
    expect(page.sent()).toContainEqual({ type: "connect", mode: "tcp", target: "192.168.1.60", kind: "meshcore" });

    page.click(page.$("#radioBtn")); await page.wait(50);
    page.click(page.$('#radios .rp-dev[data-target="COM4"]'));               // a Meshtastic radio from the list
    expect(page.sent()).toContainEqual({ type: "connect", mode: "serial", target: "COM4" });
    page.click(page.$("#radioBtn")); await page.wait(50);
    page.click(page.$('#radios .opt[data-target="COM7"]'));                  // the type chosen above applies to new ports
    expect(page.sent()).toContainEqual({ type: "connect", mode: "serial", target: "COM7", kind: "meshcore" });
    expect(page.errors).toEqual([]);
  });
});

describe("GIFs and pictures in chat", () => {
  const CH = [{ index: 0, name: "Public", role: "primary", named: true }];
  const msg = (txt: string, mid: number) => ({ type: "text", time: now - 60e3 + mid, from: A, to: BCAST, channel: 0, text: txt, mid });
  const gifs = (configured: boolean) => (u: URL) => u.pathname === "/api/gifs"
    ? { body: configured ? { configured: true, results: [{ id: "cat1", title: "A cat", preview: "https://media2.giphy.com/media/cat1/100.gif", width: 150, height: 100 }], next: 24 }
      : { configured: false, results: [] } } : undefined;

  it("shows MeshCore Open's g: GIFs and GIPHY links as the GIF, and links as links", async () => {
    page = await bootPage();
    page.send(snapshot({ channels: CH, messages: [msg("g:abc-123", 1), msg("https://giphy.com/gifs/funny-cat-XyZ789", 2),
      msg("map at https://example.com/x?a=1&b=2. ok", 3), msg("javascript:alert(1)", 4)] }));
    await page.wait(100);
    const imgs = page.$$("#msgs img[data-gif]").map((i) => i.getAttribute("src"));
    expect(imgs).toEqual(["https://media.giphy.com/media/abc-123/giphy.gif", "https://media.giphy.com/media/XyZ789/giphy.gif"]);
    const a = page.$("#msgs a[href]");
    expect(a.getAttribute("href")).toBe("https://example.com/x?a=1&b=2");   // the full stop after it isn't part of it
    expect(a.getAttribute("rel")).toContain("noopener");
    expect(page.$$("#msgs a[href]")).toHaveLength(1);                          // not javascript:
    expect(page.$$("#msgs .showpic")).toHaveLength(0);                         // not a picture
    expect(page.errors).toEqual([]);
  });

  it("shows a picture link only when asked", async () => {
    page = await bootPage();
    page.send(snapshot({ channels: CH, messages: [msg("look https://pics.example.org/trail.JPG", 1)] }));
    await page.wait(100);
    expect(page.$$("#msgs img")).toHaveLength(0);                              // nothing loaded from that site yet
    const b = page.$("#msgs .showpic");
    expect(b.title).toContain("pics.example.org");
    page.click(b);
    const img = page.$("#msgs img[data-pic]");
    expect(img.getAttribute("src")).toBe("https://pics.example.org/trail.JPG");
    expect(img.getAttribute("referrerpolicy")).toBe("no-referrer");
    expect(page.errors).toEqual([]);
  });

  it("searches GIPHY and sends the GIF the way the radio's apps show it", async () => {
    page = await bootPage({ api: gifs(true) });
    page.send(snapshot({ channels: CH, kind: "meshcore", caps: { traffic: true, text: { maxBytes: 160, prefix: true } } }));
    await page.wait(100);
    page.$("#txt").value = "half typed";
    page.click(page.$("#gifBtn"));
    await page.wait(20);
    expect(page.$("#gifdlg").hidden).toBe(false);
    expect(page.fetched).toContain("/api/gifs?q=");
    const q = page.$("#gifQ"); q.value = "cat"; q.dispatchEvent(new page.window.Event("input", { bubbles: true }));
    await page.wait(500);
    expect(page.fetched).toContain("/api/gifs?q=cat");
    page.click(page.$("#gifMore"));
    await page.wait(20);
    expect(page.fetched).toContain("/api/gifs?q=cat&offset=24");
    page.click(page.$('#gifdlg [data-gid="cat1"]'));
    expect(page.sent()).toContainEqual({ type: "send", text: "g:cat1", channel: 0 });   // as MeshCore Open sends them
    expect(page.$("#txt").value).toBe("half typed");                                     // what was being typed stays
    expect(page.$("#gifdlg").hidden).toBe(true);
    expect(page.errors).toEqual([]);
  });

  it("sends a GIPHY link on Meshtastic", async () => {
    page = await bootPage({ api: gifs(true) });
    page.send(snapshot({ channels: CH }));
    await page.wait(100);
    page.click(page.$("#gifBtn"));
    await page.wait(20);
    page.click(page.$('#gifdlg [data-gid="cat1"]'));
    expect(page.sent()).toContainEqual({ type: "send", text: "https://media.giphy.com/media/cat1/giphy.gif", channel: 0 });
    expect(page.errors).toEqual([]);
  });

  it("draws MeshCore Open's im3: pictures with the codec, loaded only when one shows", async () => {
    const fx = JSON.parse(readFileSync(new URL("./fixtures/mcoimg/v3-js-decoder-fixtures.json", import.meta.url), "utf8")).fixtures;
    const big = fx.reduce((a: any, f: any) => (f.width * f.height > a.width * a.height ? f : a));
    page = await bootPage();
    page.send(snapshot({ channels: CH }));
    await page.wait(100);
    expect(page.$('script[src*="mcoimg"]')).toBeNull();                       // no picture yet: not loaded
    page.send({ ...msg(fx[0].text, 1), type: "text" });
    page.send({ ...msg(big.text, 2), type: "text" });
    page.send({ ...msg("im3:AAAAAAAA", 3), type: "text" });                   // damaged
    await page.wait(400);
    const imgs = page.$$("#msgs .mimg.mco img");
    expect(imgs.map((i) => [i.getAttribute("src"), i.getAttribute("width")])).toEqual([
      ["data:image/png;base64,4x2", "32"],                                      // tiny: drawn 8× as big
      [`data:image/png;base64,${big.width}x${big.height}`, String(big.width * Math.max(1, Math.min(8, Math.floor(160 / Math.max(big.width, big.height)))))]]);
    expect(text(page.$$("#msgs .row").at(-1))).toContain("Can't show this picture");
    expect(page.$$('script[src*="mcoimg"]').map((e) => e.getAttribute("src"))).toEqual(["vendor/mcoimg/mcoimg-v3-codec.global.js", "mcoimg-view.js"]);
    page.send({ ...msg(fx[0].text, 5), type: "text" });                        // the same picture again: drawn already
    await page.wait(20);
    expect(page.$$("#msgs .mimg.mco img")).toHaveLength(3);
    expect(page.errors).toEqual([]);
  });

  it("draws MeshCore Open's im4: drawings with its own decoder, loaded only when one shows", async () => {
    const fx: any[] = JSON.parse(readFileSync(new URL("./fixtures/mcoimg/v4-fixtures.json", import.meta.url), "utf8")).fixtures;
    const of = (name: string) => fx.find((f) => f.name === name).text;
    page = await bootPage();
    page.window.devicePixelRatio = 2;
    page.send(snapshot({ channels: CH }));
    await page.wait(100);
    page.send({ ...msg(fx[0].text.replace(/^im4:/, "im3:"), 1), type: "text" });   // not a picture: v3 only, no v4 decoder yet
    await page.wait(300);
    expect(page.$$('script[src*="mcoimg"]').map((e) => e.getAttribute("src"))).toEqual(["vendor/mcoimg/mcoimg-v3-codec.global.js", "mcoimg-view.js"]);
    page.send({ ...msg(of("rects"), 2), type: "text" });                        // 64×48
    page.send({ ...msg(of("tail-target"), 3), type: "text" });                  // addressed to Bob
    page.send({ ...msg(of("truncated-1"), 4), type: "text" });                  // damaged
    await until(() => page!.$$("#msgs .mimg.mco img.drawing").length === 2);
    const rows = page.$$("#msgs .row");
    expect(text(rows.at(-1))).toContain("✏️ Drawing");
    expect(text(rows.at(-1))).toContain("Can't show this drawing");
    const [rects, bob] = page.$$("#msgs .mimg.mco img.drawing");
    expect([rects.getAttribute("width"), rects.getAttribute("height"), rects.getAttribute("src")]).toEqual(["160", "120", "data:image/png;base64,320x240"]);
    expect(rects.title).toBe("64×48 drawing from MeshCore Open");
    expect(bob.title).toBe("64×48 drawing from MeshCore Open, for Bob");
    expect(page.$$('script[src*="mcoimg"]').map((e) => e.getAttribute("src"))).toEqual(
      ["vendor/mcoimg/mcoimg-v3-codec.global.js", "mcoimg-view.js", "vendor/mcoimg/mcoimg-v4.js", "mcoimg-v4-render.js"]);
    expect(page.errors).toEqual([]);
  });

  it("fits a picture into one message and sends it as text, or as channel data when the radio can", async () => {
    page = await bootPage();
    const w = page.window, W = 40, H = 30, data = new Uint8ClampedArray(W * H * 4);
    for (let i = 0; i < W * H; i++) data.set(i % W < 20 ? [200, 40, 40, 255] : [40, 40, 200, 255], i * 4);   // red | blue
    w.createImageBitmap = async () => ({ width: W, height: H });               // jsdom can't read picture files
    const draw = w.HTMLCanvasElement.prototype.getContext;
    w.HTMLCanvasElement.prototype.getContext = function (this: any, ...a: any[]) {    // the picture's pixels, as read back
      const ctx = draw.apply(this, a);
      return new Proxy(ctx, { get: (t: any, k) => (k === "getImageData" ? () => ({ width: W, height: H, data }) : t[k]) });
    };
    page.send(snapshot({ channels: CH, kind: "meshcore", caps: { traffic: true, text: { maxBytes: 160, prefix: true } } }));
    await page.wait(100);
    expect(page.$("#picBtn").hidden).toBe(false);
    page.evalInPage("openPic(new File(['x'], 'trail.png', { type: 'image/png' }))");
    await until(() => page!.$("#pdSend") && !page!.$("#pdSend").disabled, 20_000);
    expect(text(page.$("#picdlg"))).toMatch(/\d+×\d+, \d+ colours · \d+ of 156 bytes: fits/);   // 160 minus "Me: "
    expect(page.$("#picdlg .pd-prev img")).not.toBeNull();
    page.click(page.$("#pdSend"));
    const sent = page.sent().filter((m: any) => m.type === "send").at(-1);
    expect(sent).toMatchObject({ type: "send", channel: 0 });
    expect(sent.text).toMatch(/^im3:\S+$/);
    expect(page.$("#picdlg").hidden).toBe(true);

    // a radio that sends channel data: the same picture goes out as it
    page.send({ type: "channelData", on: true });
    page.evalInPage("openPic(new File(['x'], 'trail.png', { type: 'image/png' }))");
    await until(() => page!.$("#pdSend") && !page!.$("#pdSend").disabled, 20_000);
    expect(text(page.$("#picdlg"))).toMatch(/of 160 bytes: fits.*channel data/);  // 163 - 1 - "Me"
    const size = page.$("#pdSize"); size.value = "8"; size.dispatchEvent(new w.Event("change", { bubbles: true }));
    await until(() => page!.$("#picdlg .pd-fit")?.textContent.startsWith("8×6"), 20_000);
    page.click(page.$("#pdSend"));
    const pic = page.sent().filter((m: any) => m.type === "sendPicture").at(-1);
    expect(pic.channel).toBe(0);
    expect(Buffer.from(pic.data, "base64")[0]).toBe(0x13);
    w.HTMLCanvasElement.prototype.getContext = draw;
    expect(page.errors).toEqual([]);
  }, 60_000);

  it("sends a MediaMesh photo in a direct message, and says the pieces go when their app asks", async () => {
    page = await bootPage();
    const w = page.window, W = 40, H = 30, data = new Uint8ClampedArray(W * H * 4).fill(128);
    w.createImageBitmap = async () => ({ width: W, height: H });
    const draw = w.HTMLCanvasElement.prototype.getContext;
    w.HTMLCanvasElement.prototype.getContext = function (this: any, ...a: any[]) {
      const ctx = draw.apply(this, a);
      return new Proxy(ctx, { get: (t: any, k) => (k === "getImageData" ? () => ({ width: W, height: H, data }) : t[k]) });
    };
    const posted: any[] = [], workers: any[] = [];
    w.Worker = class { onmessage: any = null; constructor(readonly url: string) { workers.push(this); } postMessage(m: unknown) { posted.push(m); } };
    w.VideoEncoder = function () {};
    // channel data isn't needed for a direct message: the pieces go as raw data along the route
    page.send(snapshot({ channels: [{ index: 0, name: "Public", role: "primary", named: true }], kind: "meshcore", channelData: false, caps: { traffic: true, photos: true, text: { maxBytes: 160, prefix: true } } }));
    await page.wait(100);
    page.click(page.$(`#nodes .row[data-n="${B}"]`));
    expect(page.$("#txt").placeholder).toMatch(/^Direct message to Bravo/);
    page.evalInPage("openPic(new File(['x'], 'lake.png', { type: 'image/png' }))");
    await until(() => posted.length === 1);
    expect(page.$('#picdlg [data-pmode="photo"]').disabled).toBe(false);
    expect(text(page.$("#picdlg .pd-acts span"))).toMatch(/^Announced to Bravo in a direct message, as the phone apps send photos\. Their app asks for it/);
    const payload = Uint8Array.from({ length: 2700 }, (_, i) => (i === 0 ? 2 : i === 1 ? 10 : i & 0xff));
    workers[0].onmessage({ data: { id: posted[0].id, result: { payload, width: 576, height: 384, aspect: 1.5, thumbBytes: 10, photoBytes: 2688 } } });
    await until(() => !page!.$("#pdSend").disabled);
    page.click(page.$("#pdSend"));
    const sent = page.sent().filter((m: any) => m.type === "sendPhoto").at(-1);
    expect(sent).toMatchObject({ to: B, aspect: 1.5 });
    expect(sent.channel).toBeUndefined();
    // Under it in the conversation
    const sid = "0000abce";
    page.send({ type: "text", mid: 31, from: ME, to: B, channel: 0, time: Date.now(), text: `VI1:${parseInt(sid, 16).toString(36)}:14:i:46 IMAGE` });
    page.send({ type: "mediaSend", sid, state: "offered", sent: 0, pieces: 18 });
    await page.wait(50);
    expect(text(page.$(`#msgs .mimg[data-sid="${sid}"]`))).toBe("📤 Sent: the pieces go when their app asks for them");
    page.send({ type: "mediaSend", sid, state: "answering", sent: 4, pieces: 18 });
    expect(text(page.$(`#msgs .mimg[data-sid="${sid}"]`))).toBe("📤 Answering a request: 4 of 18 pieces");
    w.HTMLCanvasElement.prototype.getContext = draw;
    expect(page.errors).toEqual([]);
  });

  describe("voice clips", () => {
    const WASM = readFileSync(new URL("../public/vendor/codec2/codec2.wasm", import.meta.url));
    const CHS = [{ index: 0, name: "Public", role: "primary", named: true }, { index: 4, name: "#mediamesh", role: "secondary", named: true }];
    const MCV = { channels: CHS, kind: "meshcore", channelData: true, canEditSettings: true, caps: { traffic: true, photos: true, text: { maxBytes: 160, prefix: true } } };
    /** The page's player and blob URLs stood in for (jsdom plays nothing). */
    const fakeAudio = (w: any) => {
      const made: any[] = [];
      w.URL.createObjectURL = () => `blob:clip${made.length}`; w.URL.revokeObjectURL = () => {};
      w.Audio = class { paused = true; currentTime = 0; onplay: any; onpause: any; ontimeupdate: any; onended: any;
        constructor(public src: string) { made.push(this); }
        play() { this.paused = false; this.onplay?.(); return Promise.resolve(); } pause() { this.paused = true; this.onpause?.(); } };
      return made;
    };

    it("plays one from its pieces with the codec, the missing ones as silence, and keeps playing through a redraw", async () => {
      const sid = "0000beef", b64 = (n: number) => Buffer.from(Uint8Array.from({ length: n }, (_, i) => (i * 37) & 0xff)).toString("base64");
      page = await bootPage({ api: (u) => u.pathname === "/vendor/codec2/codec2.wasm" ? { body: null, bytes: WASM }
        : u.pathname === `/api/media/${sid}` ? { body: { sid, kind: "voice", pieces: 3, have: 2, complete: false, mode: 1, data: "", parts: [b64(156), null, b64(156)] } } : undefined });
      const made = fakeAudio(page.window);
      page.send(snapshot(MCV));
      await page.wait(100);
      page.click(page.$('#msgtabs [data-mt="ch4"]'));
      page.send({ type: "text", mid: 21, from: A, to: BCAST, channel: 4, time: Date.now(), text: `VE3:${parseInt(sid, 16).toString(36)}:1:3:3 on my way` });
      await until(() => !!page!.$('#msgs [data-play="0000beef"]'), 10_000);
      expect(text(page.$("#msgs .coded"))).toBe("🎤 Voice message: on my way");
      expect(text(page.$('#msgs [data-play="0000beef"]'))).toBe("▶ 0:03");            // 3 pieces of 1200 (26 frames each)
      expect(text(page.$("#msgs .mimg .vnote"))).toBe("📥 2 of 3 pieces heard: the missing ones play as silence");
      expect(text(page.$("#msgs [data-fetch]"))).toBe("📥 Get voice clip");
      page.click(page.$('#msgs [data-play="0000beef"]'));
      expect(made).toHaveLength(1);
      expect(made[0].src).toMatch(/^blob:/);
      expect(page.$('#msgs [data-play="0000beef"]').getAttribute("aria-pressed")).toBe("true");
      page.send({ type: "text", mid: 22, from: B, to: BCAST, channel: 4, time: Date.now(), text: "heard you" });   // the list redraws
      await page.wait(50);
      expect(made[0].paused).toBe(false);
      expect(text(page.$('#msgs [data-play="0000beef"]'))).toMatch(/^⏸/);
      page.click(page.$('#msgs [data-play="0000beef"]'));                              // pause
      expect(made[0].paused).toBe(true);
      made[0].currentTime = 3; made[0].ontimeupdate(); made[0].onended();           // played to the end: shows its length again
      expect(text(page.$('#msgs [data-play="0000beef"]'))).toBe("▶ 0:03");
      expect(page.errors).toEqual([]);
    }, 30_000);

    it("records one from the microphone, encodes it as Codec2 1200, and sends it on a channel", async () => {
      page = await bootPage({ api: (u) => u.pathname === "/vendor/codec2/codec2.wasm" ? { body: null, bytes: WASM } : undefined });
      const w = page.window; fakeAudio(w);
      let node: any; const stopped: string[] = [];
      w.navigator.mediaDevices = { getUserMedia: async () => ({ getTracks: () => [{ stop: () => stopped.push("mic") }] }) };
      w.AudioContext = class { sampleRate = 48000;
        createMediaStreamSource() { return { connect() {}, disconnect() {} }; }
        createScriptProcessor() { return node = { connect() {}, disconnect() {}, onaudioprocess: null }; }
        close() { stopped.push("ctx"); return Promise.resolve(); } };
      page.send(snapshot({ ...MCV, channelData: false }));
      await page.wait(100);
      expect(page.$("#micBtn").hidden).toBe(true);                               // the radio can't send channel data
      page.send(snapshot(MCV));
      await page.wait(100);
      expect(page.$("#micBtn").hidden).toBe(false);
      page.click(page.$("#micBtn"));                                             // on Public: not there
      expect(text(page.$("#voicedlg .err"))).toMatch(/aren’t sent on the Public channel/);
      expect(page.$("#vdRec").disabled).toBe(true);
      page.click(page.$("#vdX"));
      page.click(page.$('#msgtabs [data-mt="ch4"]'));
      page.click(page.$("#micBtn"));
      expect(page.$("#voicedlg").hidden).toBe(false);
      page.click(page.$("#vdRec"));
      await until(() => !!node?.onaudioprocess);
      expect(text(page.$("#vdRec"))).toBe("■ Stop");
      // 2.5 s of a voice-like sound at 48 kHz
      for (let k = 0, t = 0; k < 30; k++) {
        const d = new Float32Array(4096);
        for (let i = 0; i < d.length; i++, t++) d[i] = 0.2 * Math.sin(2 * Math.PI * 140 * t / 48000) + 0.1 * Math.sin(2 * Math.PI * 280 * t / 48000);
        node.onaudioprocess({ inputBuffer: { getChannelData: () => d } });
      }
      page.click(page.$("#vdRec"));
      expect(stopped).toEqual(["mic", "ctx"]);
      await until(() => !!page!.$("#vdSend") && !page!.$("#vdSend").disabled, 10_000);
      expect(text(page.$("#voicedlg .pd-fit"))).toBe("3 s · 3 pieces · 384 bytes (Codec2 1200) · about 3 s on air");
      const cap = page.$("#vdCap"); cap.value = " on my way "; cap.dispatchEvent(new w.Event("input", { bubbles: true }));
      page.click(page.$("#vdSend"));
      const sent = page.sent().filter((m: any) => m.type === "sendVoice").at(-1);
      expect(sent).toMatchObject({ channel: 4, seconds: 3, caption: "on my way" });
      expect(Buffer.from(sent.data, "base64").length).toBe(384);                 // 64 frames of 6 bytes
      expect(page.$("#voicedlg").hidden).toBe(true);
      expect(page.errors).toEqual([]);
    }, 30_000);
  });

  it("sends a MediaMesh photo on a channel at the phone apps' detail levels, Standard first", async () => {
    page = await bootPage();
    const w = page.window, W = 40, H = 30, data = new Uint8ClampedArray(W * H * 4).fill(128);
    w.createImageBitmap = async () => ({ width: W, height: H });               // jsdom can't read picture files
    const draw = w.HTMLCanvasElement.prototype.getContext;
    w.HTMLCanvasElement.prototype.getContext = function (this: any, ...a: any[]) {
      const ctx = draw.apply(this, a);
      return new Proxy(ctx, { get: (t: any, k) => (k === "getImageData" ? () => ({ width: W, height: H, data }) : t[k]) });
    };
    // The encoder runs in a worker with WebCodecs: stood in for here
    const posted: any[] = [];
    class FakeWorker { onmessage: ((e: { data: unknown }) => void) | null = null; constructor(readonly url: string) { workers.push(this); } postMessage(m: unknown) { posted.push(m); } }
    const workers: FakeWorker[] = [];
    w.Worker = FakeWorker; w.VideoEncoder = function () {};
    const CHS = [{ index: 0, name: "Public", role: "primary", named: true }, { index: 4, name: "#mediamesh", role: "secondary", named: true }];
    page.send(snapshot({ channels: CHS, kind: "meshcore", channelData: true, caps: { traffic: true, photos: true, text: { maxBytes: 160, prefix: true } } }));
    await page.wait(100);
    // On Public: only the small picture
    page.evalInPage("openPic(new File(['x'], 'lake.png', { type: 'image/png' }))");
    await until(() => !!page!.$("#picdlg [data-pmode]"));
    expect(page.$('#picdlg [data-pmode="photo"]').disabled).toBe(true);
    expect(page.$('#picdlg [data-pmode="photo"]').title).toMatch(/aren’t sent on the Public channel/);
    page.evalInPage("closePic()");

    page.click(page.$('#msgtabs [data-mt="ch4"]'));
    page.evalInPage("openPic(new File(['x'], 'lake.png', { type: 'image/png' }))");
    await until(() => posted.length === 1);
    expect(workers[0]!.url).toBe("av1-photo.js");
    expect(posted[0]).toMatchObject({ level: "standard", src: { width: W, height: H } });
    expect([...page.$$("#pdLevel option")].map((o: any) => o.textContent)).toEqual(
      ["Standard (2,750 bytes)", "More detail (5,500 bytes)", "Sharp (11,000 bytes)", "Super Sharp (38,500 bytes)"]);
    expect(page.$("#pdSend").disabled).toBe(true);                             // still encoding
    workers[0]!.onmessage!({ data: { id: posted[0].id, progress: "Trying 512 px…" } });
    expect(text(page.$("#pdStatus"))).toBe("Encoding… Trying 512 px…");
    const payload = Uint8Array.from({ length: 2700 }, (_, i) => (i === 0 ? 2 : i === 1 ? 10 : i & 0xff));
    workers[0]!.onmessage!({ data: { id: posted[0].id, result: { payload, width: 576, height: 384, aspect: 1.5, thumbBytes: 10, photoBytes: 2688 } } });
    await until(() => !page!.$("#pdSend").disabled);
    expect(text(page.$("#picdlg"))).toContain("576×384 · 18 pieces · 2,700 bytes · about 16 s on air");
    // Another level: encoded again (each once)
    const level = page.$("#pdLevel"); level.value = "superSharp"; level.dispatchEvent(new w.Event("change", { bubbles: true }));
    expect(posted.at(-1)).toMatchObject({ level: "superSharp" });
    const again = page.$("#pdLevel"); again.value = "standard"; again.dispatchEvent(new w.Event("change", { bubbles: true })); // redrawn
    expect(posted).toHaveLength(2);
    const cap = page.$("#pdCap"); cap.value = " at the lake "; cap.dispatchEvent(new w.Event("input", { bubbles: true }));
    page.click(page.$("#pdSend"));
    const sent = page.sent().filter((m: any) => m.type === "sendPhoto").at(-1);
    expect(sent).toMatchObject({ channel: 4, aspect: 1.5, caption: "at the lake" });
    expect(Buffer.from(sent.data, "base64")).toEqual(Buffer.from(payload));
    expect(page.$("#picdlg").hidden).toBe(true);

    // How it goes, under the photo in the chat
    const sid = "0000abcd";
    page.send({ type: "text", mid: 9, from: ME, to: BCAST, channel: 4, time: Date.now(), text: `VI1:${parseInt(sid, 16).toString(36)}:14:i:46 IMAGE at the lake` });
    page.send({ type: "mediaSend", sid, state: "pushing", sent: 5, pieces: 18 });
    await page.wait(50);
    expect(text(page.$(`#msgs .mimg[data-sid="${sid}"]`))).toContain("📤 Sending 5 of 18 pieces…");
    page.send({ type: "mediaSend", sid, state: "failed", sent: 7, pieces: 18, error: "Radio disconnected" });
    await page.wait(20);
    expect(text(page.$(`#msgs .mimg[data-sid="${sid}"]`))).toContain("Stopped after 7 of 18 pieces: Radio disconnected");
    // A browser without an AV1 encoder: the small picture only, and why
    delete w.VideoEncoder;
    page.evalInPage("openPic(new File(['x'], 'lake.png', { type: 'image/png' }))");
    await until(() => !!page!.$("#picdlg [data-pmode]"));
    expect(page.$('#picdlg [data-pmode="small"]').getAttribute("aria-checked")).toBe("true");
    expect(page.$('#picdlg [data-pmode="photo"]').title).toBe("This browser can’t encode AV1 photos: use Chrome or Edge");
    page.evalInPage("closePic()");
    w.HTMLCanvasElement.prototype.getContext = draw;
    expect(page.errors).toEqual([]);
  }, 60_000);

  it("offers pictures only on MeshCore radios", async () => {
    page = await bootPage();
    page.send(snapshot({ channels: CH }));
    await page.wait(100);
    expect(page.$("#picBtn").hidden).toBe(true);
    expect(page.$("#drawBtn").hidden).toBe(true);
  });

  describe("drawing one and sending it", () => {
    const open = async (): Promise<Page> => {
      const page = await bootPage();
      const w = page.window;
      w.HTMLCanvasElement.prototype.getBoundingClientRect = () => ({ left: 0, top: 0, width: 384, height: 288, right: 384, bottom: 288 });
      page.send(snapshot({ channels: CH, kind: "meshcore", caps: { traffic: true, text: { maxBytes: 160, prefix: true } } }));
      await page.wait(100);
      expect(page.$("#drawBtn").hidden).toBe(false);
      page.click(page.$("#drawBtn"));
      await until(() => !!page.$("#drawdlg .dr-col"));
      await until(() => /Draw something/.test(text(page.$("#drawdlg"))));
      return page;
    };
    // a drag across the 96×72 canvas, shown 384×288: 4 screen pixels to a drawing pixel
    const drag = (pts: [number, number][]) => {
      const fire = (type: string, [x, y]: [number, number]) =>
        page!.$("#drCanvas").dispatchEvent(new page!.window.MouseEvent(type, { clientX: x * 4 + 1, clientY: y * 4 + 1, bubbles: true }));
      fire("pointerdown", pts[0]!); pts.slice(1).forEach((p) => fire("pointermove", p)); fire("pointerup", pts.at(-1)!);
    };
    const tool = (k: string) => page!.click(page!.$(`#drawdlg [data-tool="${k}"]`));
    const decode = (t: string) => JSON.parse(page!.evalInPage<string>(`MCOImgV4.decodeText(${JSON.stringify(t)})`));

    it("draws with each tool, undoes, and sends it as an im4: message MeshCore Open reads", async () => {
      page = await open();
      expect(page.$$("#drawdlg [data-tool]").map((b: any) => b.dataset.tool)).toEqual(["pen", "line", "rect", "ellipse", "text"]);
      expect(page.$("#drSend").disabled).toBe(true);
      drag([[2, 2], [3, 5], [4, 9], [6, 12], [9, 14], [9, 14]]);                // freehand
      tool("line"); drag([[10, 60], [50, 60]]);
      page.click(page.$('#drawdlg [data-color="3"]'));                         // red
      const fill = page.$("#drFill"); fill.checked = true; fill.dispatchEvent(new page.window.Event("change", { bubbles: true }));
      tool("rect"); drag([[60, 10], [80, 30]]);
      tool("ellipse"); drag([[20, 30], [50, 45]]);
      tool("text");
      page.click(page.$("#drCanvas")); drag([[5, 50], [5, 50]]);
      expect(text(page.$("#drawdlg .err"))).toContain("Type the text first");
      const input = page.$("#drText"); input.value = "Hi!"; input.dispatchEvent(new page.window.Event("input", { bubbles: true }));
      drag([[5, 20], [5, 20]]);
      expect(text(page.$("#drawdlg"))).toMatch(/\d+ of 156 bytes: fits/);   // as text: 160 minus "Me: "
      expect(page.evalInPage("drawDoc(draw.figs).figures.every(f=>f.visible===true)")).toBe(true);   // the painter shows only visible ones
      tool("pen"); drag([[90, 70], [90, 70]]);                                  // a click: a dot
      page.$("#drawdlg").dispatchEvent(new page.window.KeyboardEvent("keydown", { key: "z", ctrlKey: true, bubbles: true }));
      page.click(page.$("#drSend"));
      const sent = page.sent().filter((m: any) => m.type === "send").at(-1);
      expect(sent).toMatchObject({ type: "send", channel: 0 });
      expect(sent.text).toMatch(/^im4:\S+$/);
      const d = decode(sent.text).document;
      expect([d.width, d.height, d.profile, d.background]).toEqual([96, 72, 3, 0]);
      expect(d.figures.map((f: any) => f.type)).toEqual(["path", "line", "rect", "ellipse", "text"]);
      const [pen, line, rect, oval, words] = d.figures, colour = (i: number | null) => (i == null ? null : d.palette[i]);
      expect(pen.points[0]).toEqual([2, 2]); expect(pen.points.at(-1)).toEqual([9, 14]);
      expect(pen.points.length).toBeLessThan(6);                                // simplified
      expect([line.start, line.end, colour(line.style.stroke)]).toEqual([[10, 60], [50, 60], 2]);   // black
      expect([rect.first, rect.second, rect.third, colour(rect.style.fill)]).toEqual([[60, 10], [80, 30], [60, 30], 3]);
      expect([oval.first, oval.second, oval.third]).toEqual([[20, 38], [50, 38], [20, 45]]);
      expect([words.text, words.origin, words.fontSize, colour(words.style.stroke)]).toEqual(["Hi!", [5, 20], 12, 3]);
      expect(page.$("#drawdlg").hidden).toBe(true);
      expect(page.errors).toEqual([]);
    }, 30_000);

    it("sends it as channel data when the radio can, and not as a reply", async () => {
      page = await open();
      page.send({ type: "channelData", on: true });
      await page.wait(20);
      tool("rect"); drag([[10, 10], [40, 30]]);
      expect(text(page.$("#drawdlg"))).toMatch(/\d+ of 160 bytes: fits.*channel data/);   // 163 - 1 - "Me"
      expect(page.$("#drSize").disabled).toBe(true);                           // the canvas size is fixed once there's a drawing
      page.evalInPage("replyingTo={mid:1,from:0,channel:0,text:'hi',time:Date.now()}");
      page.click(page.$("#drSend"));
      const m = page.sent().filter((x: any) => x.type === "sendPicture").at(-1);
      expect(m.channel).toBe(0);
      const app = Buffer.from(m.data, "base64");
      expect(app[0]).toBe(0x14);
      const d = decode(mcoimgText(app)!).document;                            // as the server keeps it
      expect(d.figures).toMatchObject([{ type: "rect", first: [10, 10], second: [40, 30] }]);
      expect(page.evalInPage("replyingTo")).toBeNull();
      expect(text(page.$("#status"))).toContain("not as a reply");
      expect(page.errors).toEqual([]);
    }, 30_000);

    it("says when it's too big to send, and starts again on Clear", async () => {
      page = await open();
      tool("text");
      const input = page.$("#drText");
      input.value = "A long line of text that keeps on going and going well past what one radio message can carry, honestly";
      input.dispatchEvent(new page.window.Event("input", { bubbles: true }));
      drag([[1, 1], [1, 1]]);
      for (let y = 10; y < 70; y += 6) {                                        // the box is drawn again after each one
        const box = page.$("#drText"); box.value = "more words here, and more"; box.dispatchEvent(new page.window.Event("input", { bubbles: true }));
        drag([[1, y], [1, y]]);
      }
      expect(text(page.$("#drawdlg"))).toMatch(/\d+ bytes too big/);
      expect(page.$("#drSend").disabled).toBe(true);
      page.click(page.$("#drClear"));
      expect(text(page.$("#drawdlg"))).toContain("Draw something");
      expect(page.errors).toEqual([]);
    }, 30_000);
  });

  it("shows pictures, drawings and GIFs in the Media list too", async () => {
    const fx = JSON.parse(readFileSync(new URL("./fixtures/mcoimg/v3-js-decoder-fixtures.json", import.meta.url), "utf8")).fixtures;
    const v4 = JSON.parse(readFileSync(new URL("./fixtures/mcoimg/v4-fixtures.json", import.meta.url), "utf8")).fixtures;
    page = await bootPage({ api: (u) => u.pathname === "/api/media" ? { body: { truncated: false, messages: [
      { ...msg(fx[0].text, 1), kind: "photo", label: "📷 Photo" }, { ...msg("g:cat1", 2), kind: "gif", label: "GIF" },
      { ...msg(v4.find((f: any) => f.name === "tiny").text, 3), kind: "photo", label: "✏️ Drawing" }] } } : undefined });
    page.send(snapshot({ channels: CH }));
    await page.wait(100);
    page.click(page.$("#mediaBtn"));
    await page.wait(400);
    expect(page.$("#msgs .row.media .mimg.mco img").getAttribute("src")).toBe("data:image/png;base64,4x2");
    expect(page.$("#msgs .row.media img[data-gif]").getAttribute("src")).toBe("https://media.giphy.com/media/cat1/giphy.gif");
    await until(() => !!page!.$("#msgs .row.media img.drawing"));
    expect(page.$("#msgs .row.media img.drawing").getAttribute("width")).toBe("8");   // 1×1, drawn at most 8× as big
    expect(page.errors).toEqual([]);
  });

  it("asks for a GIPHY key on this PC, and only says how elsewhere", async () => {
    page = await bootPage({ api: gifs(false) });
    page.send(snapshot({ channels: CH, canEditSettings: true }));
    await page.wait(100);
    page.click(page.$("#gifBtn"));
    await page.wait(20);
    expect(text(page.$("#gifdlg"))).toContain("developers.giphy.com");
    page.$("#gifKey").value = " abcdefghij0123456789 ";
    page.$("#gifKeyForm").dispatchEvent(new page.window.Event("submit", { bubbles: true, cancelable: true }));
    expect(page.sent()).toContainEqual({ type: "giphyKey", key: "abcdefghij0123456789" });
    page.send({ type: "error", text: "GIPHY key not saved: That doesn't look like a GIPHY API key" });
    await page.wait(20);
    expect(text(page.$("#gifdlg .err"))).toBe("That doesn't look like a GIPHY API key");
    page.close();

    page = await bootPage({ api: gifs(false) });
    page.send(snapshot({ channels: CH, canEditSettings: false }));
    await page.wait(100);
    page.click(page.$("#gifBtn"));
    await page.wait(20);
    expect(page.$("#gifKey")).toBeNull();
    expect(text(page.$("#gifdlg"))).toContain("on the PC running Watch");
    expect(page.errors).toEqual([]);
  });
});
