// GIF search (src/gifs.ts), the GIPHY key kept in app.json, and the /api/gifs route and "giphyKey" message.
import { afterEach, describe, expect, it } from "vitest";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import WebSocket from "ws";
import { Gifs, GIF_LIMITS, gifUrl } from "../src/gifs.js";
import { AppConfig } from "../src/app-config.js";
import { createWeb, type Web } from "../src/web.js";
import { MeshState } from "../src/state.js";
import { codedMessage } from "../src/msg-label.js";

const KEY = "abcdefghij0123456789ABCD";
const gif = (id: string, url = `https://media2.giphy.com/media/${id}/100.gif`) =>
  ({ id, title: `GIF ${id}`, images: { fixed_height_small: { url, width: "150", height: "100" } } });
/** A fake fetch answering with `body` (or `status`), recording the URLs asked for. */
function fakeFetch(answer: (u: URL) => { status?: number; body?: unknown } | Error) {
  const urls: URL[] = [];
  const f = (async (input: any) => {
    const u = new URL(String(input)); urls.push(u);
    const a = answer(u); if (a instanceof Error) throw a;
    const status = a.status ?? 200;
    return { ok: status < 300, status, json: async () => a.body } as Response;
  }) as unknown as typeof fetch;
  return { f, urls };
}

describe("GIF search", () => {
  it("asks GIPHY for trending GIFs, or a search, rated G, with the key", async () => {
    const { f, urls } = fakeFetch(() => ({ body: { data: [gif("abc123"), gif("x-y_z")], pagination: { total_count: 100 } } }));
    const g = new Gifs(() => KEY, f);
    expect(await g.search("")).toEqual({ results: [
      { id: "abc123", title: "GIF abc123", preview: "https://media2.giphy.com/media/abc123/100.gif", width: 150, height: 100 },
      { id: "x-y_z", title: "GIF x-y_z", preview: "https://media2.giphy.com/media/x-y_z/100.gif", width: 150, height: 100 }],
      next: GIF_LIMITS.perPage });
    expect(urls[0]!.pathname).toBe("/v1/gifs/trending");
    expect(Object.fromEntries(urls[0]!.searchParams)).toEqual({ api_key: KEY, limit: "24", offset: "0", rating: "g" });
    await g.search("  happy cat ", 24);
    expect(urls[1]!.pathname).toBe("/v1/gifs/search");
    expect(Object.fromEntries(urls[1]!.searchParams)).toMatchObject({ q: "happy cat", offset: "24", rating: "g" });
  });

  it("drops results it can't use, and says when there are no more", async () => {
    const { f } = fakeFetch(() => ({ body: { data: [gif("ok1"), gif("bad id!"), gif("evil", "https://evil.example/x.gif"), { id: "noimg" }, null],
      pagination: { total_count: 3 } } }));
    expect(await new Gifs(() => KEY, f).search("x")).toEqual({ results: [expect.objectContaining({ id: "ok1" })] });
  });

  it("keeps answers for 10 minutes, and drops them when the key changes", async () => {
    let t = 0;
    const { f, urls } = fakeFetch(() => ({ body: { data: [gif("a1")] } }));
    const g = new Gifs(() => KEY, f, () => t);
    await g.search("Cat"); await g.search("cat");
    expect(urls).toHaveLength(1);
    t += GIF_LIMITS.cacheMs + 1; await g.search("cat");
    expect(urls).toHaveLength(2);
    g.keyChanged(); await g.search("cat");
    expect(urls).toHaveLength(3);
  });

  it("explains what went wrong", async () => {
    const at = (a: Parameters<typeof fakeFetch>[0]) => new Gifs(() => KEY, fakeFetch(a).f).search("x");
    await expect(new Gifs(() => undefined).search("x")).rejects.toThrow("No GIPHY API key is set");
    await expect(at(() => ({ status: 401 }))).rejects.toThrow(/turned down the API key/);
    await expect(at(() => ({ status: 429 }))).rejects.toThrow(/search limit/);
    await expect(at(() => ({ status: 500 }))).rejects.toThrow("GIPHY answered 500");
    await expect(at(() => new Error("ENOTFOUND"))).rejects.toThrow(/is this PC online/);
  });

  it("shows MeshCore Open's g: GIFs, ids with dashes too", () => {
    expect(codedMessage("g:abc-DEF_1")).toEqual({ kind: "gif", label: "GIF" });
    expect(gifUrl("abc")).toBe("https://media.giphy.com/media/abc/giphy.gif");
  });
});

