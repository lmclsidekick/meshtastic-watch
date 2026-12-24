// Fits a picture to send into one radio packet off the page's thread (encoding takes a few seconds).
// {id, src, budget, dither} -> {id, progress: tries}..., {id, result} | {id, error}; with opts: just that one picture.
/* global importScripts, MCOImgView */
importScripts("vendor/mcoimg/mcoimg-v3-codec.global.js", "mcoimg-view.js");
onmessage = async (e) => {
  const { id, src, budget, dither, opts } = e.data;
  try {
    if (opts) { const img = MCOImgView.makeImage(src, opts); postMessage({ id, result: { opts, img, enc: MCOImgView.encode(img) } }); return; }
    const result = await MCOImgView.autoFit(src, MCOImgView.fitsBudget(budget), { dither, progress: (n) => postMessage({ id, progress: n }) });
    postMessage({ id, result });
  } catch (err) { postMessage({ id, error: String((err && err.message) || err) }); }
};
