// MeshCore Open's small pictures (MCOimg v3): the vendored decoder, Watch's colouring of it (public/mcoimg-view.js),
// and turning a picture sent as channel data into its im3:/im4: text (src/mcoimg.ts).
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import vm from "node:vm";
import { base91, mcoimgFromChannelData, MCOIMG_DATA_TYPE } from "../src/mcoimg.js";

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const CODEC = "public/vendor/mcoimg/mcoimg-v3-codec.global.js";
const fixtures: any[] = JSON.parse(read("tests/fixtures/mcoimg/v3-js-decoder-fixtures.json")).fixtures;

/** The codec and the viewer, loaded as the page loads them. */
function load() {
  const ctx: any = { Uint8Array, Uint8ClampedArray, ArrayBuffer, DataView, TextEncoder, TextDecoder, Math, Object, Array, Error, Map, Set, console };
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
