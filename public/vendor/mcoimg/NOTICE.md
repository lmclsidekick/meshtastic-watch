# MCOimg codecs (vendored)

## v3 pictures

`mcoimg-v3-codec.global.js` is MCOimg's own JavaScript v3 codec, copied **unchanged**. Watch uses it to show the
small pictures MeshCore Open sends (`im3:` text, or channel data of type `0x0120`), and to encode the ones Watch sends
(Normal compression).

- Upstream: https://github.com/HDDen/meshcore-open, `docs/mcoimg-js/mcoimg-v3-codec.global.js`
- Revision: `fe375741226588440e268002b4975349b2e95ffe`. This is the revision MeshCore Open
  (https://github.com/zjs81/meshcore-open) pins its own MCOimg codecs to, in `third_party/mcoimg/NOTICE.md`.
- SHA-256: `7b80f006817b8fafd388a1afecfcbbe7d75cd22e7f6e18b85ddfc788cca47d3a`, the same as upstream's
  `docs/mcoimg-js/SHA256SUMS`. `tests/mcoimg.test.ts` checks it.
- License: MIT, `LICENSE` beside this file, copied verbatim from that revision ("Copyright (c) 2025 zjs81").

`tests/fixtures/mcoimg/v3-js-decoder-fixtures.json` is upstream's decoder test corpus from the same revision
(`docs/mcoimg-js/tests/v3-js-decoder-fixtures.json`), unchanged.

`public/mcoimg-view.js` (colouring, plus shrinking a picture and choosing its colours before encoding) and
`public/mcoimg-worker.js` are Watch's own code. Their colour tables are copies of the codec's private `PALETTE_RGB`
and `DYNAMIC_GLOBAL512_RGB`, and the tests check that they match.

To update: copy the new `mcoimg-v3-codec.global.js` and the decoder fixtures from a newer upstream revision, then
update the revision and checksum here and in `tests/mcoimg.test.ts`. Run the tests, and regenerate the colour
tables if that test fails.

## v4 drawings

`mcoimg-v4.js` is MeshCore Open's own MCOimg v4 decoder (`lib/helpers/mcoimg/`, with the MCOtxt text compression it
uses, `lib/MCOtxt/`), compiled from Dart to JavaScript **without changes**. Watch uses it to show the drawings
MeshCore Open sends (`im4:` text), and to encode the ones drawn in Watch. MCOimg has no JavaScript v4 codec of its own.

- Upstream: https://github.com/zjs81/meshcore-open, revision `57c07f5c3ea315882a41f05419d0b6f121810cff` (`dev`).
  The SHA-256 of every source file used is in `tools/mcoimg-v4/upstream.sha256`.
- Build: `tools/mcoimg-v4/build.sh` downloads those files, checks them, and compiles them with Dart 3.14.5
  (`dart compile js -O2`). The only code that is Watch's own is a stand-in for the two Flutter types the codec
  imports (`flutter_stub/`) and the step that passes drawings between it and the page as JSON (`lib/watch/`,
  `web/main.dart`). The build is reproducible: SHA-256 `3c8bf257caff4f9d373922ae80b832e626f745e62b51c4dda37f60629034f41f`,
  checked by `tests/mcoimg-v4.test.ts`.
- License: MIT, the same `LICENSE` (MeshCore Open's, "Copyright (c) 2025 zjs81").

`tests/fixtures/mcoimg/v4-fixtures.json` is made by the same build: drawings encoded by MeshCore Open's v4 encoder,
with what its decoder makes of them in the Dart VM, what its encoder makes of them again, and damaged texts it
refuses. The tests check the compiled file gives exactly the same answers.

`public/mcoimg-v4-render.js` is Watch's port of MeshCore Open's drawing painter (`McoimgVectorPainter` in
`lib/widgets/mcoimg/mcoimg_renderer.dart`, same revision) to the browser canvas.

To update: change the revision in `build.sh` and here, run `build.sh` (it stops if a file changed), refresh
`upstream.sha256` with the new files' checksums once you have read what changed, then update the checksum here and
in the test.
