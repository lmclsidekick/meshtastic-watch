// MeshCore Open's small pictures (MCOimg v3): the vendored decoder, Watch's colouring of it (public/mcoimg-view.js),
// and turning a picture sent as channel data into its im3:/im4: text (src/mcoimg.ts).
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import vm from "node:vm";
import { base91, mcoimgChannelData, mcoimgFromChannelData, mcoimgText, MCOIMG_DATA_TYPE } from "../src/mcoimg.js";

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const CODEC = "public/vendor/mcoimg/mcoimg-v3-codec.global.js";
const fixtures: any[] = JSON.parse(read("tests/fixtures/mcoimg/v3-js-decoder-fixtures.json")).fixtures;

/** The codec and the viewer, loaded as the page loads them. */
function load() {
  const ctx: any = { setTimeout, Promise, Float64Array, Uint8Array, Uint8ClampedArray, ArrayBuffer, DataView, TextEncoder, TextDecoder, Math, Object, Array, Error, Map, Set, console };
  ctx.globalThis = ctx; ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(read(CODEC), ctx);
  vm.runInContext(read("public/mcoimg-view.js"), ctx);
  return ctx as { MCOImgV3: any; MCOImgView: any };
}
const { MCOImgV3, MCOImgView } = load();

describe("the vendored MCOimg v3 codec", () => {
  it("is upstream's file, unchanged", () => {
    expect(createHash("sha256").update(readFileSync(new URL(`../${CODEC}`, import.meta.url))).digest("hex"))
      .toBe("7b80f006817b8fafd388a1afecfcbbe7d75cd22e7f6e18b85ddfc788cca47d3a");
  });

  it("decodes every upstream fixture to its expected pixels", () => {
    expect(fixtures).toHaveLength(39);
    const codec = new MCOImgV3.MCOImageV3Codec();
    for (const f of fixtures) {
      const img = codec.decodeText(f.text);
      expect([img.width, img.height, MCOImgV3.PaletteProfileName[img.paletteProfile]], f.name).toEqual([f.width, f.height, f.paletteProfile]);
      expect(Array.from(img.pixels), f.name).toEqual(f.pixels);
      expect(img.transparentColor, f.name).toBe(f.transparentColor);
    }
  });
});

describe("pictures in colour (mcoimg-view.js)", () => {
  it("has the codec's own colour tables", () => {
    const src = read(CODEC);
    const fixed = /const PALETTE_RGB = Object\.freeze\(\{([\s\S]*?)\n  \}\);/.exec(src)![1]!;
    const tables = [...fixed.matchAll(/(\d+): Object\.freeze\(\[([^\]]*)\]\)/g)].map((m) => m[2]!.split(",").map(Number));
    expect(MCOImgView.FIXED.map((t: number[]) => Array.from(t))).toEqual(tables);
    const dyn = /const DYNAMIC_GLOBAL512_RGB = Object\.freeze\(\[([^\]]*)\]\)/.exec(src)![1]!.split(",").map(Number);
    expect(Array.from(MCOImgView.DYNAMIC)).toEqual(dyn);
    expect(dyn).toHaveLength(512);
  });

  it("colours every fixture, its transparent colour see-through", () => {
    for (const f of fixtures) {
      const d = MCOImgView.decodeText(f.text), profile = MCOImgV3.PaletteProfile[f.paletteProfile];
      expect([d.width, d.height, d.rgba.length], f.name).toEqual([f.width, f.height, f.width * f.height * 4]);
      f.pixels.forEach((p: number, i: number) => {
        const c = MCOImgView.rgbOf(profile, p);
        expect(Array.from(d.rgba.slice(i * 4, i * 4 + 4)), `${f.name} pixel ${i}`)
          .toEqual([c >> 16, (c >> 8) & 255, c & 255, p === f.transparentColor ? 0 : 255]);
      });
    }
    expect(fixtures.some((f) => f.transparentColor != null)).toBe(true);
    expect(MCOImgView.rgbOf(0, 0)).toBe(0xffffff);                      // mono: white, black
    expect(MCOImgView.rgbOf(0, 1)).toBe(0);
  });

  it("refuses what isn't a v3 picture", () => {
    for (const t of ["hello", "im4:abcd", "im3:", "im3:!!!!", "im3:" + "A".repeat(3000), "im3:" + fixtures[0].text.slice(4, 10)])
      expect(() => MCOImgView.decodeText(t), t.slice(0, 20)).toThrow();
  });
});