describe("the GIPHY key in app.json", () => {
  let dir: string;
  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  it("is kept with the recent radios, and can be removed", () => {
    dir = mkdtempSync(join(tmpdir(), "gifs-"));
    const path = join(dir, "app.json");
    const a = new AppConfig(path);
    a.remember({ mode: "serial", target: "COM3" });
    a.setGiphyKey(KEY);
    a.remember({ mode: "serial", target: "COM4" });
    const b = new AppConfig(path);
    expect(b.giphyKey()).toBe(KEY);
    expect(b.recent()).toHaveLength(2);
    b.setGiphyKey(undefined);
    expect(new AppConfig(path).giphyKey()).toBeUndefined();
    expect(JSON.parse(readFileSync(path, "utf8"))).not.toHaveProperty("giphyKey");
  });
});

describe("/api/gifs and setting the key", () => {
  let webs: Web[] = [];
  afterEach(async () => { await Promise.all(webs.map((w) => w.close())); webs = []; });

  async function start(o: { key?: string; thisPc?: boolean; settable?: boolean } = {}) {
    let key = o.key;
    const { f, urls } = fakeFetch((u) => ({ body: { data: [gif(u.searchParams.get("q") || "trend")] } }));
    const gifs = new Gifs(() => key, f);
    const state = new MeshState(() => {}, () => undefined);
    const w = createWeb({ port: 0, state: () => state, link: () => ({ state: "none", label: "", attempt: 0, since: 0 }), gifs,
      ...(o.settable === false ? {} : { setGifKey: (k: string | undefined) => { key = k; } }), ...(o.thisPc === false ? { thisPc: () => false } : {}) });
    await w.listen(); webs.push(w);
    const base = `http://127.0.0.1:${w.port()}`;
    const ws = new WebSocket(`ws://127.0.0.1:${w.port()}`), got: any[] = [];
    ws.on("message", (d) => got.push(JSON.parse(String(d))));
    await new Promise((r) => ws.once("open", r));
    const say = async (m: unknown) => { ws.send(JSON.stringify(m)); await new Promise((r) => setTimeout(r, 50)); };
    const get = async (p: string) => { const r = await fetch(base + p); return { status: r.status, body: await r.json() as any }; };
    return { get, say, got, urls, key: () => key, ws };
  }

  it("says when there is no key, then searches once one is set", async () => {
    const s = await start();
    expect((await s.get("/api/gifs?q=cat")).body).toEqual({ configured: false, results: [] });
    await s.say({ type: "giphyKey", key: ` ${KEY} ` });
    expect(s.key()).toBe(KEY);
    expect(s.got).toContainEqual({ type: "gifConfig", configured: true });
    const r = await s.get("/api/gifs?q=cat&offset=24");
    expect(r.body).toMatchObject({ configured: true, results: [{ id: "cat" }] });
    expect(s.urls[0]!.searchParams.get("offset")).toBe("24");
    expect((await s.get("/api/gifs?offset=x")).status).toBe(400);
    await s.say({ type: "giphyKey", key: null });
    expect(s.key()).toBeUndefined();
    expect(s.got).toContainEqual({ type: "gifConfig", configured: false });
    s.ws.close();
  });

  it("turns down a key that doesn't look right, or from another device, or when GIPHY_API_KEY sets it", async () => {
    const s = await start();
    await s.say({ type: "giphyKey", key: "not a key!" });
    expect(s.key()).toBeUndefined();
    expect(s.got.find((m) => m.type === "error")?.text).toMatch(/^GIPHY key not saved: That doesn't look like a GIPHY API key/);
    s.ws.close();

    const away = await start({ thisPc: false });
    await away.say({ type: "giphyKey", key: KEY });
    expect(away.key()).toBeUndefined();
    expect(away.got.find((m) => m.type === "error")?.text).toBe("GIPHY key not saved: The GIPHY key can only be set on the PC running Meshtastic Watch");
    away.ws.close();

    const env = await start({ key: KEY, settable: false });
    await env.say({ type: "giphyKey", key: null });
    expect(env.key()).toBe(KEY);
    expect(env.got.find((m) => m.type === "error")?.text).toMatch(/GIPHY_API_KEY/);
    env.ws.close();
  });

  it("passes GIPHY's errors on", async () => {
    const state = new MeshState(() => {}, () => undefined);
    const w = createWeb({ port: 0, state: () => state, link: () => ({ state: "none", label: "", attempt: 0, since: 0 }),
      gifs: new Gifs(() => KEY, fakeFetch(() => ({ status: 401 })).f) });
    await w.listen(); webs.push(w);
    const r = await fetch(`http://127.0.0.1:${w.port()}/api/gifs`);
    expect(r.status).toBe(502);
    expect(((await r.json()) as any).error).toMatch(/turned down the API key/);
  });
});
