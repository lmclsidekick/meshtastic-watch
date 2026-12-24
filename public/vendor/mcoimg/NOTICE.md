# MCOimg v3 decoder (vendored)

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
