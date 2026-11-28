// Boots public/index.html in jsdom (a simulated browser) so page code can be tested without a real browser:
// Leaflet and mesh-paths.js are inlined from local files, WebSocket is replaced by a fake the test drives,
// and canvas drawing is a no-op. Any uncaught page error is collected in `errors`.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { JSDOM, VirtualConsole } from "jsdom";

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
  /** Simulate the server connection dropping (the page reconnects after 2s). */
  dropSocket: () => void;
  /** Evaluate an expression inside the page (can see the page's top-level variables). */
  evalInPage: <T = any>(code: string) => T;
  click: (el: any) => void;
  errors: string[];
  wait: (ms?: number) => Promise<void>;
  close: () => void;
}

export async function bootPage(opts: { localStorage?: Record<string, string> } = {}): Promise<Page> {
  const html = read(new URL("../../public/index.html", import.meta.url))
    .replace(/<link[^>]+leaflet\.css[^>]*>/, "")
    .replace(/<script src="https:\/\/unpkg[^"]+leaflet\.js"><\/script>/, () => `<script>${read(require.resolve("leaflet/dist/leaflet.js"))}</script>`)
    .replace(/<script src="mesh-paths\.js"><\/script>/, () => `<script>${read(new URL("../../public/mesh-paths.js", import.meta.url))}</script>`);

  const errors: string[] = [];
  const vc = new VirtualConsole();
  vc.on("jsdomError", (e: any) => { if (!/Not implemented/.test(e.message)) errors.push(e.detail?.stack || e.message); });
  vc.on("error", (...a: unknown[]) => errors.push("console.error: " + a.join(" ")));
  const sockets: any[] = [];

  const dom = new JSDOM(html, {
    runScripts: "dangerously", pretendToBeVisual: true, url: "http://localhost:3000/", virtualConsole: vc,
    beforeParse(w: any) {
      for (const [k, v] of Object.entries(opts.localStorage ?? {})) w.localStorage.setItem(k, v);
      w.SVGSVGElement.prototype.createSVGRect = () => ({}); // Leaflet's SVG support check
      w.HTMLCanvasElement.prototype.getContext = function () {
        return new Proxy({}, { get: (t: any, k) => (k in t ? t[k] : () => ({})), set: (t: any, k, v) => ((t[k] = v), true) });
      };
      w.WebSocket = class {
        readyState = 1; sent: any[] = []; onopen?: () => void; onclose?: () => void; onmessage?: (e: any) => void;
        constructor() { sockets.push(this); setTimeout(() => this.onopen?.(), 0); }
        send(d: string) { this.sent.push(JSON.parse(d)); }
        close() {}
      };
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
    dropSocket: () => { const s = sockets.at(-1); s.readyState = 3; s.onclose?.(); },
    evalInPage: (code) => w.eval(code),
    click: (el) => el.dispatchEvent(new w.MouseEvent("click", { bubbles: true })),
    errors, wait,
    close: () => w.close(),
  };
}
