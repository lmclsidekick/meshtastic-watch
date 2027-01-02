import { beforeAll, describe, expect, it } from "vitest";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import vm from "node:vm";

// The voice codec the page uses (public/codec2-voice.js), with the vendored Codec2 build (public/vendor/codec2)
const PUB = join(__dirname, "..", "public");
const WASM = readFileSync(join(PUB, "vendor", "codec2", "codec2.wasm"));
let C: any;
beforeAll(async () => {
  const ctx: any = { WebAssembly };
  vm.createContext(ctx);
  vm.runInContext(readFileSync(join(PUB, "codec2-voice.js"), "utf8"), ctx);
  C = ctx.Codec2Voice;
  await C.load(WASM);
});
/** A second of a voiced, gliding sound at 8 kHz, like a held vowel. */
function voice(seconds = 1, amp = 4000) {
  const n = 8000 * seconds, out = new Int16Array(n);
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / 8000, f = 110 + 60 * Math.sin(2 * Math.PI * 0.7 * t);
    ph += 2 * Math.PI * f / 8000;
    let v = 0;
    for (let h = 1; h <= 12; h++) v += Math.sin(h * ph) / h;
    out[i] = Math.round(amp * v);
  }
  return out;
}
const rms = (x: ArrayLike<number>) => Math.sqrt(Array.from(x).reduce((a, v) => a + v * v, 0) / Math.max(1, x.length));

describe("Codec2 (vendored WebAssembly build)", () => {
  it("is the build the notice describes", () => {
    expect(createHash("sha256").update(WASM).digest("hex")).toBe("d362ee0e6dec9f37fdec645bb70c5f6f160249703dd5decab9feea7e70312ca3");
    expect(readFileSync(join(PUB, "vendor", "codec2", "NOTICE.md"), "utf8")).toContain("d362ee0e6dec9f37fdec645bb70c5f6f160249703dd5decab9feea7e70312ca3");
    expect(readFileSync(join(PUB, "vendor", "codec2", "COPYING"), "utf8")).toMatch(/GNU LESSER GENERAL PUBLIC LICENSE\s+Version 2\.1/);
  });

  it("knows the VE3 modes' frame sizes, and how many frames each piece carries", () => {
    expect(C.mode(1)).toMatchObject({ label: "1200", bytes: 6, samples: 320, framesPerPiece: 26, bytesPerPiece: 156, samplesPerPiece: 8320 });
    expect(C.mode(5)).toMatchObject({ label: "1600", bytes: 8, framesPerPiece: 19, bytesPerPiece: 152 });
    expect(C.mode(6)).toMatchObject({ label: "3200", bytes: 8, samples: 160 });
    expect(C.mode(0)).toMatchObject({ label: "700C", bytes: 4, framesPerPiece: 39 });
    expect(() => C.mode(32)).toThrow("Not a Codec2 mode");                      // Mimi: not Codec2
  });

  it("encodes and decodes in every mode, a frame at a time", () => {
    for (const id of [0, 1, 2, 3, 4, 5, 6]) {
      const m = C.mode(id), pcm = voice(1), bits = C.encode(pcm, id);
      expect(bits.length).toBe(Math.ceil(8000 / m.samples) * m.bytes);
      const back = C.decode(bits, id);
      expect(back.length).toBe(bits.length / m.bytes * m.samples);
      expect(rms(back)).toBeGreaterThan(300);                                   // sound, not silence
    }
    expect(C.decode(new Uint8Array(5), 1).length).toBe(0);                     // a part-frame is left out
  });

  it("plays a missing piece as a piece's length of silence", () => {
    const bits = C.encode(voice(3), 1), pieces = C.splitPieces(bits, 1);
    expect(pieces.map((p: Uint8Array) => p.length)).toEqual([156, 156, 138]);
    const pcm = C.decodePieces([pieces[0], null, pieces[2]], 1);
    expect(pcm.length).toBe(8320 + 8320 + 138 / 6 * 320);
    expect(rms(pcm.subarray(8320, 16640))).toBe(0);
    expect(rms(pcm.subarray(0, 8320))).toBeGreaterThan(300);
    expect(rms(pcm.subarray(16640))).toBeGreaterThan(300);
  });

  it("makes a recording ready to send: resampled to 8 kHz, levelled, at most 20 s", () => {
    const rate = 48000, x = new Float32Array(rate * 2.5);
    for (let i = 0; i < x.length; i++) x[i] = 0.05 * Math.sin(2 * Math.PI * 200 * i / rate);     // quiet: turned up
    const r = C.encodeRecording(x, rate);
    expect(r).toMatchObject({ mode: 1, seconds: 3 });
    expect(r.data.length).toBe(Math.ceil(20000 / 320) * 6);
    const prepped = C.prepClip(C.resample(x, rate));
    expect(Math.max(...Array.from(prepped.subarray(4000, 12000), Math.abs))).toBeGreaterThan(0.05 * 32768 * 4);
    expect(C.encodeRecording(new Float32Array(rate * 30), rate).seconds).toBe(20);
  });

  it("plays at 16 kHz as a WAV file", () => {
    const out = C.playClip(C.decode(C.encode(voice(1, 1000), 1), 1));
    expect(out.length).toBeGreaterThanOrEqual(15990);
    const w = C.wav(out, 16000);
    expect(new TextDecoder().decode(w.subarray(0, 4))).toBe("RIFF");
    expect(new DataView(w.buffer).getUint32(24, true)).toBe(16000);
    expect(w.length).toBe(44 + out.length * 2);
  });
});
