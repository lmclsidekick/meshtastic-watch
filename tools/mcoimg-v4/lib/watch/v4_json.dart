// Watch's own code: an MCOimg v4 drawing as plain JSON, for the page's renderer (public/mcoimg-v4-render.js).
// The decoding itself is MeshCore Open's (lib/helpers/mcoimg, MIT), compiled to JavaScript unchanged.
import 'dart:convert';

import '../helpers/mcoimg/mcoimg_palette.dart';
import '../helpers/mcoimg/mcoimg_types.dart';
import '../helpers/mcoimg/mcoimg_v4_codec.dart';
import '../helpers/mcoimg/mcoimg_v4_model.dart';

List<int> _p(MCOImageV4Point p) => [p.x, p.y];

Map<String, Object?> figureJson(MCOImageV4Figure f) {
  final base = <String, Object?>{
    'style': {'fill': f.style.fillColor, 'stroke': f.style.strokeColor, 'width': f.style.strokeWidth},
    'visible': f.visible,
  };
  switch (f) {
    case MCOImageV4Dot(:final point):
      return {'type': 'dot', 'point': _p(point), ...base};
    case MCOImageV4Line(:final start, :final end):
      return {'type': 'line', 'start': _p(start), 'end': _p(end), ...base};
    case MCOImageV4Rect(:final first, :final second, :final third):
      return {'type': 'rect', 'first': _p(first), 'second': _p(second), 'third': _p(third), ...base};
    case MCOImageV4Ellipse(:final first, :final second, :final third):
      return {'type': 'ellipse', 'first': _p(first), 'second': _p(second), 'third': _p(third), ...base};
    case MCOImageV4Path(:final points, :final closed):
      return {'type': 'path', 'points': points.map(_p).toList(), 'closed': closed, ...base};
    case MCOImageV4Wave(:final start, :final end, :final depth, :final closed):
      return {'type': 'wave', 'start': _p(start), 'end': _p(end), 'depth': depth, 'closed': closed, ...base};
    case MCOImageV4Text(:final origin, :final width, :final fontSize, :final align, :final text):
      return {'type': 'text', 'origin': _p(origin), 'width': width, 'fontSize': fontSize, 'align': align.name, 'text': text, ...base};
    case MCOImageV4RasterLayer(:final x, :final y, :final width, :final height, :final pixels, :final transparentColor):
      return {'type': 'raster', 'x': x, 'y': y, 'width': width, 'height': height, 'pixels': pixels, 'transparent': transparentColor, ...base};
    case MCOImageV4Group(:final figures):
      return {'type': 'group', 'figures': figures.map(figureJson).toList(), ...base};
  }
}

Map<String, Object?> documentJson(MCOImageV4Document d) => {
  'mode': d.mode.name,
  'width': d.width,
  'height': d.height,
  'profile': d.paletteProfile.index,
  'dynamic': d.paletteProfile.isDynamic,
  'palette': d.palette,
  'background': d.backgroundColor,
  'figures': d.figures.map(figureJson).toList(),
};

/// An im4: text decoded: {ok: true, document, nonce, targetName?, replyTimestamp?} or {ok: false, error}.
String decodeTextJson(String text) {
  try {
    final r = const MCOImageV4Codec().decodeText(text);
    return jsonEncode({
      'ok': true, 'document': documentJson(r.document), 'nonce': r.nonce,
      if (r.targetName != null) 'targetName': r.targetName,
      if (r.replyTimestamp != null) 'replyTimestamp': r.replyTimestamp,
    });
  } catch (e) {
    return jsonEncode({'ok': false, 'error': e is MCOImageCodecException ? e.message : '$e'});
  }
}

/// The colours of a fixed palette profile, 0xRRGGBB (to check Watch's copies of them).
List<int> profileRgb(int profile) =>
    MCOImagePalette.colorsFor(PaletteProfile.values[profile]).map((c) => c.toARGB32() & 0xFFFFFF).toList();
