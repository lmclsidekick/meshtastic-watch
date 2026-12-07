// Who may use the page: localhost only by default, WebSockets only from the page itself, and an optional access token.
import { afterEach, describe, expect, it } from "vitest";
import { request } from "node:http";
import WebSocket from "ws";
import { createWeb, type Web } from "../src/web.js";
import { MeshState } from "../src/state.js";
import { createAccess, fromThisPc, hostName, isLoopback, sessionValue, COOKIE, LOGIN_LIMIT } from "../src/access.js";

const TOKEN = "correct horse battery";
let web: Web | undefined;
afterEach(async () => { await web?.close(); web = undefined; });

async function start(o: { bind?: string; accessToken?: string; thisPcOnly?: boolean; now?: () => number } = {}) {
  const state = new MeshState(() => {}, () => undefined);
  web = createWeb({ port: 0, state: () => state, link: () => ({ state: "none", label: "", attempt: 0, since: 0 }), ...o });
  await web.listen();
  return web.port();
}

/** A raw HTTP request (fetch won't let us forge Host). */
function http(port: number, path: string, o: { method?: string; headers?: Record<string, string>; body?: string } = {}) {
  return new Promise<{ status: number; headers: Record<string, any>; body: string }>((resolve, reject) => {
    const r = request({ host: "127.0.0.1", port, path, method: o.method ?? "GET", headers: { host: `localhost:${port}`, ...o.headers } }, (res) => {
      let body = ""; res.setEncoding("utf8");
      res.on("data", (d) => (body += d)); res.on("end", () => resolve({ status: res.statusCode!, headers: res.headers, body }));
    });
    r.on("error", reject); if (o.body) r.write(o.body); r.end();
  });
}
const login = (port: number, token: string) => http(port, "/login", { method: "POST", body: `token=${encodeURIComponent(token)}`,
  headers: { "content-type": "application/x-www-form-urlencoded" } });

/** Resolves with "open" or the HTTP status the server refused the upgrade with. */
function wsTry(port: number, o: { origin?: string; host?: string; headers?: Record<string, string> } = {}) {
  return new Promise<string | number>((resolve) => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}`, { origin: o.origin, headers: { host: o.host ?? `localhost:${port}`, ...o.headers } });
    ws.on("open", () => { ws.close(); resolve("open"); });
    ws.on("unexpected-response", (_req, res) => { resolve(res.statusCode!); ws.terminate(); });
    ws.on("error", () => resolve("error"));
  });
}

describe("helpers", () => {
  it("knows loopback addresses and host names", () => {
    for (const a of ["127.0.0.1", "localhost", "LOCALHOST", "::1", "[::1]", "127.0.0.2"]) expect(isLoopback(a)).toBe(true);
    for (const a of ["0.0.0.0", "192.168.1.5", "example.com", "::"]) expect(isLoopback(a)).toBe(false);
    for (const a of ["127.0.0.1", "::1", "::ffff:127.0.0.1", "::FFFF:127.0.0.1"]) expect(fromThisPc(a)).toBe(true);   // socket addresses
    for (const a of [undefined, "", "192.168.1.5", "::ffff:192.168.1.5", "fe80::1"]) expect(fromThisPc(a)).toBe(false);
    expect(hostName("Localhost:3000")).toBe("localhost");
    expect(hostName("[::1]:3000")).toBe("[::1]");
    expect(hostName(undefined)).toBe("");
  });
  it("derives a session cookie that does not contain the token and changes with it", () => {
    expect(sessionValue(TOKEN)).not.toContain(TOKEN);
    expect(sessionValue(TOKEN)).toBe(sessionValue(TOKEN));
    expect(sessionValue(TOKEN)).not.toBe(sessionValue(TOKEN + "x"));
  });
});

describe("default: this computer only, no token", () => {
  it("listens on 127.0.0.1", async () => {
    const port = await start();
    // reachable on 127.0.0.1 (the request helper connects there)...
    expect((await http(port, "/api/status")).status).toBe(200);
  });

  it("refuses requests that name another host (DNS rebinding)", async () => {
    const port = await start();
    for (const host of [`127.0.0.1:${port}`, `localhost:${port}`, `[::1]:${port}`]) {
      expect((await http(port, "/api/status", { headers: { host } })).status).toBe(200);
    }
    const evil = await http(port, "/api/status", { headers: { host: `attacker.example:${port}` } });
    expect(evil.status).toBe(403);
    expect(evil.body).toMatch(/only answers requests for localhost/);
    expect((await http(port, "/", { headers: { host: "attacker.example" } })).status).toBe(403);
    expect(await wsTry(port, { host: "attacker.example" })).toBe(403);
  });

  it("accepts a WebSocket from the page or from a non-browser client, not from another site", async () => {
    const port = await start();
    expect(await wsTry(port, { origin: `http://localhost:${port}` })).toBe("open");
    expect(await wsTry(port, { origin: `http://127.0.0.1:${port}`, host: `127.0.0.1:${port}` })).toBe("open");
    expect(await wsTry(port)).toBe("open");                                     // no Origin: a script, not a browser
    expect(await wsTry(port, { origin: "https://some-website.example" })).toBe(403);
    expect(await wsTry(port, { origin: `http://localhost:${port + 1}` })).toBe(403); // another local page
    expect(await wsTry(port, { origin: "null" })).toBe(403);                       // sandboxed frame or file://
  });

  it("serves the page without a login page", async () => {
    const port = await start();
    expect((await http(port, "/login")).status).toBe(404);
    expect((await http(port, "/api/status")).headers["x-powered-by"]).toBeUndefined();
  });
});

