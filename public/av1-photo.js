// Photos as the phone apps send them on MediaMesh: AV1 stills, encoded in the browser (WebCodecs).
//
// A photo goes out as [2][preview length][preview OBUs][photo OBUs]: a preview of at most 96 px in at most 255
// bytes, so a listener sees something from the first two pieces, then the photo in what is left of the level's
// budget. The four levels are the phone apps' (Standard to Super Sharp, 2,750 to 38,500 bytes). Like them, Watch
// tries sizes from small to large, at each the best quality (lowest quantizer) that fits, scores each against the
// picture, and keeps the best: past a point a bigger picture only gets blurrier.
//
// Loaded in the page (window.AV1Photo, for its constants and checks) and as a worker (the encoding itself).
(function (root) {
  'use strict';
  const LEVELS = [
    { id: 'standard', label: 'Standard', bytes: 2750, side: 768 },
    { id: 'more', label: 'More detail', bytes: 5500, side: 768 },
    { id: 'sharp', label: 'Sharp', bytes: 11000, side: 768 },
    { id: 'superSharp', label: 'Super Sharp', bytes: 38500, side: 1024 },
  ];
  /** Long sides tried for the photo (the phone apps' list). */
  const SIDES = [128, 160, 192, 224, 256, 288, 320, 352, 384, 448, 512, 576, 640, 768, 896, 1024];
  const THUMB_SIDES = [96, 80, 64, 48], THUMB_MAX = 255, PIECE = 156;
  /** A preview coarser than this is mush: a smaller one looks better. */
  const THUMB_MAX_Q = 55;
  const CODEC = 'av01.0.08M.08';

  const levelOf = (id) => LEVELS.find((l) => l.id === id) || LEVELS[0];
  const piecesOf = (bytes) => Math.ceil(bytes / PIECE);
  /** Width and height fitted inside `side` (never enlarged), even, at least 16. */
  function fitSize(w, h, side) {
    const k = Math.min(1, side / Math.max(w, h)), even = (x) => Math.max(16, Math.round(x / 2) * 2);
    return [even(w * k), even(h * k)];
  }
  /** What goes on air: version 2, the preview's length, the preview, the photo. */
  function payloadOf(thumb, photo) {
    if (thumb.length > THUMB_MAX) throw new Error('The preview is too big');
    const out = new Uint8Array(2 + thumb.length + photo.length);
    out[0] = 2; out[1] = thumb.length; out.set(thumb, 2); out.set(photo, 2 + thumb.length);
    return out;
  }
  /** Luma PSNR of two pictures of the same size (RGBA). */
  function psnr(a, b) {
    let se = 0;
    const n = a.length / 4;
    for (let i = 0; i < a.length; i += 4) {
      const ya = 0.299 * a[i] + 0.587 * a[i + 1] + 0.114 * a[i + 2], yb = 0.299 * b[i] + 0.587 * b[i + 1] + 0.114 * b[i + 2];
      se += (ya - yb) * (ya - yb);
    }
    const mse = se / n;
    return mse <= 1e-9 ? 99 : 10 * Math.log10((255 * 255) / mse);
  }
  const supported = () => typeof VideoEncoder === 'function' && typeof VideoDecoder === 'function' && typeof OffscreenCanvas === 'function';

  /** A picture ({width, height, rgba}) drawn at w×h. */
  async function scaled(src, w, h) {
    const bmp = await createImageBitmap(new ImageData(new Uint8ClampedArray(src.rgba), src.width, src.height));
    const cv = new OffscreenCanvas(w, h), g = cv.getContext('2d');
    g.imageSmoothingQuality = 'high'; g.drawImage(bmp, 0, 0, w, h); bmp.close();
    return cv;
  }
  /**
   * One key frame: at quantizer `q` (0 best, 63 coarsest), or rate-controlled to about `bytes` (Chrome's coarsest
   * quantizer is still fine, so smaller pictures come only that way). Its OBUs, or null if the encoder refused.
   */
  function encode(canvas, { q, bytes }) {
    return new Promise((resolve) => {
      const parts = [];
      let failed = false;
      const enc = new VideoEncoder({
        output: (chunk) => { const b = new Uint8Array(chunk.byteLength); chunk.copyTo(b); parts.push(b); },
        error: () => { failed = true; },
      });
      try {
        const size = { codec: CODEC, width: canvas.width, height: canvas.height, latencyMode: 'quality' };
        enc.configure(bytes ? { ...size, bitrateMode: 'constant', bitrate: Math.max(64, Math.round(bytes * 8)), framerate: 1 } : { ...size, bitrateMode: 'quantizer' });
        const frame = new VideoFrame(canvas, { timestamp: 0 });
        enc.encode(frame, bytes ? { keyFrame: true } : { keyFrame: true, av1: { quantizer: q } }); frame.close();
      } catch { try { enc.close(); } catch {} resolve(null); return; }
      enc.flush().then(() => {
        try { enc.close(); } catch {}
        if (failed || !parts.length) return resolve(null);
        const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
        let at = 0; for (const p of parts) { out.set(p, at); at += p.length; }
        resolve(out);
      }, () => resolve(null));
    });
  }
  /** OBUs decoded and drawn at w×h (RGBA), or null. */
  function decode(obus, w, h) {
    return new Promise((resolve) => {
      let done = false;
      const finish = (v) => { if (!done) { done = true; try { dec.close(); } catch {} resolve(v); } };
      const dec = new VideoDecoder({
        output: (f) => {
          const cv = new OffscreenCanvas(w, h), g = cv.getContext('2d');
          g.imageSmoothingQuality = 'high'; g.drawImage(f, 0, 0, w, h); f.close();
          finish(g.getImageData(0, 0, w, h).data);
        },
        error: () => finish(null),
      });
      try {
        dec.configure({ codec: CODEC, optimizeForLatency: true });
        dec.decode(new EncodedVideoChunk({ type: 'key', timestamp: 0, data: obus }));
        dec.flush().catch(() => finish(null));
      } catch { finish(null); }
    });
  }
  /**
   * The best quality that fits `budget` bytes: the lowest quantizer, by bisection; past the coarsest, the largest
   * rate-controlled encode that fits (q 64). {q, data}, or null if nothing fits.
   */
  async function fitQ(canvas, budget) {
    let lo = 0, hi = 63, best = null;
    while (lo <= hi) {
      const q = (lo + hi) >> 1, data = await encode(canvas, { q });
      if (data && data.length <= budget) { best = { q, data }; hi = q - 1; } else lo = q + 1;
    }
    if (best) return best;
    let low = 4, high = budget * 4; // target bytes, searched on a log scale: the encoder overshoots small targets
    for (let i = 0; i < 9 && high / low > 1.05; i++) {
      const mid = Math.sqrt(low * high), data = await encode(canvas, { bytes: mid });
      if (data && data.length <= budget) { if (!best || data.length > best.data.length) best = { q: 64, data }; low = mid; } else high = mid;
    }
    return best;
  }

  /**
   * Encode a picture ({width, height, rgba}) at a level ('standard'...). `progress(text)` says how it goes.
   * Resolves with {payload, width, height, aspect, thumbBytes, photoBytes, score}.
   */
  async function encodePhoto(src, levelId, progress = () => {}) {
    if (!supported()) throw new Error('This browser can\'t encode AV1 photos (no WebCodecs encoder): use Chrome or Edge');
    const level = levelOf(levelId);
    const probe = await VideoEncoder.isConfigSupported({ codec: CODEC, width: 256, height: 256, bitrateMode: 'quantizer' }).catch(() => null);
    if (!probe || !probe.supported) throw new Error('This browser can\'t encode AV1 photos at a set quality: use a recent Chrome or Edge');
    const [rw, rh] = fitSize(src.width, src.height, level.side);
    const refCanvas = await scaled(src, rw, rh), ref = refCanvas.getContext('2d').getImageData(0, 0, rw, rh);
    const refPic = { width: rw, height: rh, rgba: ref.data };

    progress('Making the preview…');
    let thumb = new Uint8Array(0);
    for (const side of THUMB_SIDES) {
      const [w, h] = fitSize(rw, rh, side), fit = await fitQ(await scaled(refPic, w, h), THUMB_MAX);
      if (fit) { thumb = fit.data; if (fit.q <= THUMB_MAX_Q) break; }
    }
    const budget = level.bytes - 2 - thumb.length, long = Math.max(rw, rh);
    let best = null, worse = 0;
    for (const side of SIDES) {
      if (side > long && best) break;
      const [w, h] = fitSize(rw, rh, side);
      progress(`Trying ${Math.max(w, h)} px…`);
      const fit = await fitQ(await scaled(refPic, w, h), budget);
      if (fit) {
        const back = await decode(fit.data, rw, rh);
        if (back) {
          const score = psnr(ref.data, back);
          if (!best || score > best.score) { best = { w, h, data: fit.data, score }; worse = 0; }
          else if (++worse >= 2) break; // past the peak
        }
      }
      if (side >= long) break;
    }
    if (!best) throw new Error(`Even the smallest version doesn't fit in ${level.bytes.toLocaleString('en-US')} bytes`);
    const payload = payloadOf(thumb, best.data);
    return { payload, width: best.w, height: best.h, aspect: rw / rh, thumbBytes: thumb.length, photoBytes: best.data.length, score: best.score };
  }

  root.AV1Photo = { LEVELS, SIDES, THUMB_MAX, PIECE, levelOf, piecesOf, fitSize, payloadOf, psnr, supported, encodePhoto };

  // As a worker: {id, src, level} → {id, progress} while it works, then {id, result} or {id, error}
  if (typeof WorkerGlobalScope !== 'undefined' && root instanceof WorkerGlobalScope) {
    root.onmessage = async (e) => {
      const { id, src, level } = e.data || {};
      try {
        const result = await encodePhoto(src, level, (text) => root.postMessage({ id, progress: text }));
        root.postMessage({ id, result }, [result.payload.buffer]);
      } catch (err) { root.postMessage({ id, error: String((err && err.message) || err) }); }
    };
  }
})(typeof self !== 'undefined' ? self : globalThis);
