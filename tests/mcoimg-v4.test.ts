// MeshCore Open's drawings (MCOimg v4): the compiled decoder against MeshCore Open's own answers, and the painter.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import vm from "node:vm";

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const DECODER = "public/vendor/mcoimg/mcoimg-v4.js";
const F = JSON.parse(read("tests/fixtures/mcoimg/v4-fixtures.json"));
const fixtures: { name: string; text: string; expect: any; encoded?: { text: string; app: number[] } }[] = F.fixtures;
const doc = (name: string) => fixtures.find((f) => f.name === name)!.expect.document;

function load() {
  const ctx: any = { console };
  ctx.self = ctx;
  vm.createContext(ctx);
  for (const f of [DECODER, "public/vendor/mcoimg/mcoimg-v3-codec.global.js", "public/mcoimg-view.js", "public/mcoimg-v4-render.js"])
    vm.runInContext(read(f), ctx, { filename: f });
  return ctx;
}
const ctx = load();
const decode = (t: string) => JSON.parse(ctx.MCOImgV4.decodeText(t));

describe("the compiled MCOimg v4 codec", () => {
  it("is the file tools/mcoimg-v4/build.sh makes from MeshCore Open's sources", () => {
    expect(createHash("sha256").update(readFileSync(new URL(`../${DECODER}`, import.meta.url))).digest("hex"))
      .toBe("3c8bf257caff4f9d373922ae80b832e626f745e62b51c4dda37f60629034f41f");
    expect(read("public/vendor/mcoimg/NOTICE.md")).toContain("3c8bf257caff4f9d373922ae80b832e626f745e62b51c4dda37f60629034f41f");
    expect(read("tools/mcoimg-v4/build.sh")).toContain("57c07f5c3ea315882a41f05419d0b6f121810cff");
  });

  it("decodes every fixture exactly as MeshCore Open does in the Dart VM", () => {
    expect(fixtures.length).toBeGreaterThan(300);
    for (const f of fixtures) expect(decode(f.text), f.name).toEqual(f.expect);
  });

  it("covers every kind of figure, the transport tail, and refusals", () => {
    const kinds = new Set<string>();
    const walk = (figs: any[]) => figs.forEach((g) => { kinds.add(g.type); if (g.figures) walk(g.figures); });
    for (const f of fixtures) if (f.expect.ok) walk(f.expect.document.figures);
    expect([...kinds].sort()).toEqual(["dot", "ellipse", "group", "line", "path", "raster", "rect", "text", "wave"]);
    expect(decode(fixtures.find((f) => f.name === "tail-both")!.text)).toMatchObject({ targetName: "Ålice ✓", replyTimestamp: 0xffffffff, nonce: 255 });
    expect(doc("text-ru").figures[0].text).toBe("Привет, как дела?");
    expect(fixtures.filter((f) => !f.expect.ok).length).toBeGreaterThan(5);
  });

  it("encodes drawings exactly as MeshCore Open's encoder does (what the drawing panel sends)", () => {
    const enc = fixtures.filter((f) => f.encoded);
    expect(enc.length).toBeGreaterThan(300);
    for (const f of enc) {
      const r = JSON.parse(ctx.MCOImgV4.encodeWithNonce(JSON.stringify(f.expect.document), f.expect.nonce));
      expect(r, f.name).toEqual({ ok: true, ...f.encoded });
      expect(r.app[0]).toBe(0x14);
    }
    const one = JSON.stringify(doc("rects")), a = JSON.parse(ctx.MCOImgV4.encode(one)), b = JSON.parse(ctx.MCOImgV4.encode(one));
    expect(decode(a.text).document).toEqual(doc("rects"));                    // a fresh nonce each time, as MeshCore Open sends
    expect(a.app.length).toBe(b.app.length);
    expect(JSON.parse(ctx.MCOImgV4.encode("{bad")).ok).toBe(false);
    expect(JSON.parse(ctx.MCOImgV4.encode(JSON.stringify({ ...doc("rects"), figures: [{ type: "rect", first: [1, 1], second: [1, 1], third: [1, 1], style: { stroke: 1 } }] }))))
      .toEqual({ ok: false, error: "MCOimg v4 area figure has duplicate control points" });
  });

  it("refuses what isn't a drawing without throwing", () => {
    for (const t of ["", "hello", "im3:ABCD", "im4:", "im4:\u{1F600}", "im4:" + "A".repeat(5000)]) expect(decode(t).ok, t).toBe(false);
  });

  it("uses the same colours as MeshCore Open", () => {
    F.profiles.forEach((rgb: number[], p: number) => expect(Array.from(ctx.MCOImgView.FIXED[p]), `profile ${p}`).toEqual(rgb));
    expect(Array.from(ctx.MCOImgView.DYNAMIC)).toEqual(F.global512);
  });
});

/** A canvas context that records what is drawn. */
function recorder() {
  const log: any[] = [];
  const state: any = { lineWidth: 1, lineCap: "butt", lineJoin: "miter", fillStyle: "#000", strokeStyle: "#000", font: "10px sans-serif", imageSmoothingEnabled: true };
  class Path2D { ops: any[] = []; constructor() { return new Proxy(this, { get: (t: any, k) => k in t ? t[k] : (...a: any[]) => t.ops.push([k, ...a]) }); } }
  const c2d: any = new Proxy(state, {
    get(t, k: string) {
      if (k in t) return t[k];
      if (k === "measureText") return (s: string) => ({ width: Array.from(s).length * 5 });
      if (k === "createImageData") return (w: number, h: number) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) });
      if (k === "canvas") return { ownerDocument: { createElement: () => ({ getContext: () => c2d }) } };
      return (...a: any[]) => log.push([k, ...a.map((x) => x?.ops ? x.ops : x), { fill: t.fillStyle, stroke: t.strokeStyle, width: t.lineWidth, cap: t.lineCap }]);
    },
    set(t, k, v) { t[k] = v; return true; },
  });
  ctx.Path2D = Path2D;
  return { c2d, log, calls: (name: string) => log.filter((l) => l[0] === name) };
}

