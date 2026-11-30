// Phone alerts: what ntfy, Telegram and a webhook receive, filtering, the per-minute cap, and failures.
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createServer, type Server } from "node:http";
import { Notifier, channelsFor, notifyConfigFromEnv, errText, describe as describeConfig, type NotifyConfig } from "../src/notify.js";
import type { AlertRow } from "../src/db.js";

interface Got { path: string; headers: Record<string, any>; body: string }
let server: Server, base: string, got: Got[], status: number, delayMs: number;

beforeEach(async () => {
  got = []; status = 200; delayMs = 0;
  server = createServer((req, res) => {
    let body = ""; req.setEncoding("utf8");
    req.on("data", (d) => (body += d));
    req.on("end", () => { got.push({ path: req.url!, headers: req.headers, body }); setTimeout(() => { res.statusCode = status; res.end(status === 200 ? "ok" : "nope"); }, delayMs); });
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", () => r()));
  base = `http://127.0.0.1:${(server.address() as any).port}`;
});
afterEach(() => new Promise<void>((r) => { server.closeAllConnections(); server.close(() => r()); }));

const alert = (kind: AlertRow["kind"], text: string, num = 0xabcd): AlertRow => ({ id: 1, time: 1_800_000_000_000, num, kind, text });
const quietLog = { error: (..._a: unknown[]) => {} } as any;
function notifier(c: NotifyConfig, now = () => 0, log = quietLog) { return new Notifier(channelsFor(c, base), c, now, log); }

describe("channels", () => {
  it("ntfy: the text as the body, a title and tag, high priority for messages and low battery, and the token", async () => {
    const n = notifier({ ntfyUrl: `${base}/my-topic`, ntfyToken: "tk_abc" });
    await n.alert(alert("message", "Message from Ridge: meet at 6 ✓"));
    await n.alert(alert("quiet", "Ridge has not been heard for 1 h"));
    expect(got[0]).toMatchObject({ path: "/my-topic", body: "Message from Ridge: meet at 6 ✓" });
    expect(got[0].headers).toMatchObject({ title: "Message", tags: "speech_balloon", priority: "high", authorization: "Bearer tk_abc" });
    expect(got[1].headers).toMatchObject({ title: "Node quiet", tags: "zzz" });
    expect(got[1].headers.priority).toBeUndefined();
  });

  it("Telegram: sendMessage to the chat with the title and text", async () => {
    await notifier({ telegramToken: "123:ABC", telegramChat: "-1001" }).alert(alert("battery", "Ridge battery is low: 12%"));
    expect(got[0].path).toBe("/bot123:ABC/sendMessage");
    expect(JSON.parse(got[0].body)).toEqual({ chat_id: "-1001", text: "Low battery\nRidge battery is low: 12%", disable_web_page_preview: true });
  });

  it("webhook: a JSON description of the alert", async () => {
    await notifier({ webhookUrl: `${base}/hook` }).alert(alert("new", "New node heard: !0000abcd"));
    expect(got[0].path).toBe("/hook");
    expect(got[0].headers["content-type"]).toBe("application/json");
    expect(JSON.parse(got[0].body)).toEqual({ title: "New node", text: "New node heard: !0000abcd", kind: "new", node: "!0000abcd", num: 0xabcd, time: 1_800_000_000_000 });
  });

  it("sends to every configured channel, and does nothing when none are", async () => {
    await notifier({ ntfyUrl: `${base}/t`, webhookUrl: `${base}/hook` }).alert(alert("back", "Ridge is back"));
    expect(got.map((g) => g.path).sort()).toEqual(["/hook", "/t"]);
    const none = notifier({});
    expect(none.enabled).toBe(false);
    await none.alert(alert("back", "x"));
    expect(got).toHaveLength(2);
  });
});

describe("what gets pushed", () => {
  it("only the chosen kinds", async () => {
    const n = notifier({ webhookUrl: `${base}/hook`, kinds: ["message", "battery"] });
    for (const k of ["quiet", "back", "battery", "message", "new"] as const) await n.alert(alert(k, k));
    expect(got.map((g) => JSON.parse(g.body).kind)).toEqual(["battery", "message"]);
  });

  it("titles the radio-wide alerts, and pushes radio and keyword alerts at high priority", async () => {
    const n = notifier({ ntfyUrl: `${base}/t` });
    await n.alert(alert("radio", "USB COM4 has been disconnected for 2 min"));
    await n.alert(alert("channel", "The mesh is busy"));
    await n.alert(alert("keyword", "storm"));
    expect(got.map((g) => [g.headers.title, g.headers.tags, g.headers.priority])).toEqual([
      ["Radio", "warning", "high"], ["Busy mesh", "chart_with_upwards_trend", undefined], ["Keyword", "mag", "high"]]);
    expect(notifyConfigFromEnv({ NOTIFY_KINDS: "radio,keyword,channel" }).kinds).toEqual(["radio", "keyword", "channel"]);
  });

  it("pushes every kind when none are chosen, including kinds it has no title for", async () => {
    const n = notifier({ webhookUrl: `${base}/hook` });
    await n.alert(alert("some-future-kind" as any, "something new"));
    expect(JSON.parse(got[0].body)).toMatchObject({ title: "Alert", text: "something new", kind: "some-future-kind" });
  });

  it("caps a burst per minute, then sends one message saying how many were held back", async () => {
    let t = 0;
    const n = notifier({ webhookUrl: `${base}/hook`, maxPerMinute: 3 }, () => t);
    for (let i = 0; i < 10; i++) await n.alert(alert("new", `New node heard: ${i}`));
    expect(got).toHaveLength(3);
    t = 60_000;
    await n.flushHeld();
    expect(JSON.parse(got[3].body)).toMatchObject({ title: "More alerts", text: "7 more alerts were not pushed (limit 3 a minute). Open the page to see them." });
    await n.alert(alert("new", "after the burst"));   // a fresh minute (the summary counts as one)
    await n.alert(alert("new", "and another"));
    expect(got).toHaveLength(6);
    n.stop();
  });

  it("a cap of 0 means no limit", async () => {
    const n = notifier({ webhookUrl: `${base}/hook`, maxPerMinute: 0 });
    for (let i = 0; i < 30; i++) await n.alert(alert("new", String(i)));
    expect(got).toHaveLength(30);
  });
});

describe("failures", () => {
  it("logs a service error, never throws, and keeps sending to the others", async () => {
    status = 500;
    const errors: string[] = [];
    const n = notifier({ ntfyUrl: `${base}/t`, webhookUrl: "http://no-such-host.invalid/hook" }, () => 0, { error: (m: string) => errors.push(m) } as any);
    await expect(n.alert(alert("message", "hi"))).resolves.toBeUndefined();
    expect(got).toHaveLength(1);                                       // ntfy was still tried
    expect(errors.some((e) => e.startsWith("[notify] ntfy failed: HTTP 500"))).toBe(true);
    expect(errors.some((e) => e.startsWith("[notify] webhook failed"))).toBe(true);
  });

  it("says why a service could not be reached", async () => {
    const closed = createServer();                                   // a port with nothing listening on it
    await new Promise<void>((r) => closed.listen(0, "127.0.0.1", () => r()));
    const port = (closed.address() as any).port;
    await new Promise<void>((r) => closed.close(() => r()));
    const r = await notifier({ webhookUrl: `http://127.0.0.1:${port}/unreachable` }).test();
    expect(r[0].error).toBe("nothing is listening at that address (ECONNREFUSED)");
    expect(errText(Object.assign(new TypeError("fetch failed"), { cause: new Error("bad port") }))).toBe("fetch failed: bad port");
    expect(errText(Object.assign(new Error("fetch failed"), { cause: { code: "EWHATEVER" } }))).toBe("could not connect (EWHATEVER)");
    expect(errText(Object.assign(new Error("x"), { name: "TimeoutError" }))).toBe("no answer within 10s");
  });

  it("the test send reports each channel", async () => {
    status = 403;
    const r = await notifier({ ntfyUrl: `${base}/t` }).test();
    expect(r).toEqual([{ name: "ntfy", ok: false, error: "HTTP 403 nope" }]);
    status = 200;
    expect(await notifier({ ntfyUrl: `${base}/t` }).test()).toEqual([{ name: "ntfy", ok: true }]);
    expect(got.at(-1)!.body).toBe("Test alert: phone alerts are working.");
  });
});

describe("configuration from environment variables", () => {
  it("reads every setting", () => {
    expect(notifyConfigFromEnv({ NOTIFY_NTFY_URL: " https://ntfy.sh/abc ", NOTIFY_NTFY_TOKEN: "tk", NOTIFY_TELEGRAM_TOKEN: "1:A", NOTIFY_TELEGRAM_CHAT: "42",
      NOTIFY_WEBHOOK_URL: "http://ha.local:8123/api/webhook/x", NOTIFY_KINDS: "Message, battery", NOTIFY_MAX_PER_MINUTE: "5" })).toEqual({
      ntfyUrl: "https://ntfy.sh/abc", ntfyToken: "tk", telegramToken: "1:A", telegramChat: "42",
      webhookUrl: "http://ha.local:8123/api/webhook/x", kinds: ["message", "battery"], maxPerMinute: 5 });
    expect(notifyConfigFromEnv({})).toEqual({});
  });

  it("explains settings that can't work", () => {
    expect(() => notifyConfigFromEnv({ NOTIFY_KINDS: "message,typo" })).toThrow(/unknown kind typo/);
    expect(() => notifyConfigFromEnv({ NOTIFY_MAX_PER_MINUTE: "lots" })).toThrow(/whole number/);
    expect(() => notifyConfigFromEnv({ NOTIFY_TELEGRAM_TOKEN: "1:A" })).toThrow(/both/);
    expect(() => notifyConfigFromEnv({ NOTIFY_NTFY_URL: "ntfy.sh/abc" })).toThrow(/http:\/\/ or https:\/\//);
  });

  it("describes the setup without printing secrets", () => {
    const d = describeConfig({ ntfyUrl: "https://ntfy.sh/super-secret-topic", telegramToken: "123:SECRET", telegramChat: "1", webhookUrl: "https://hooks.example/x?key=SECRET" });
    expect(d).toBe("ntfy (ntfy.sh), Telegram, webhook (hooks.example)");
    expect(d).not.toMatch(/secret/i);
  });
});