describe("with an access token", () => {
  it("sends the page to the sign-in page and refuses the API and WebSocket until signed in", async () => {
    const port = await start({ accessToken: TOKEN });
    const page = await http(port, "/");
    expect(page.status).toBe(303);
    expect(page.headers.location).toBe("/login");
    expect((await http(port, "/index.html")).status).toBe(303);
    const api = await http(port, "/api/status");
    expect(api.status).toBe(401);
    expect(JSON.parse(api.body)).toEqual({ error: "Sign in first" });
    expect(await wsTry(port, { origin: `http://localhost:${port}` })).toBe(401);
    const form = await http(port, "/login");
    expect(form.status).toBe(200);
    expect(form.body).toContain('name="token"');
  });

  it("signs in with the token: a cookie that opens the page, API and WebSocket", async () => {
    const port = await start({ accessToken: TOKEN });
    const res = await login(port, TOKEN);
    expect(res.status).toBe(303);
    expect(res.headers.location).toBe("/");
    const set = String(res.headers["set-cookie"]);
    expect(set).toContain(`${COOKIE}=${sessionValue(TOKEN)}`);
    expect(set).toMatch(/HttpOnly/); expect(set).toMatch(/SameSite=Strict/);
    expect(set).not.toContain(TOKEN);                                           // the token itself never goes in the cookie
    const cookie = `${COOKIE}=${sessionValue(TOKEN)}`;
    expect((await http(port, "/api/status", { headers: { cookie } })).status).toBe(200);
    expect((await http(port, "/", { headers: { cookie } })).status).toBe(200);
    expect(await wsTry(port, { origin: `http://localhost:${port}`, headers: { cookie } })).toBe("open");
    // ...but still not from another website, even with the cookie
    expect(await wsTry(port, { origin: "https://some-website.example", headers: { cookie } })).toBe(403);
  });

  it("accepts the token as a Bearer header for scripts, and nothing else", async () => {
    const port = await start({ accessToken: TOKEN });
    expect((await http(port, "/api/status", { headers: { authorization: `Bearer ${TOKEN}` } })).status).toBe(200);
    expect((await http(port, "/api/status", { headers: { authorization: "Bearer wrong" } })).status).toBe(401);
    expect((await http(port, "/api/status", { headers: { cookie: `${COOKIE}=${sessionValue("other token")}` } })).status).toBe(401);
    expect((await http(port, "/api/status", { headers: { cookie: `${COOKIE}=${TOKEN}` } })).status).toBe(401);
    expect(await wsTry(port, { headers: { authorization: `Bearer ${TOKEN}` } })).toBe("open");
  });

  it("rejects a wrong token, and slows down guessing", async () => {
    const port = await start({ accessToken: TOKEN });
    const wrong = await login(port, "nope");
    expect(wrong.status).toBe(401);
    expect(wrong.body).toContain("That access token is not right.");
    expect(wrong.headers["set-cookie"]).toBeUndefined();
    for (let i = 1; i < LOGIN_LIMIT.attempts; i++) await login(port, "nope");
    const blocked = await login(port, TOKEN);                                  // even the right token, for a while
    expect(blocked.status).toBe(429);
    expect(blocked.body).toContain("Too many wrong tries");
  });

  it("lets the right token in again once the waiting time has passed", async () => {
    let t = 1_000_000;
    const port = await start({ accessToken: TOKEN, now: () => t });
    for (let i = 0; i < LOGIN_LIMIT.attempts; i++) await login(port, "nope");
    expect((await login(port, TOKEN)).status).toBe(429);
    t += LOGIN_LIMIT.windowMs - 1;
    expect((await login(port, TOKEN)).status).toBe(429);                       // not yet
    t += 2;
    expect((await login(port, TOKEN)).status).toBe(303);                       // window over: signed in
    expect((await login(port, "nope")).status).toBe(401);                      // and the count started again
  });

  it("checks a request's sign-in without a server", () => {
    const a = createAccess({ bind: "127.0.0.1", token: TOKEN });
    expect(a.signedIn({ headers: { cookie: `other=1; ${COOKIE}=${sessionValue(TOKEN)}` } } as any)).toBe(true);
    expect(a.signedIn({ headers: {} } as any)).toBe(false);
    expect(createAccess({ bind: "127.0.0.1" }).signedIn({ headers: {} } as any)).toBe(true); // no token: everyone
  });

  it("signs out", async () => {
    const port = await start({ accessToken: TOKEN });
    const out = await http(port, "/logout");
    expect(out.status).toBe(303);
    expect(String(out.headers["set-cookie"])).toMatch(new RegExp(`${COOKIE}=;.*Max-Age=0`));
  });

  it("works for other devices when the server is opened to the network", async () => {
    const port = await start({ bind: "0.0.0.0", accessToken: TOKEN });
    const lan = { host: `192.168.1.20:${port}` };
    expect((await http(port, "/api/status", { headers: lan })).status).toBe(401);           // any host name, but a token is needed
    const cookie = `${COOKIE}=${sessionValue(TOKEN)}`;
    expect((await http(port, "/api/status", { headers: { ...lan, cookie } })).status).toBe(200);
    expect(await wsTry(port, { host: lan.host, origin: `http://${lan.host}`, headers: { cookie } })).toBe("open");
  });
});