describe("drawing them (mcoimg-v4-render.js)", () => {
  const R = () => ctx.MCOImgV4Render;

  it("draws every fixture without failing", () => {
    for (const f of fixtures) if (f.expect.ok) { const r = recorder(); R().draw(r.c2d, f.expect.document, 128, 128); expect(r.log.length, f.name).toBeGreaterThan(0); }
  });

  it("scales, clips and paints the background first", () => {
    const r = recorder(), d = doc("rects");
    R().draw(r.c2d, d, 128, 96);
    expect(r.log[0][0]).toBe("save");
    expect(r.log[1].slice(0, 3)).toEqual(["scale", 2, 2]);
    expect(r.calls("rect")[0].slice(1, 5)).toEqual([0, 0, 64, 48]);
    const bg = r.calls("fillRect")[0];
    expect(bg.slice(1, 5)).toEqual([0, 0, 64, 48]);
    expect(bg[5].fill).toBe(R().colorOf(d, d.background));
  });

  it("draws rectangles from their three corners, filled then stroked with square caps", () => {
    const r = recorder(), d = doc("rects");
    R().draw(r.c2d, d, 64, 48);
    const [fill] = r.calls("fill"), [stroke] = r.calls("stroke");
    // first (2,2), third (2,12), second (20,12): the fourth corner is first + second - third, all at pixel centres
    expect(fill[1]).toEqual([["moveTo", 2.5, 2.5], ["lineTo", 2.5, 12.5], ["lineTo", 20.5, 12.5], ["lineTo", 20.5, 2.5], ["closePath"]]);
    expect(fill[2]).toBe("nonzero");
    expect(stroke[1].at(-1)).toEqual(["closePath"]);
    expect(stroke[2]).toMatchObject({ cap: "square", width: 1 });
  });

  it("draws ellipses about their axis, and a flat one as a line", () => {
    const r = recorder();
    R().draw(r.c2d, doc("ellipses"), 64, 48);
    const strokes = r.calls("stroke").map((s) => s[1]);
    expect(strokes[0][0]).toEqual(["ellipse", 23, 20.5, 17.5, 10, 0, 0, Math.PI * 2]);
    expect(strokes.at(-1)).toEqual([["moveTo", 1.5, 1.5], ["lineTo", 9.5, 1.5]]);
  });

  it("bends waves through a control point twice their depth out", () => {
    const r = recorder();
    R().draw(r.c2d, doc("waves"), 64, 48);
    expect(r.calls("stroke")[0][1]).toEqual([["moveTo", 2.5, 10.5], ["quadraticCurveTo", 31.5, 26.5, 60.5, 10.5]]);
  });

  it("leaves hidden figures and groups out", () => {
    const r = recorder();
    R().draw(r.c2d, doc("groups"), 64, 48);
    expect(r.calls("stroke").length).toBe(0); // the hidden line and the hidden group's line
    expect(r.calls("fill").length).toBe(2); // the rectangle and the dot inside the nested group
  });

  it("wraps text to its width and lines it up on MeshCore Open's line box", () => {
    expect(R().lineBoxFor(10)).toBe(13);
    const r = recorder();
    expect(R().layoutText(r.c2d, "Hello from the mesh", 39)).toEqual(["Hello ", "from ", "the ", "mesh"]);
    expect(R().layoutText(r.c2d, "abcdefghijkl", 20)).toEqual(["abcd", "efgh", "ijkl"]);
    expect(R().layoutText(r.c2d, "a\nb", 50)).toEqual(["a", "b"]);
    R().draw(r.c2d, doc("text-en"), 64, 48);
    const text = r.calls("fillText");
    // 62 wide from x 2: two lines, 13 apart, the baseline 10.1 down the line box
    expect(text[0].slice(1, 4)).toEqual(["Hello from", 2.5, expect.closeTo(12.64, 2)]);
    expect(text[1].slice(1, 4)).toEqual(["the mesh", 2.5, expect.closeTo(25.64, 2)]);
    const centred = text.find((t) => t[1] === "centred")!; // 64 wide from x 0.5, the word 35 wide
    expect(centred[2]).toBe(0.5 + (64 - 35) / 2);
    expect(r.calls("fillRect").find((f) => f[1] === 0.5)!.slice(1, 5)).toEqual([0.5, 20.5, 64, 10]);
  });

  it("draws raster layers pixel for pixel, leaving the see-through colour out", () => {
    const r = recorder(), d = doc("mixed-transparent");
    const images: any[] = [];
    r.c2d.putImageData = (img: any) => images.push(img);
    R().draw(r.c2d, d, 64, 48);
    const layer = d.figures[1], image = images[0];
    expect(r.calls("drawImage")[0].slice(2, 4)).toEqual([layer.x, layer.y]);
    expect([image.width, image.height]).toEqual([layer.width, layer.height]);
    let clear = 0;
    layer.pixels.forEach((px: number, i: number) => {
      const got = Array.from(image.data.slice(i * 4, i * 4 + 4));
      if (px === layer.transparent) { clear++; expect(got).toEqual([0, 0, 0, 0]); return; }
      const rgb = ctx.MCOImgView.FIXED[d.profile][px];
      expect(got).toEqual([rgb >> 16 & 255, rgb >> 8 & 255, rgb & 255, 255]);
    });
    expect(clear).toBeGreaterThan(0);
    expect(r.c2d.imageSmoothingEnabled).toBe(true); // put back afterwards
  });
});
