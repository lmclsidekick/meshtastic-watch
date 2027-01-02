// Voice clips as the phone apps send them on MeshCore (VE3): Codec2 frames, in pieces of channel data.
//
// The announcement is a chat message "VE3:{sid}:{mode}:{pieces}:{seconds}" (fields base36; src/media.ts). Each piece
// carries whole Codec2 frames: as many as fit in 156 bytes (26 frames of 1200, 19 of 1600...). Codec2 itself is the
// upstream C library compiled to WebAssembly (vendor/codec2, LGPL-2.1).
//
// The clean-up around it follows MeshCore Open TAK's (lib/vox/voice_dsp.dart and vox_gaps.dart,
// https://github.com/jade-on-mesh/meshcore-open-tak, MIT, Copyright (c) 2025 zjs81):
//   recording: high-pass at 150 Hz, a 30 ms fade-in, levelled so the loud part of the speech sits at about -8 dBFS
//              (at most 8x), a soft noise gate for the pauses, a soft limiter;
//   playing:   levelled from its first 3 s (1x to 6x), up to 16 kHz, low-passed at 3.6 kHz, the soft limiter;
//   gaps:      a piece that isn't here plays as a piece's length of silence.
//
// Loaded in the page and in a worker (globalThis.Codec2Voice); the tests load it the same way, in a vm context.
(function (root) {
  'use strict';
  const RATE = 8000, PLAY_RATE = 16000, PIECE = 156;
  /** VE3 mode ids (as announced) to Codec2's own mode numbers, frame sizes and lengths. */
  const MODES = {
    0: { codec2: 8, label: '700C', bytes: 4, ms: 40 },
    1: { codec2: 5, label: '1200', bytes: 6, ms: 40 },
    2: { codec2: 1, label: '2400', bytes: 6, ms: 20 },
    3: { codec2: 4, label: '1300', bytes: 7, ms: 40 },
    4: { codec2: 3, label: '1400', bytes: 7, ms: 40 },
    5: { codec2: 2, label: '1600', bytes: 8, ms: 40 },
    6: { codec2: 0, label: '3200', bytes: 8, ms: 20 },
  };
  /** The mode Watch records in: 1200, the phone apps' default (a 10 s clip in 10 pieces). */
  const SEND_MODE = 1;
  /** The longest clip, as the phone apps allow. */
  const MAX_SECONDS = 20;

  function mode(id) {
    const m = MODES[id];
    if (!m) throw new Error('Not a Codec2 mode Watch knows: ' + id);
    const samples = RATE * m.ms / 1000, frames = Math.floor(PIECE / m.bytes);
    return { ...m, id, samples, framesPerPiece: frames, bytesPerPiece: frames * m.bytes, samplesPerPiece: frames * samples };
  }

  let wasm = null, loading = null;
  /** Codec2, from `source` (the .wasm's bytes) or fetched from vendor/codec2. */
  function load(source) {
    if (wasm) return Promise.resolve(wasm);
    return loading ||= (async () => {
      const bytes = source || await fetch('vendor/codec2/codec2.wasm').then((r) => {
        if (!r.ok) throw new Error('Couldn\'t load the voice codec (HTTP ' + r.status + ')');
        return r.arrayBuffer();
      });
      // A WASI reactor that never does I/O: these are only there to link
      const wasi = { fd_write: () => 8, fd_close: () => 0, fd_seek: () => 70, proc_exit: (c) => { throw new Error('Codec2 stopped (' + c + ')'); } };
      const { instance } = await WebAssembly.instantiate(bytes, { wasi_snapshot_preview1: wasi });
      instance.exports._initialize && instance.exports._initialize();
      return wasm = instance.exports;
    })().catch((e) => { loading = null; throw e; });
  }
  function need() { if (!wasm) throw new Error('Codec2 isn\'t loaded yet'); return wasm; }

  /** Run `fn` with a Codec2 session in `modeId` and buffers for one frame. */
  function session(modeId, fn) {
    const w = need(), m = mode(modeId), c2 = w.codec2_create(m.codec2);
    if (!c2) throw new Error('Codec2 couldn\'t start mode ' + m.label);
    const pcm = w.malloc(m.samples * 2), bits = w.malloc(m.bytes);
    try {
      if (w.codec2_samples_per_frame(c2) !== m.samples || w.codec2_bytes_per_frame(c2) !== m.bytes) throw new Error('Codec2 mode ' + m.label + ' has other frame sizes');
      return fn(w, c2, m, pcm, bits);
    } finally { w.free(pcm); w.free(bits); w.codec2_destroy(c2); }
  }

  /** Codec2 frames to 8 kHz samples (a part-frame at the end is left out). */
  function decode(data, modeId) {
    return session(modeId, (w, c2, m, pcm, bits) => {
      const n = Math.floor(data.length / m.bytes), out = new Int16Array(n * m.samples);
      for (let f = 0; f < n; f++) {
        new Uint8Array(w.memory.buffer, bits, m.bytes).set(data.subarray(f * m.bytes, (f + 1) * m.bytes));
        w.codec2_decode(c2, pcm, bits);
        out.set(new Int16Array(w.memory.buffer, pcm, m.samples), f * m.samples);
      }
      return out;
    });
  }
  /** 8 kHz samples to Codec2 frames (the last frame padded with silence). */
  function encode(samples, modeId) {
    return session(modeId, (w, c2, m, pcm, bits) => {
      const n = Math.ceil(samples.length / m.samples), out = new Uint8Array(n * m.bytes);
      for (let f = 0; f < n; f++) {
        const frame = new Int16Array(w.memory.buffer, pcm, m.samples);
        frame.fill(0); frame.set(samples.subarray(f * m.samples, Math.min(samples.length, (f + 1) * m.samples)));
        w.codec2_encode(c2, bits, pcm);
        out.set(new Uint8Array(w.memory.buffer, bits, m.bytes), f * m.bytes);
      }
      return out;
    });
  }
  /**
   * A clip's pieces (null for one that isn't here) to 8 kHz samples: each run of pieces decoded, a missing piece a
   * piece's length of silence (a missing last one too: its length isn't known).
   */
  function decodePieces(pieces, modeId) {
    const m = mode(modeId), parts = [];
    let run = [];
    const flush = () => { if (run.length) { const all = new Uint8Array(run.reduce((a, p) => a + p.length, 0)); let o = 0; for (const p of run) { all.set(p, o); o += p.length; } parts.push(decode(all, modeId)); run = []; } };
    for (const p of pieces) {
      if (p) run.push(p);
      else { flush(); parts.push(new Int16Array(m.samplesPerPiece)); }
    }
    flush();
    const out = new Int16Array(parts.reduce((a, p) => a + p.length, 0));
    let o = 0; for (const p of parts) { out.set(p, o); o += p.length; }
    return out;
  }
  /** Bytes of Codec2 frames cut into a clip's pieces. */
  function splitPieces(data, modeId) {
    const per = mode(modeId).bytesPerPiece, out = [];
    for (let i = 0; i < data.length; i += per) out.push(data.subarray(i, i + per));
    return out;
  }

  // ---- the clean-up around Codec2 ----
  const KNEE = 24000, CEILING = 32000;
  function softLimit(v) {
    const m = Math.abs(v);
    if (m <= KNEE) return v;
    const e = m - KNEE, r = KNEE + (CEILING - KNEE) * e / (e + (CEILING - KNEE));
    return v < 0 ? -r : r;
  }
  const clamp16 = (v) => Math.max(-32768, Math.min(32767, Math.round(v)));
  /** RBJ biquad coefficients: 'lp' or 'hp' at `hz`, Q 1/sqrt(2). */
  function biquad(kind, hz, rate) {
    const w = 2 * Math.PI * hz / rate, alpha = Math.sin(w) / (2 * Math.SQRT1_2), c = Math.cos(w), a0 = 1 + alpha;
    const b0 = (kind === 'lp' ? (1 - c) / 2 : (1 + c) / 2) / a0, b1 = (kind === 'lp' ? 1 - c : -(1 + c)) / a0;
    return { b0, b1, b2: b0, a1: -2 * c / a0, a2: (1 - alpha) / a0 };
  }
  function filter(x, q) {
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let i = 0; i < x.length; i++) {
      const x0 = x[i], y0 = q.b0 * x0 + q.b1 * x1 + q.b2 * x2 - q.a1 * y1 - q.a2 * y2;
      x2 = x1; x1 = x0; y2 = y1; y1 = y0; x[i] = y0;
    }
    return x;
  }
  /** A decoded clip ready to play at 16 kHz: levelled from its first 3 s (1x to 6x), interpolated, low-passed, limited. */
  function playClip(pcm8k) {
    let peak = 0;
    for (let i = 0; i < Math.min(pcm8k.length, 3 * RATE); i++) peak = Math.max(peak, Math.abs(pcm8k[i]));
    const gain = peak > 0 ? Math.max(1, Math.min(6, 23000 / peak)) : 1;
    const step = RATE / PLAY_RATE, out = new Float64Array(Math.ceil(pcm8k.length / step) + 2);
    let n = 0, rel = 1, prev = 0;
    for (let i = 0; i < pcm8k.length; i++) {
      const cur = pcm8k[i] * gain;
      while (rel <= 1) { if (n < out.length) out[n++] = prev + (cur - prev) * rel; rel += step; }
      rel -= 1; prev = cur;
    }
    const y = filter(out.subarray(0, n), biquad('lp', 3600, PLAY_RATE)), res = new Int16Array(n);
    for (let i = 0; i < n; i++) res[i] = clamp16(softLimit(y[i]));
    return res;
  }
  /**
   * Recorded samples (floats, -1 to 1, at `rate`) to 8 kHz: low-passed (windowed sinc, Blackman) a little under
   * 4 kHz, then read at 8 kHz.
   */
  function resample(x, rate) {
    if (rate === RATE) return Float32Array.from(x);
    const ratio = rate / RATE, cutoff = 0.45 / ratio, taps = 63, mid = (taps - 1) / 2, h = new Float64Array(taps);
    let sum = 0;
    for (let i = 0; i < taps; i++) {
      const n = i - mid, sinc = n === 0 ? 2 * cutoff : Math.sin(2 * Math.PI * cutoff * n) / (Math.PI * n);
      h[i] = sinc * (0.42 - 0.5 * Math.cos(2 * Math.PI * i / (taps - 1)) + 0.08 * Math.cos(4 * Math.PI * i / (taps - 1)));
      sum += h[i];
    }
    const out = new Float32Array(Math.floor(x.length / ratio));
    for (let o = 0; o < out.length; o++) {
      const c = Math.round(o * ratio);
      let acc = 0;
      for (let k = 0; k < taps; k++) { const j = c + k - mid; if (j >= 0 && j < x.length) acc += (h[k] / sum) * x[j]; }
      out[o] = Math.max(-1, Math.min(1, acc));
    }
    return out;
  }
  /**
   * An 8 kHz recording (floats) ready for Codec2: high-passed at 150 Hz, faded in over 30 ms, levelled so the loud
   * part (99.9% of samples) sits at about -8 dBFS (at most 8x, never turned down), gated and soft-limited.
   */
  function prepClip(x8k) {
    const x = filter(Float64Array.from(x8k), biquad('hp', 150, RATE));
    const ramp = Math.min(x.length, RATE * 30 / 1000);
    for (let i = 0; i < ramp; i++) x[i] *= i / ramp;
    const sorted = Float64Array.from(x, Math.abs).sort();
    const l16 = (sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 999 / 1000))] : 0) * 32768;
    const gain = l16 <= 0 ? 1 : Math.max(1, Math.min(8, 13000 / l16));
    // The gate: opens fast above ~30 dB under the speech, closes over ~60 ms to -16 dB
    const openAt = Math.max(180, l16 * gain / 32), floor = 0.16;
    const envAttack = 0.3, envRelease = 1 / (0.3 * RATE), attack = 1 / (0.002 * RATE), release = 1 / (0.06 * RATE);
    let env = 0, g = 1;
    const out = new Int16Array(x.length);
    for (let i = 0; i < x.length; i++) {
      const s = x[i] * 32768 * gain, a = Math.abs(s);
      env += (a - env) * (a > env ? envAttack : envRelease);
      const to = env > openAt ? 1 : floor;
      g += (to - g) * (to > g ? attack : release);
      out[i] = clamp16(softLimit(s * g));
    }
    return out;
  }
  /** 16-bit mono samples as a WAV file. */
  function wav(pcm, rate) {
    const b = new ArrayBuffer(44 + pcm.length * 2), v = new DataView(b), str = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
    str(0, 'RIFF'); v.setUint32(4, 36 + pcm.length * 2, true); str(8, 'WAVE'); str(12, 'fmt ');
    v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, rate, true);
    v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); str(36, 'data'); v.setUint32(40, pcm.length * 2, true);
    for (let i = 0; i < pcm.length; i++) v.setInt16(44 + i * 2, pcm[i], true);
    return new Uint8Array(b);
  }

  /** A clip's pieces (null: not here) as a WAV file to play. */
  const clipWav = (pieces, modeId) => wav(playClip(decodePieces(pieces, modeId)), PLAY_RATE);
  /** A recording (floats at `rate`) as Codec2 frames in the mode Watch sends, and how many seconds it lasts. */
  function encodeRecording(x, rate, modeId = SEND_MODE) {
    const x8 = resample(x.length > MAX_SECONDS * rate ? x.subarray(0, MAX_SECONDS * rate) : x, rate);
    return { mode: modeId, data: encode(prepClip(x8), modeId), seconds: Math.max(1, Math.ceil(x8.length / RATE)) };
  }

  const api = { RATE, PLAY_RATE, PIECE, MODES, SEND_MODE, MAX_SECONDS, mode, load, decode, encode, decodePieces, splitPieces,
    playClip, resample, prepClip, wav, clipWav, encodeRecording, get loaded() { return !!wasm; } };
  root.Codec2Voice = api;
})(globalThis);
