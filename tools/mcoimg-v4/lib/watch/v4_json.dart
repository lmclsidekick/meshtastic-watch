// Watch's own code: an MCOimg v4 drawing as plain JSON, for the page's renderer (public/mcoimg-v4-render.js).
// and back, for the page's drawing panel. The coding itself is MeshCore Open's (lib/helpers/mcoimg, MIT), compiled
// to JavaScript unchanged.
import 'dart:convert';
import 'dart:math' as math;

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

MCOImageV4Point _pt(Object? v) {
  final l = v as List;
  return MCOImageV4Point((l[0] as num).toInt(), (l[1] as num).toInt());
}

int? _int(Object? v) => v == null ? null : (v as num).toInt();

MCOImageV4Style _style(Object? v) {
  final m = (v ?? const {}) as Map;
  return MCOImageV4Style(fillColor: _int(m['fill']), strokeColor: _int(m['stroke']), strokeWidth: _int(m['width']) ?? 1);
}

/// The inverse of [figureJson].
MCOImageV4Figure figureFromJson(Map f) {
  final style = _style(f['style']), visible = f['visible'] != false;
  switch (f['type']) {
    case 'dot': return MCOImageV4Dot(point: _pt(f['point']), style: style, visible: visible);
    case 'line': return MCOImageV4Line(start: _pt(f['start']), end: _pt(f['end']), style: style, visible: visible);
    case 'rect': return MCOImageV4Rect(first: _pt(f['first']), second: _pt(f['second']), third: _pt(f['third']), style: style, visible: visible);
    case 'ellipse': return MCOImageV4Ellipse(first: _pt(f['first']), second: _pt(f['second']), third: _pt(f['third']), style: style, visible: visible);
    case 'path': return MCOImageV4Path(points: (f['points'] as List).map(_pt).toList(), closed: f['closed'] == true, style: style, visible: visible);
    case 'wave': return MCOImageV4Wave(start: _pt(f['start']), end: _pt(f['end']), depth: _int(f['depth'])!, closed: f['closed'] == true, style: style, visible: visible);
    case 'text':
      return MCOImageV4Text(origin: _pt(f['origin']), width: _int(f['width']), fontSize: _int(f['fontSize'])!,
          align: MCOImageV4TextAlign.values.byName((f['align'] ?? 'left') as String), text: f['text'] as String, style: style, visible: visible);
    case 'group': return MCOImageV4Group(figures: (f['figures'] as List).map((g) => figureFromJson(g as Map)).toList(), visible: visible);
    default: throw MCOImageInvalidInputException('Unknown figure ${f['type']}');
  }
}

/// A drawing as [documentJson] writes it (raster layers aside), plus an optional 'initialStroke'.
MCOImageV4Document documentFromJson(Map d) => MCOImageV4Document(
  width: _int(d['width'])!,
  height: _int(d['height'])!,
  paletteProfile: PaletteProfile.values[_int(d['profile'])!],
  palette: (d['palette'] as List).map((c) => (c as num).toInt()).toList(),
  backgroundColor: _int(d['background']),
  initialStyle: MCOImageV4Style(strokeColor: _int(d['initialStroke']) ?? 0),
  figures: (d['figures'] as List).map((f) => figureFromJson(f as Map)).toList(),
);

final _random = math.Random();

/// A drawing (JSON) encoded by MeshCore Open's encoder: {ok: true, text: "im4:…", app: [0x14, …body]} or {ok: false, error}.
/// The nonce is random unless given, as MeshCore Open sends them.
String encodeDocumentJson(String json, {int? nonce}) {
  try {
    const codec = MCOImageV4Codec();
    final e = codec.encode(documentFromJson(jsonDecode(json) as Map), nonce: nonce ?? _random.nextInt(256));
    return jsonEncode({'ok': true, 'text': codec.textFromBody(e.body), 'app': [0x14, ...e.body]});
  } catch (e) {
    return jsonEncode({'ok': false, 'error': e is MCOImageCodecException ? e.message : '$e'});
  }
}

