// MeshCore Open's small pictures (MCOimg v3, "im3:" text): shown in Watch's Messages list, and made from a photo to send.
// The codec is MCOimg's own JavaScript one, vendored unchanged in vendor/mcoimg/ (MIT; see its NOTICE.md). This file
// turns decoded palette indexes into colours and, to send, shrinks a picture and picks its colours before the codec
// encodes it. It is loaded with the codec the first time a picture shows or is sent.
//
// The colour tables are copied from vendor/mcoimg/mcoimg-v3-codec.global.js (PALETTE_RGB, DYNAMIC_GLOBAL512_RGB),
// which keeps them private. tests/mcoimg.test.ts checks the copies stay the same.
(function (global) {
  'use strict';
  /** 0xRRGGBB by palette profile 0-8 (mono, master4/8/16/32/64, grayscale16/32/8), indexed by pixel value. */
  const FIXED = [
    [16777215,0],
    [16777215,12632256,5658198,0],
    [16777215,9276813,0,16655360,15847680,4702208,4024831,7930111],
    [16777215,10790052,0,13704705,6426113,16745472,8077312,15847680,9468930,4304896,2649600,8379647,15103,8854,6947043,3080292],
    [16777215,11776947,6710886,0,16756899,16733505,16655360,6426113,16757603,16745472,12936705,9324800,16113243,15847680,11902210,7891202,9820790,4702208,2649600,1920768,12907007,115711,232888,93583,7706367,15103,143050,8854,14136063,11700223,8732159,3080292],
    [16777215,14277081,11776947,9079690,7303023,5197647,2368548,0,16756899,16751241,16733505,16655360,13704705,9508096,6426113,4524544,16757603,16754773,16749363,16745472,14972417,12936705,9324800,8077312,16246130,16113243,15847680,14663938,13349121,11902210,9468930,7891202,12052123,9820790,7195979,4702208,4304896,3576833,2649600,1920768,12907007,11266559,8379647,115711,46830,109279,232888,93583,9546495,7706367,3892479,15103,144353,143050,75952,8854,14136063,11700223,10118655,8732159,7930111,6882013,5439919,3080292],
    [16777215,15658734,14540253,13421772,12303291,11184810,10066329,8947848,7829367,6710886,5592405,4473924,3355443,2236962,1118481,0],
    [16777215,16250871,15724527,15132390,14606046,14079702,13553358,12961221,12434877,11908533,11382189,10855845,10263708,9737364,9211020,8684676,8092539,7566195,7039851,6513507,5921370,5395026,4868682,4342338,3750201,3223857,2697513,2171169,1579032,1052688,526344,0],
    [16777215,14408667,11974326,9539985,7171437,4737096,2368548,0]];
  /** The dynamic profiles (9-15): pixels are indexes into this one 512-colour palette. */
  const DYNAMIC = [16777215,15848371,14134915,12289885,10183486,8145197,6173471,4268310,2429195,14277081,16772581,16770515,16767174,16305343,16039845,15448207,14723460,13801339,11776947,16766688,16768200,16773816,13495503,13233904,13557242,14734068,15388643,9079690,14999726,13289347,11184479,9014083,7172404,5461545,3816478,2302998,7303023,16773560,16769162,16042333,14528311,12882724,10318104,7622671,4796424,5197647,12186600,8576463,5161909,2598039,1475705,942940,541759,206370,2368548,16040104,15178620,13923927,12146238,9846061,7482146,5184536,2821645,0,16756899,16446440,15721426,14864825,13877154,12757383,11178095,9270876,7298121,16751241,16769218,16040607,14656894,13142370,11168585,8540218,5977386,3481627,16733505,9276813,10790052,6710886,16727844,16661021,16659478,16658190,16656647,16655360,16327424,15999744,15671808,15343872,15016193,14688257,14360321,14032641,13704705,13245697,12786689,12327681,11868673,11344128,10885120,10426112,9967104,9508096,9180160,8852224,8459008,8131072,7803137,7475201,7081985,6754049,6426113,6229505,6032641,5770497,5573633,5377024,5180160,4918016,4721152,4524544,16757603,16757345,16757088,16756574,16756317,16756059,16755802,16755288,16755031,16754773,16754257,16753485,16752970,16752454,16751682,16751166,16750651,16749879,16749363,16748845,16748584,16748066,16747548,16747287,16746769,16746251,16745990,16745472,16548352,16351488,16154368,15957504,15760385,15563521,15366401,15169537,14972417,14775297,14512641,14315777,14053121,13856001,13593345,13396481,13133825,12936705,12542721,12148737,11754497,11360513,10900992,10507008,10112768,9718784,9324800,9193472,9062144,8930816,8799488,8602624,8471296,8339968,8208640,8077312,16246130,16245871,16245613,16180074,16179816,16179557,16179299,16113760,16113502,16113243,16112977,16046919,16046653,15980595,15980328,15914270,15914004,15847946,15847680,15716096,15584512,15453185,15321601,15190017,15058433,14927106,14795522,14663938,14532354,14400770,14203906,14072322,13940737,13809153,13612289,13480705,13349121,13217537,13020417,12888577,12691457,12559874,12362754,12230914,12033794,11902210,11639042,11376130,11112962,10849794,10521346,10258178,9995010,9732098,9468930,9271810,9140226,8943106,8745986,8614146,8417026,8219906,8088322,7891202,12052123,11789719,11527059,11330191,11067787,10805126,10542722,10345854,10083194,9820790,9558385,9230188,8967784,8639587,8377182,8048985,7786581,7458384,7195979,6933571,6670906,6342962,6080298,5817889,5555225,5227281,4964616,4702208,4636160,4635648,4569856,4503808,4503296,4437248,4371456,4370944,4304896,4238592,4172288,4040448,3974144,3907585,3841281,3709441,3643137,3576833,3444737,3378177,3245825,3179265,3047168,2980608,2848256,2781696,2649600,2583296,2516736,2384896,2318336,2252032,2185472,2053632,1987072,1920768,12907007,12710143,12513279,12381951,12185087,11988479,11791615,11660287,11463423,11266559,10938623,10610431,10282495,9954303,9691903,9363711,9035775,8707583,8379647,7461375,6543103,5625087,4706815,3788543,2870271,1952255,1033983,115711,115453,114939,114681,114167,48374,47860,47602,47088,46830,46572,46059,45801,45543,110566,110308,110050,109537,109279,108507,107734,172242,171470,170697,169925,234433,233660,232888,231859,231087,164522,163750,162721,161949,95384,94612,93583,9546495,9349375,9152255,8954879,8757759,8495103,8297983,8100607,7903487,7706367,7311615,6851583,6456831,5996799,5602047,5142015,4747263,4024831,3892479,3432447,3038207,2578175,2183679,1723903,1329407,869375,475135,15103,14844,14584,80117,79858,79598,79339,144872,144612,144353,144094,144092,143833,143831,143572,143570,143311,143309,143050,142791,142788,142529,142270,76732,76473,76214,76211,75952,75693,75690,75431,75172,9634,9375,9116,9113,8854,14136063,13872639,13609215,13346047,13082623,12753663,12490239,12227071,11963647,11700223,11502591,11370495,11173119,10975487,10843391,10645759,10448383,10316287,10118655,9986559,9788671,9656575,9524223,9326591,9194239,9062143,8864255,8732159,8664831,8531967,8464895,8397567,8264703,8197375,8130303,7997439,7930111,7799035,7667959,7602676,7471600,7340524,7209448,7144165,6947043,6882013,6750936,6554323,6423246,6226633,6095299,5898686,5767609,5570996,5439919,5177767,4915614,4653462,4391310,4128901,3866749,3604597,3342444,3080292];
  const MAX_TEXT = 2000; // one radio message carries far less: anything longer isn't a picture

  /** 0xRRGGBB of one pixel. */
  function rgbOf(profile, color) {
    const c = profile >= 9 ? DYNAMIC[color] : FIXED[profile] && FIXED[profile][color];
    if (c == null) throw new Error('colour ' + color + ' is not in palette ' + profile);
    return c;
  }

  /** A decoded picture as RGBA bytes (its transparent colour, if any, fully transparent). */
  function toRgba(img) {
    const n = img.width * img.height, out = new Uint8ClampedArray(n * 4);
    for (let i = 0; i < n; i++) {
      const p = img.pixels[i], c = rgbOf(img.paletteProfile, p);
      out[i * 4] = c >> 16; out[i * 4 + 1] = (c >> 8) & 255; out[i * 4 + 2] = c & 255;
      out[i * 4 + 3] = img.transparentColor != null && p === img.transparentColor ? 0 : 255;
    }
    return out;
  }

  let codec = null;
  /**
   * An "im3:" message as { width, height, rgba }; throws when it isn't a picture this codec can read.
   * Needs the vendored codec (window.MCOImgV3) loaded first.
   */
  function decodeText(text) {
    const t = String(text || '').trim();
    if (!t.startsWith('im3:') || t.length > MAX_TEXT) throw new Error('not an im3: picture');
    if (!global.MCOImgV3) throw new Error('the MCOimg codec is not loaded');
    codec = codec || new global.MCOImgV3.MCOImageV3Codec();
    const img = codec.decodeText(t);
    return { width: img.width, height: img.height, rgba: toRgba(img) };
  }

  // ---- making a picture to send: shrink it, choose up to `colors` colours of the 512, encode (Normal: High takes ~30 s) ----
  const ALL = 15; // dynamicGlobal512: any of the 512 colours, pixel = its index (the encoder keeps only those used)
  const rgb3 = (c) => [c >> 16, (c >> 8) & 255, c & 255];
  const DYN_RGB = DYNAMIC.map(rgb3);
  /** MeshCore Open's colour distance (weighted RGB). */
  const dist = (r, g, b, c) => 2 * (c[0] - r) ** 2 + 4 * (c[1] - g) ** 2 + 3 * (c[2] - b) ** 2;
  const nearestOf = (list, r, g, b) => { let best = 0, bd = Infinity; for (let i = 0; i < list.length; i++) { const d = dist(r, g, b, list[i]); if (d < bd) { bd = d; best = i; } } return best; };

  /** Output size with `longest` pixels on the longer side (each side 1..256). */
  function sizeFor(w, h, longest) {
    const k = longest / Math.max(w, h);
    return { width: Math.max(1, Math.min(256, Math.round(w * k))), height: Math.max(1, Math.min(256, Math.round(h * k))) };
  }

  /** src ({width, height, rgba}) shrunk to width × height by area average, on white where it's see-through: RGB floats. */
  function shrink(src, width, height) {
    const out = new Float64Array(width * height * 3), sx = src.width / width, sy = src.height / height;
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      const x0 = x * sx, x1 = (x + 1) * sx, y0 = y * sy, y1 = (y + 1) * sy;
      let r = 0, g = 0, b = 0, wt = 0;
      for (let yy = Math.floor(y0); yy < Math.min(src.height, Math.ceil(y1)); yy++) {
        const fy = Math.min(y1, yy + 1) - Math.max(y0, yy);
        for (let xx = Math.floor(x0); xx < Math.min(src.width, Math.ceil(x1)); xx++) {
          const f = fy * (Math.min(x1, xx + 1) - Math.max(x0, xx)), i = (yy * src.width + xx) * 4, a = src.rgba[i + 3] / 255;
          r += f * (src.rgba[i] * a + 255 * (1 - a)); g += f * (src.rgba[i + 1] * a + 255 * (1 - a)); b += f * (src.rgba[i + 2] * a + 255 * (1 - a)); wt += f;
        }
      }
      const o = (y * width + x) * 3; out[o] = r / wt; out[o + 1] = g / wt; out[o + 2] = b / wt;
    }
    return out;
  }

  /** Up to `k` colours for these pixels (median cut), each the nearest of the 512: their indexes. */
  function chooseColors(px, k) {
    const n = px.length / 3, idx = Array.from({ length: n }, (_, i) => i);
    let boxes = [idx];
    while (boxes.length < k) {
      let bi = -1, bc = 0, br = 0;
      boxes.forEach((bx, i) => {
        if (bx.length < 2) return;
        for (let c = 0; c < 3; c++) {
          let lo = 255, hi = 0; for (const p of bx) { const v = px[p * 3 + c]; if (v < lo) lo = v; if (v > hi) hi = v; }
          if (hi - lo > br) { br = hi - lo; bi = i; bc = c; }
        }
      });
      if (bi < 0 || br < 1) break;
      const bx = boxes[bi].sort((a, b) => px[a * 3 + bc] - px[b * 3 + bc]), mid = bx.length >> 1;
      boxes.splice(bi, 1, bx.slice(0, mid), bx.slice(mid));
    }
    // then a few rounds of k-means, so the colours settle on the picture's real colour groups
    let centres = boxes.map((bx) => { let r = 0, g = 0, b = 0; for (const p of bx) { r += px[p * 3]; g += px[p * 3 + 1]; b += px[p * 3 + 2]; } return [r / bx.length, g / bx.length, b / bx.length]; });
    for (let round = 0; round < 6; round++) {
      const sum = centres.map(() => [0, 0, 0, 0]);
      for (let p = 0; p < n; p++) { const j = nearestOf(centres, px[p * 3], px[p * 3 + 1], px[p * 3 + 2]), t = sum[j]; t[0] += px[p * 3]; t[1] += px[p * 3 + 1]; t[2] += px[p * 3 + 2]; t[3]++; }
      centres = sum.map((t, j) => (t[3] ? [t[0] / t[3], t[1] / t[3], t[2] / t[3]] : centres[j]));
    }
    return [...new Set(centres.map((c) => nearestOf(DYN_RGB, c[0], c[1], c[2])))];
  }

  /**
   * A picture to send: src shrunk to `longest` pixels, in at most `colors` colours, optionally dithered.
   * Returns an MCOimg image ({width, height, paletteProfile, pixels, transparentColor}).
   */
  function makeImage(src, { longest, colors, dither = false }) {
    const { width, height } = sizeFor(src.width, src.height, longest), px = shrink(src, width, height);
    const pal = chooseColors(px, Math.max(2, colors)), palRgb = pal.map((i) => DYN_RGB[i]), pixels = new Array(width * height);
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      const o = (y * width + x) * 3, [r, g, b] = [px[o], px[o + 1], px[o + 2]], j = nearestOf(palRgb, r, g, b);
      pixels[y * width + x] = pal[j];
      if (!dither) continue;
      const c = palRgb[j], e = [r - c[0], g - c[1], b - c[2]];
      for (const [dx, dy, f] of [[1, 0, 7 / 16], [-1, 1, 3 / 16], [0, 1, 5 / 16], [1, 1, 1 / 16]]) {
        const xx = x + dx, yy = y + dy; if (xx < 0 || xx >= width || yy >= height) continue;
        const q = (yy * width + xx) * 3; px[q] += e[0] * f; px[q + 1] += e[1] * f; px[q + 2] += e[2] * f;
      }
    }
    return { width, height, paletteProfile: ALL, pixels, transparentColor: null };
  }

  /** An image encoded: its im3: text, its app payload (0x13 | body) for channel data, and their sizes. */
  function encode(img) {
    if (!global.MCOImgV3) throw new Error('the MCOimg codec is not loaded');
    codec = codec || new global.MCOImgV3.MCOImageV3Codec();
    const e = codec.encode(img, { compressionLevel: 'normal' }), app = Uint8Array.from(e.appPayloadWithoutSender);
    return { text: e.text, app, textBytes: e.text.length, appBytes: app.length };
  }

  const SIZES = [64, 56, 48, 40, 32, 28, 24, 20, 16, 12, 8]; // larger pictures don't fit one radio packet
  const COLORS = [16, 8, 4, 2];
  const pause = () => new Promise((r) => setTimeout(r, 0));
  const REF = 64; // pictures are compared with the original at this size
  /** How far a picture looks from the original: mean colour distance, the picture scaled up to the reference size. */
  function difference(img, ref) {
    let sum = 0;
    for (let y = 0; y < ref.height; y++) for (let x = 0; x < ref.width; x++) {
      const px = img.pixels[Math.floor(y * img.height / ref.height) * img.width + Math.floor(x * img.width / ref.width)];
      const o = (y * ref.width + x) * 3;
      sum += Math.sqrt(dist(ref.px[o], ref.px[o + 1], ref.px[o + 2], DYN_RGB[px]) / 9);
    }
    return sum / (ref.width * ref.height);
  }
  /**
   * The best picture that fits: for each colour count, the largest size whose encoding `fits` (found by halving the
   * list of sizes), then the one that looks closest to the original. Null when not even the smallest fits.
   */
  async function autoFit(src, fits, { dither = false, progress } = {}) {
    const top = SIZES.filter((s) => s <= Math.max(src.width, src.height) || s === SIZES.at(-1));
    const rs = sizeFor(src.width, src.height, Math.min(REF, Math.max(src.width, src.height)));
    const ref = { ...rs, px: shrink(src, rs.width, rs.height) };
    let best = null, tries = 0;
    for (const colors of COLORS) {
      // fewer colours only look better when the picture is larger than the best so far
      const limit = best ? top.indexOf(best.opts.longest) - 1 : top.length - 1;
      let lo = 0, hi = limit, found = null; // top[] is largest first: find the first index that fits
      while (lo <= hi) {
        const mid = (lo + hi) >> 1, opts = { longest: top[mid], colors, dither }, img = makeImage(src, opts), enc = encode(img);
        tries++; if (progress) progress(tries);
        await pause();
        if (fits(enc)) { found = { opts, img, enc }; hi = mid - 1; } else lo = mid + 1;
      }
      if (!found) continue;
      found.difference = difference(found.img, ref);
      if (!best || found.difference < best.difference) best = found;
    }
    return best;
  }
  /** fits() for a budget: {app: most app-payload bytes} for channel data, or {text: most text bytes}. */
  const fitsBudget = (b) => (enc) => (b.app != null ? enc.appBytes <= b.app : enc.textBytes <= b.text);

  global.MCOImgView = Object.freeze({ decodeText, toRgba, rgbOf, FIXED, DYNAMIC, sizeFor, makeImage, encode, autoFit, fitsBudget, SIZES, COLORS });
})(typeof window !== 'undefined' ? window : globalThis);