describe("pictures sent as channel data", () => {
  const envelope = (name: string, app: Uint8Array) => Uint8Array.from([name.length, ...Buffer.from(name), ...app]);

  it("become the im3: text the app itself sends, for every fixture", () => {
    expect(MCOIMG_DATA_TYPE).toBe(0x0120);
    for (const f of fixtures) {
      const app = Buffer.from(f.appPayloadBase64, "base64");
      expect(mcoimgFromChannelData(envelope("Ridge Hiker", app)), f.name).toEqual({ sender: "Ridge Hiker", text: f.text });
      expect(base91(app), f.name).toBe(f.text.slice(4));
      expect(MCOImgV3.base91Encode(app), f.name).toBe(f.text.slice(4));   // the same base91 as the codec
    }
  });

  it("make v4 pictures im4: text without the subtype byte", () => {
    const body = Uint8Array.from([9, 1, 2, 3, 4, 5, 6]);
    expect(mcoimgFromChannelData(envelope("A", Uint8Array.from([0x14, ...body])))).toEqual({ sender: "A", text: "im4:" + base91(body) });
    expect(Array.from(MCOImgV3.base91Decode(base91(body)))).toEqual(Array.from(body));
  });

  it("reads a long name's two-byte length, and ignores anything else", () => {
    const name = "N".repeat(130), app = Buffer.from(fixtures[0].appPayloadBase64, "base64");
    expect(mcoimgFromChannelData(Uint8Array.from([0x82, 0x01, ...Buffer.from(name), ...app]))?.sender).toBe(name);
    for (const d of [new Uint8Array(0), Uint8Array.from([5, 65]), envelope("A", Uint8Array.from([0x21, 1, 2, 3, 4])),
      envelope("A", Uint8Array.from([0x13, 1, 2])), Uint8Array.from([0xff, 0xff, 0xff, 0xff, 0xff, 1])])
      expect(mcoimgFromChannelData(d)).toBeNull();
  });
});

describe("making a picture to send", () => {
  /** A 120 × 90 test picture: sky, a sun, ground with some texture, a see-through corner. */
  function photo() {
    const width = 120, height = 90, rgba = new Uint8ClampedArray(width * height * 4);
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4, sun = (x - 90) ** 2 + (y - 20) ** 2 < 120, sky = y < 50, tex = ((x * 7 + y * 13) % 17) * 3;
      rgba.set(sun ? [255, 220, 60, 255] : sky ? [110, 170, 235, 255] : [60 + tex, 120 + tex, 50, 255], i);
      if (x < 30 && y < 30) rgba[i + 3] = 0;
    }
    return { width, height, rgba };
  }

  it("shrinks it, keeps its shape, uses at most the colours asked for, and puts see-through on white", () => {
    const img = MCOImgView.makeImage(photo(), { longest: 32, colors: 4 });
    expect([img.width, img.height, img.paletteProfile, img.transparentColor]).toEqual([32, 24, 15, null]);
    expect(new Set(img.pixels).size).toBeLessThanOrEqual(4);
    expect(img.pixels.every((p: number) => Number.isInteger(p) && p >= 0 && p < 512)).toBe(true);
    const corner = MCOImgView.rgbOf(15, MCOImgView.makeImage(photo(), { longest: 32, colors: 8 }).pixels[0]);
    expect([corner >> 16, (corner >> 8) & 255, corner & 255].every((v) => v > 200)).toBe(true); // white, not black
    expect(MCOImgView.sizeFor(10, 300, 64)).toEqual({ width: 2, height: 64 });
    expect(MCOImgView.sizeFor(1000, 1, 64)).toEqual({ width: 64, height: 1 });
  });

  it("encodes it so the decoder gets the same pixels back, with its im3: text and channel data payload", () => {
    for (const dither of [false, true]) {
      const img = MCOImgView.makeImage(photo(), { longest: 24, colors: 8, dither });
      const enc = MCOImgView.encode(img);
      expect(enc.text.startsWith("im3:")).toBe(true);
      expect(enc.textBytes).toBe(enc.text.length);
      expect(enc.app[0]).toBe(0x13);
      expect(mcoimgText(enc.app)).toBe(enc.text);                              // the server's text form of it is the same
      const back = new MCOImgV3.MCOImageV3Codec().decodeText(enc.text);
      expect(Array.from(back.pixels)).toEqual(img.pixels);
    }
  });

  it("finds the best version that fits a budget, and none when nothing does", async () => {
    const src = photo(), seen: number[] = [];
    const text = await MCOImgView.autoFit(src, MCOImgView.fitsBudget({ text: 140 }), { progress: (n: number) => seen.push(n) });
    expect(text.enc.textBytes).toBeLessThanOrEqual(140);
    expect(seen.length).toBeGreaterThan(2);
    const data = await MCOImgView.autoFit(src, MCOImgView.fitsBudget({ app: 150 }));
    expect(data.enc.appBytes).toBeLessThanOrEqual(150);
    expect(MCOImgView.fitsBudget({ text: 10 })({ textBytes: 11, appBytes: 1 })).toBe(false);
    expect(MCOImgView.fitsBudget({ app: 10 })({ textBytes: 99, appBytes: 10 })).toBe(true);
    expect(await MCOImgView.autoFit(src, () => false)).toBeNull();
  }, 60_000);
});

