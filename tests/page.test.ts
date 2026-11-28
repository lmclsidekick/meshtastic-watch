// The map page in a simulated browser: it must boot, render server messages and react to controls without errors.
import { afterEach, describe, expect, it } from "vitest";
import { bootPage, type Page } from "./helpers/page.js";

const ME = 0x11111111, A = 0x222222aa, B = 0x333333bb, BCAST = 0xffffffff;
const now = Date.now();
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
const text = (el: any) => el.textContent.replace(/\s+/g, " ").trim();

let page: Page | undefined;
afterEach(() => { page?.close(); page = undefined; });

describe("map page", () => {
  it("boots and renders a snapshot with history", async () => {
    page = await bootPage();
    page.send(snapshot());
    await page.wait(400);
    expect(text(page.$("#status"))).toBe("Radio connected ble test");
    expect(page.$$("#nodes .row")).toHaveLength(3);
    expect(page.$$("#feed .row.hist")).toHaveLength(1);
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
    expect(page.$$("#feed .row")).toHaveLength(3);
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
    expect(page.$$("#feed .row")).toHaveLength(0);
    expect(page.$$("#msgs .row")).toHaveLength(0);
    expect(text(page.$("#nbcount"))).toBe("0");
    expect(page.$("#send").disabled).toBe(false);
    expect(page.errors).toEqual([]);
  });
});