describe("in a container (THIS_PC_ONLY): listening on every address, answering as this computer only", () => {
  it("answers only requests that name localhost, even with a token", async () => {
    for (const accessToken of [undefined, TOKEN]) {
      const port = await start({ bind: "0.0.0.0", thisPcOnly: true, accessToken });
      const ok = await http(port, "/api/status", { headers: { host: `localhost:${port}`, authorization: `Bearer ${TOKEN}` } });
      expect(ok.status).toBe(200);
      for (const host of [`192.168.1.20:${port}`, `attacker.example:${port}`]) {
        const r = await http(port, "/api/status", { headers: { host, authorization: `Bearer ${TOKEN}` } });
        expect(r.status).toBe(403);
        expect(r.body).toMatch(/THIS_PC_ONLY=0/);
      }
      expect(await wsTry(port, { host: "attacker.example", origin: "http://attacker.example" })).toBe(403);
      await web!.close(); web = undefined;
    }
    expect(createAccess({ bind: "0.0.0.0", thisPcOnly: true }).localOnly).toBe(true);
  });

  it("lets every page change the radio's settings (no connection inside a container comes from 127.0.0.1)", async () => {
    const port = await start({ bind: "0.0.0.0", thisPcOnly: true });
    const got = await new Promise<any>((resolve) => {
      const ws = new WebSocket(`ws://127.0.0.1:${port}`, { headers: { host: `localhost:${port}` } });
      ws.once("message", (d) => { resolve(JSON.parse(String(d))); ws.close(); });
    });
    expect(got).toMatchObject({ type: "snapshot", canEditSettings: true });
  });
});

describe("opened to the network without a token", () => {
  it("answers any host name (the server warns about this at startup)", async () => {
    const port = await start({ bind: "0.0.0.0" });
    expect((await http(port, "/api/status", { headers: { host: `192.168.1.20:${port}` } })).status).toBe(200);
  });
});
