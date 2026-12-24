/* MeshCore Open's drawings (MCOimg v4, "im4:" texts) drawn on a canvas.
 * A port of MeshCore Open's own painter (McoimgVectorPainter in lib/widgets/mcoimg/mcoimg_renderer.dart,
 * MIT, see vendor/mcoimg/LICENSE and NOTICE.md): same geometry, paint order, clipping, nonzero fills, square caps,
 * mitred joins and text layout. Documents come from vendor/mcoimg/mcoimg-v4.js (MeshCore Open's decoder, compiled).
 * Colours come from mcoimg-view.js (MCOImgView.FIXED / DYNAMIC), checked against MeshCore Open's tables in the tests.
 */
(function (root) {
  'use strict';
  const BLACK = 0x000000;
  // McoimgTextRendering: MeshCore Open lays text out in Inter with these metrics and a forced strut.
  const ASCENT = 0.969, DESCENT = 0.241, CAP = 0.727, STRUT = CAP / (ASCENT - DESCENT);
  const FONT = 'Inter, "Helvetica Neue", Arial, system-ui, sans-serif';
  const lineBoxFor = (fontSize) => Math.ceil(fontSize * (CAP + 2 * DESCENT));

  function profileRgb(doc, color) {
    const V = root.MCOImgView;
    if (doc.dynamic) return color >= 0 && color < V.DYNAMIC.length ? V.DYNAMIC[color] : BLACK;
    const pal = V.FIXED[doc.profile];
    return pal && color >= 0 && color < pal.length ? pal[color] : BLACK;
  }
  const css = (rgb) => '#' + (rgb & 0xffffff).toString(16).padStart(6, '0');
  function colorOf(doc, local) {
    return local == null || local < 0 || local >= doc.palette.length ? css(BLACK) : css(profileRgb(doc, doc.palette[local]));
  }
  const pt = (p) => [p[0] + 0.5, p[1] + 0.5];

  /** Text broken into lines the way Flutter's TextPainter does at a fixed width: words wrap, a word too wide breaks. */
  function layoutText(ctx, text, width) {
    const lines = [];
    for (const para of String(text).split('\n')) {
      const words = para.match(/\S+\s*|\s+/g) || [''];
      let line = '';
      for (let word of words) {
        if (line && ctx.measureText((line + word).trimEnd()).width > width) { lines.push(line); line = ''; }
        while (!line && word.trimEnd() && ctx.measureText(word.trimEnd()).width > width) {
          const chars = Array.from(word);
          let n = 1;
          while (n < chars.length && ctx.measureText(chars.slice(0, n + 1).join('')).width <= width) n++;
          lines.push(chars.slice(0, n).join(''));
          word = chars.slice(n).join('');
        }
        line += word;
      }
      lines.push(line);
    }
    return lines;
  }

  function strokeStyle(ctx, doc, style) {
    if (style.stroke == null) return false;
    ctx.lineWidth = style.width;
    ctx.lineCap = 'square';
    ctx.lineJoin = 'miter';
    ctx.strokeStyle = colorOf(doc, style.stroke);
    return true;
  }

  /** _drawPath: fill the closed shape (nonzero), then stroke it, closed or open. build(path) adds the outline. */
  function drawPath(ctx, doc, style, closed, build) {
    if (style.fill != null) {
      const p = new Path2D(); build(p); p.closePath();
      ctx.fillStyle = colorOf(doc, style.fill);
      ctx.fill(p, 'nonzero');
    }
    if (strokeStyle(ctx, doc, style)) {
      const p = new Path2D(); build(p); if (closed) p.closePath();
      ctx.stroke(p);
    }
  }

  function drawRaster(ctx, doc, f) {
    if (!f.width || !f.height) return;
    const c = (ctx.canvas.ownerDocument || root.document).createElement('canvas');
    c.width = f.width; c.height = f.height;
    const g = c.getContext('2d'), img = g.createImageData(f.width, f.height), d = img.data;
    for (let i = 0; i < f.pixels.length; i++) {
      const px = f.pixels[i];
      if (f.transparent != null && px === f.transparent) continue;
      const rgb = profileRgb(doc, px);
      d[i * 4] = rgb >> 16 & 255; d[i * 4 + 1] = rgb >> 8 & 255; d[i * 4 + 2] = rgb & 255; d[i * 4 + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    const smooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false; // MeshCore Open draws raster pixels as hard squares
    ctx.drawImage(c, f.x, f.y);
    ctx.imageSmoothingEnabled = smooth;
  }

  function drawText(ctx, doc, f) {
    const { stroke, fill } = f.style;
    if (stroke == null && fill == null) return;
    const width = f.width ?? Math.max(1, Math.min(doc.width, doc.width - f.origin[0]));
    const box = lineBoxFor(f.fontSize), [ox, oy] = pt(f.origin);
    ctx.font = `${f.fontSize}px ${FONT}`;
    const lines = layoutText(ctx, f.text, width);
    if (fill != null) { ctx.fillStyle = colorOf(doc, fill); ctx.fillRect(ox, oy, width, lines.length * box); }
    if (stroke == null) return;
    // Forced strut: each line is `box` tall, the strut's ascent+descent centred in it (even leading).
    const sfs = f.fontSize * STRUT, baseline = (box - (ASCENT + DESCENT) * sfs) / 2 + ASCENT * sfs;
    ctx.fillStyle = colorOf(doc, stroke);
    ctx.textBaseline = 'alphabetic';
    lines.forEach((line, i) => {
      const w = ctx.measureText(line.trimEnd()).width;
      const x = f.align === 'center' ? ox + (width - w) / 2 : f.align === 'right' ? ox + width - w : ox;
      ctx.fillText(line.trimEnd(), x, oy + i * box + baseline);
    });
  }

  function drawFigure(ctx, doc, f) {
    if (!f.visible) return;
    const s = f.style;
    switch (f.type) {
      case 'dot': {
        if (s.stroke == null) return;
        const [x, y] = pt(f.point);
        ctx.beginPath(); ctx.arc(x, y, s.width / 2, 0, Math.PI * 2);
        ctx.fillStyle = colorOf(doc, s.stroke); ctx.fill();
        return;
      }
      case 'line': {
        if (!strokeStyle(ctx, doc, s)) return;
        const [ax, ay] = pt(f.start), [bx, by] = pt(f.end);
        ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
        return;
      }
      case 'rect': {
        const a = pt(f.first), b = pt(f.third), c = pt(f.second), d = [a[0] + c[0] - b[0], a[1] + c[1] - b[1]];
        drawPath(ctx, doc, s, true, (p) => { p.moveTo(...a); p.lineTo(...b); p.lineTo(...c); p.lineTo(...d); });
        return;
      }
      case 'ellipse': {
        const a = pt(f.first), b = pt(f.second), c = pt(f.third);
        const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy);
        if (!len) return;
        const cx = (a[0] + b[0]) / 2, cy = (a[1] + b[1]) / 2, ux = dx / len, uy = dy / len;
        const minor = Math.abs((c[0] - cx) * -uy + (c[1] - cy) * ux);
        if (minor < 0.5) { drawPath(ctx, doc, s, false, (p) => { p.moveTo(...a); p.lineTo(...b); }); return; }
        drawPath(ctx, doc, s, true, (p) => p.ellipse(cx, cy, len / 2, minor, Math.atan2(dy, dx), 0, Math.PI * 2));
        return;
      }
      case 'path': {
        if (!f.points.length) return;
        drawPath(ctx, doc, s, f.closed, (p) => f.points.forEach((q, i) => (i ? p.lineTo : p.moveTo).call(p, q[0] + 0.5, q[1] + 0.5)));
        return;
      }
      case 'wave': {
        const a = pt(f.start), b = pt(f.end), dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy);
        if (!len) return;
        const k = f.depth * 2, qx = (a[0] + b[0]) / 2 + (-dy / len) * k, qy = (a[1] + b[1]) / 2 + (dx / len) * k;
        drawPath(ctx, doc, s, f.closed, (p) => { p.moveTo(...a); p.quadraticCurveTo(qx, qy, ...b); });
        return;
      }
      case 'text': drawText(ctx, doc, f); return;
      case 'group': for (const child of f.figures) drawFigure(ctx, doc, child); return;
      case 'raster': drawRaster(ctx, doc, f); return;
    }
  }

  /** Draws a decoded document onto ctx, scaled to outW × outH canvas pixels. */
  function draw(ctx, doc, outW, outH) {
    if (!doc.width || !doc.height) return;
    ctx.save();
    ctx.scale(outW / doc.width, outH / doc.height);
    ctx.beginPath(); ctx.rect(0, 0, doc.width, doc.height); ctx.clip();
    if (doc.background != null) { ctx.fillStyle = colorOf(doc, doc.background); ctx.fillRect(0, 0, doc.width, doc.height); }
    for (const f of doc.figures) drawFigure(ctx, doc, f);
    ctx.restore();
  }

  root.MCOImgV4Render = { draw, layoutText, lineBoxFor, colorOf, profileRgb };
})(typeof self !== 'undefined' ? self : this);
