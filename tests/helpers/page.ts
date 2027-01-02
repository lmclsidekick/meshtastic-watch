// Boots public/index.html in jsdom (a simulated browser) so page code can be tested without a real browser:
// Leaflet and mesh-paths.js are inlined from local files, WebSocket is replaced by a fake the test drives,
// and canvas drawing is a no-op. Any uncaught page error is collected in `errors`.
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { JSDOM, ResourceLoader, VirtualConsole } from "jsdom";

const require = createRequire(import.meta.url);
const read = (p: string | URL) => readFileSync(p, "utf8");

export interface Page {
  window: any;
  $: (sel: string) => any;
  $$: (sel: string) => any[];
  /** Deliver a server message to the page. */
  send: (msg: unknown) => void;
  /** Messages the page sent to the server. */
  sent: () => any[];
  /** URLs the page fetched, in order. */
  fetched: string[];
  /** Desktop notifications the page showed. */
  notifications: { title: string; body?: string; tag?: string; click: () => void }[];
  /** Simulate the server connection dropping (the page reconnects after 2s). */
  dropSocket: () => void;
  /** Evaluate an expression inside the page (can see the page's top-level variables). */
  evalInPage: <T = any>(code: string) => T;
  click: (el: any) => void;
  errors: string[];
  wait: (ms?: number) => Promise<void>;
  close: () => void;
}

/** Scripts the page adds later (the MCOimg picture decoder) come from public/; nothing else is fetched. */
class LocalScripts extends ResourceLoader {
  fetch(url: string, opts: any) {
    const u = new URL(url), file = fileURLToPath(new URL(`../../public${u.pathname}`, import.meta.url));
    if (u.host !== "localhost:3000" || !/\.js$/.test(u.pathname) || !existsSync(file)) return null;
    return super.fetch(`file://${file}`, opts);
  }
}

/** Answer a page fetch: return { status, body } or undefined for 404. */
export type Api = (url: URL) => { status?: number; body: unknown; bytes?: Uint8Array } | undefined;

export async function bootPage(opts: {
  localStorage?: Record<string, string | undefined>; api?: Api; url?: string;
  /** Browser notification permission; "unsupported" removes the Notification API. Default "default". */
  notification?: "default" | "granted" | "denied" | "unsupported";
} = {}): Promise<Page> {
  const html = read(new URL("../../public/index.html", import.meta.url))
    .replace(/<link[^>]+leaflet\.css[^>]*>/, "")
    .replace(/<script src="https:\/\/unpkg[^"]+leaflet\.js"><\/script>/, () => `<script>${read(require.resolve("leaflet/dist/leaflet.js"))}</script>`)
    .replace(/<script src="mesh-paths\.js"><\/script>/, () => `<script>${read(new URL("../../public/mesh-paths.js", import.meta.url))}</script>`);

  const errors: string[] = [];
  const vc = new VirtualConsole();
  vc.on("jsdomError", (e: any) => { if (!/Not implemented/.test(e.message)) errors.push(e.detail?.stack || e.message); });
  vc.on("error", (...a: unknown[]) => errors.push("console.error: " + a.join(" ")));
  const sockets: any[] = [];
  const fetched: string[] = [];
  const notifications: Page["notifications"] = [];

  const dom = new JSDOM(html, {
    runScripts: "dangerously", pretendToBeVisual: true, resources: new LocalScripts(), url: opts.url ?? "http://localhost:3000/", virtualConsole: vc,
    beforeParse(w: any) {
      w.TextEncoder = TextEncoder; // every browser has it; jsdom doesn't
      // jsdom draws nothing: a canvas "picture" says only its size
      w.ImageData ??= class { constructor(public data: Uint8ClampedArray, public width: number, public height: number) {} };
      w.HTMLCanvasElement.prototype.toDataURL = function () { return `data:image/png;base64,${this.width}x${this.height}`; };
      // the legend starts folded; tests have it open unless they unset legendHidden; and distances in km (jsdom is a US browser)
      for (const [k, v] of Object.entries({ legendHidden: "0", units: "km", ...opts.localStorage })) if (v !== undefined) w.localStorage.setItem(k, v);
      w.SVGSVGElement.prototype.createSVGRect = () => ({}); // Leaflet's SVG support check
      w.Path2D ??= class { moveTo() {} lineTo() {} closePath() {} ellipse() {} quadraticCurveTo() {} arc() {} };
      w.HTMLCanvasElement.prototype.getContext = function () {
        return new Proxy({}, { get: (t: any, k) => (k in t ? t[k] : () => ({})), set: (t: any, k, v) => ((t[k] = v), true) });
      };
      w.WebSocket = class {
        readyState = 1; sent: any[] = []; onopen?: () => void; onclose?: () => void; onmessage?: (e: any) => void;
        constructor() { sockets.push(this); setTimeout(() => this.onopen?.(), 0); }
        send(d: string) { this.sent.push(JSON.parse(d)); }
        close() {}
      };
      w.fetch = async (input: string) => {
        const url = new URL(input, "http://localhost:3000/");
        fetched.push(url.pathname + url.search);
        const r = opts.api?.(url) ?? { status: 404, body: { error: "not found" } };
        const status = r.status ?? 200;
        return { ok: status < 300, status, json: async () => JSON.parse(JSON.stringify(r.body)), arrayBuffer: async () => r.bytes ?? new ArrayBuffer(0) };
      };
      if (opts.notification !== "unsupported") {
        let permission = opts.notification ?? "default";
        w.Notification = class {
          static get permission() { return permission; }
          static async requestPermission() { permission = "granted"; return permission; }
          onclick?: () => void;
          constructor(title: string, o: { body?: string; tag?: string } = {}) {
            notifications.push({ title, body: o.body, tag: o.tag, click: () => this.onclick?.() });
          }
        };
      }
      w.addEventListener("error", (e: any) => errors.push(e.error?.stack || e.message));
    },
  });
  const w = dom.window as any;
  const wait = (ms = 50) => new Promise<void>((r) => setTimeout(r, ms));
  await wait(20);
  return {
    window: w,
    $: (s) => w.document.querySelector(s),
    $$: (s) => [...w.document.querySelectorAll(s)],
    send: (m) => sockets.at(-1).onmessage({ data: JSON.stringify(m) }),
    sent: () => sockets.flatMap((s) => s.sent),
    fetched,
    notifications,
    dropSocket: () => { const s = sockets.at(-1); s.readyState = 3; s.onclose?.(); },
    evalInPage: (code) => w.eval(code),
    click: (el) => el.dispatchEvent(new w.MouseEvent("click", { bubbles: true })),
    errors, wait,
    close: () => w.close(),
  };
}