describe("pictures out as channel data", () => {
  it("are the sender's name then the app payload, as MeshCore Open reads them back", () => {
    const app = Buffer.from(fixtures[0].appPayloadBase64, "base64");
    const data = mcoimgChannelData("Demo Base", app);
    expect(Array.from(data)).toEqual([9, ...Buffer.from("Demo Base"), ...app]);
    expect(mcoimgFromChannelData(data)).toEqual({ sender: "Demo Base", text: fixtures[0].text });
    const long = mcoimgChannelData("é".repeat(70), app);                     // 140 bytes: a two-byte length
    expect([long[0], long[1]]).toEqual([0x8c, 0x01]);
    expect(mcoimgFromChannelData(long)?.sender).toBe("é".repeat(70));
    expect(mcoimgText(Uint8Array.of(0x14, 1, 2, 3, 4))).toBe("im4:" + base91(Uint8Array.of(1, 2, 3, 4)));
    expect(mcoimgText(Uint8Array.of(0x13, 1))).toBeNull();
  });
});

describe("the picture worker (mcoimg-worker.js)", () => {
  it("loads the codec and the viewer, then makes one picture or finds the best fit", async () => {
    const posted: any[] = [];
    const ctx: any = { setTimeout, Promise, Float64Array, Uint8Array, Uint8ClampedArray, ArrayBuffer, DataView, TextEncoder, TextDecoder, Math, Object, Array, Error, Map, Set, console,
      postMessage: (m: unknown) => posted.push(m) };
    ctx.globalThis = ctx; ctx.self = ctx;
    ctx.importScripts = (...files: string[]) => { for (const f of files) vm.runInContext(read(`public/${f}`), ctx); };
    vm.createContext(ctx);
    vm.runInContext(read("public/mcoimg-worker.js"), ctx);
    const W = 16, H = 12, rgba = new Uint8ClampedArray(W * H * 4).fill(255);
    await ctx.onmessage({ data: { id: 1, src: { width: W, height: H, rgba }, opts: { longest: 8, colors: 2 } } });
    expect(posted[0]).toMatchObject({ id: 1, result: { opts: { longest: 8, colors: 2 }, img: { width: 8, height: 6 } } });
    await ctx.onmessage({ data: { id: 2, src: { width: W, height: H, rgba }, budget: { text: 140 } } });
    expect(posted.filter((m) => m.id === 2 && m.progress).length).toBeGreaterThan(0);
    expect(posted.find((m) => m.id === 2 && "result" in m).result.enc.textBytes).toBeLessThanOrEqual(140);
    await ctx.onmessage({ data: { id: 3, src: { width: 0, height: 0, rgba: new Uint8ClampedArray(0) }, opts: { longest: 8, colors: 2 } } });
    expect(posted.find((m) => m.id === 3)).toHaveProperty("error");
  });
});
