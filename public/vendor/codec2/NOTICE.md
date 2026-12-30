# Codec2 (vendored, compiled to WebAssembly)

`codec2.wasm` is the speech codec of Codec2, compiled to WebAssembly **without changes to its source**. Watch uses it
in the browser to play the voice clips phone apps send on MeshCore channels (the `VE3:` format: Codec2 frames in
pieces of channel data) and to encode the ones Watch sends (`public/codec2-voice.js`).

- Upstream: https://github.com/drowe67/codec2
- Release: `1.2.0`, commit `06d4c11` (tag `1.2.0`)
- Only the speech codec's sources are built (`codec2.c`, `lpc.c`, `nlp.c`, `quantise.c` and the rest listed in the
  build script), plus the codebook tables Codec2's own build generates from `src/codebook/*.txt`. None of the modems.
- Built with `scripts/build-codec2.py` (Zig 0.17.1, `zig cc -target wasm32-wasi -O2`). The build is reproducible: the
  same source and Zig give the same file.
- SHA-256: `d362ee0e6dec9f37fdec645bb70c5f6f160249703dd5decab9feea7e70312ca3`. `tests/codec2.test.ts` checks it.
- License: GNU Lesser General Public License, version 2.1, `COPYING` beside this file, copied verbatim from that
  release. Codec2 is Copyright (C) David Rowe and its contributors.

The LGPL lets anyone replace this library: rebuild it from the upstream source (or a changed copy) with the script,
put the new `codec2.wasm` here, and the page uses it. Its calls are Codec2's own C API (`codec2_create`,
`codec2_encode`, `codec2_decode`, `codec2_bytes_per_frame`, `codec2_samples_per_frame`, `codec2_destroy`).

To update: build the newer release with the script, then update the release, commit and checksum here and in
`tests/codec2.test.ts`, and run the tests.
