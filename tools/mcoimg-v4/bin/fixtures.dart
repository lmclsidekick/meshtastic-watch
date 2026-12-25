// Writes MCOimg v4 fixtures: each im4: text with MeshCore Open's own decoding of it (Dart VM),
// for checking the dart2js build and Watch's renderer against.
import 'dart:convert';
import 'dart:io';
import "dart:math" as math;
import "dart:typed_data";

import 'package:meshcore_open/helpers/mcoimg/mcoimg_dynamic_palettes.dart';
import 'package:meshcore_open/helpers/mcoimg/mcoimg_palette.dart';
import 'package:meshcore_open/helpers/mcoimg/mcoimg_types.dart';
import 'package:meshcore_open/helpers/mcoimg/mcoimg_v4_codec.dart';
import 'package:meshcore_open/helpers/mcoimg/mcoimg_v4_model.dart';
import 'package:meshcore_open/watch/v4_json.dart';

const codec = MCOImageV4Codec();
typedef P = MCOImageV4Point;
typedef S = MCOImageV4Style;

final out = <Map<String, Object?>>[];
const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!#\$%&()*+,./:;<=>?@[]^_`{|}~"';
  String b91(Uint8List data) {
    var b = 0;
    var n = 0;
    final result = StringBuffer();
    for (final byte in data) {
      b |= byte << n;
      n += 8;
      if (n > 13) {
        var value = b & 8191;
        if (value > 88) {
          b >>= 13;
          n -= 13;
        } else {
          value = b & 16383;
          b >>= 14;
          n -= 14;
        }
        result
          ..writeCharCode(alphabet.codeUnitAt(value % 91))
          ..writeCharCode(alphabet.codeUnitAt(value ~/ 91));
      }
    }
    if (n > 0) {
      result.writeCharCode(alphabet.codeUnitAt(b % 91));
      if (n > 7 || b > 90) {
        result.writeCharCode(alphabet.codeUnitAt(b ~/ 91));
      }
    }
    return result.toString();
  }


void add(String name, MCOImageV4Document doc, {int nonce = 1, String? target, int? reply}) {
  final e = codec.encode(doc, nonce: nonce, targetName: target, replyTimestamp: reply);
  final text = codec.textFromBody(e.body);
  out.add({'name': name, 'text': text, 'expect': jsonDecode(decodeTextJson(text))});
}

void bad(String name, String text) {
  final r = jsonDecode(decodeTextJson(text)) as Map;
  if (r['ok'] == true) throw 'bad fixture $name decoded';
  out.add({'name': name, 'text': text, 'expect': r});
}

List<int> pal(PaletteProfile p, int n) {
  if (!p.isDynamic) return List.generate(math.min(n, MCOImagePalette.colorsFor(p).length), (i) => i);
  final ids = MCOImageDynamicPalette.indicesFor(p);
  return List.generate(math.min(n, ids.length), (i) => ids[i * (ids.length ~/ math.min(n, ids.length))]);
}

MCOImageV4Document doc(List<MCOImageV4Figure> figs,
        {int w = 64, int h = 48, PaletteProfile p = PaletteProfile.master16, List<int>? palette,
        int? bg = 0, MCOImageV4Mode mode = MCOImageV4Mode.vector, S init = const S(strokeColor: 1)}) =>
    MCOImageV4Document(mode: mode, width: w, height: h, paletteProfile: p,
        palette: palette ?? {MCOImagePalette.whiteIndexFor(p), MCOImagePalette.blackIndexFor(p), ...pal(p, 8)}.take(6).toList(),
        backgroundColor: bg, initialStyle: init, figures: figs);

MCOImageV4Figure randomFigure(math.Random r, int w, int h, int colors, int depth) {
  P pt() => P(r.nextInt(w), r.nextInt(h));
  int? c() => r.nextInt(4) == 0 ? null : r.nextInt(colors);
  S st() {
    final s = c() ?? 1;
    return S(strokeColor: r.nextInt(5) == 0 ? null : s, fillColor: r.nextInt(3) == 0 ? c() : null, strokeWidth: 1 + r.nextInt(r.nextBool() ? 2 : 8));
  }
  final vis = r.nextInt(12) != 0;
  switch (r.nextInt(depth > 0 ? 9 : 8)) {
    case 0: return MCOImageV4Dot(point: pt(), style: st(), visible: vis);
    case 1:
      final a = pt();
      final b = r.nextBool() ? P(a.x, r.nextInt(h)) : pt();
      return MCOImageV4Line(start: a, end: b, style: st(), visible: vis);
    case 2:
      final a = pt(), b = pt();
      final third = r.nextBool() ? P(a.x, b.y) : pt();
      return MCOImageV4Rect(first: a, second: b, third: third, style: st(), visible: vis);
    case 3:
      final a = pt(), b = pt();
      return MCOImageV4Ellipse(first: a, second: b, third: r.nextBool() ? P(a.x, b.y) : pt(), style: st(), visible: vis);
    case 4:
      final n = 2 + r.nextInt(r.nextBool() ? 4 : 30);
      final ortho = r.nextInt(3) == 0;
      final pts = <P>[pt()];
      for (var i = 1; i < n; i++) {
        final l = pts.last;
        pts.add(ortho ? (i.isOdd ? P(r.nextInt(w), l.y) : P(l.x, r.nextInt(h)))
            : r.nextBool() ? P((l.x + r.nextInt(7) - 3).clamp(0, w - 1), (l.y + r.nextInt(7) - 3).clamp(0, h - 1)) : pt());
      }
      return MCOImageV4Path(points: pts, closed: r.nextBool(), style: st(), visible: vis);
    case 5:
      var a = pt(), b = pt();
      if (a == b) b = P((a.x + 1) % w, a.y);
      return MCOImageV4Wave(start: a, end: b, depth: (r.nextInt(20) + 1) * (r.nextBool() ? 1 : -1), closed: r.nextBool(), style: st(), visible: vis);
    case 6:
      const words = ['Hi', 'Hello mesh', 'Привіт', 'Привет мир', 'Grüße', 'Ça va?', 'ciao 123', 'ok!', 'A long line of text that wraps'];
      final o = pt();
      return MCOImageV4Text(origin: o, width: r.nextBool() ? null : 1 + r.nextInt(w - o.x),
          fontSize: 1 + r.nextInt(math.min(24, math.max(w, h))), align: MCOImageV4TextAlign.values[r.nextInt(3)],
          text: words[r.nextInt(words.length)], style: st(), visible: vis);
    case 7:
      final a = pt();
      final b = P(a.x + r.nextInt(20) - 10, a.y + r.nextInt(20) - 10);
      return MCOImageV4Line(start: a, end: P(b.x.clamp(0, w - 1), b.y.clamp(0, h - 1)), style: st(), visible: vis);
    default:
      return MCOImageV4Group(figures: List.generate(1 + r.nextInt(4), (_) => randomFigure(r, w, h, colors, depth - 1)), visible: vis);
  }
}

void main(List<String> args) {
  final blk = const S(strokeColor: 1);
  add('dot', doc([MCOImageV4Dot(point: P(10, 10), style: const S(strokeColor: 1, strokeWidth: 5))]));
  add('lines', doc([
    MCOImageV4Line(start: P(0, 0), end: P(63, 47), style: blk),
    MCOImageV4Line(start: P(5, 5), end: P(5, 40), style: const S(strokeColor: 2, strokeWidth: 3)),
    MCOImageV4Line(start: P(6, 5), end: P(9, 7), style: blk),
    MCOImageV4Line(start: P(30, 30), end: P(60, 30), style: blk),
  ]));
  add('rects', doc([
    MCOImageV4Rect(first: P(2, 2), second: P(20, 12), third: P(2, 12), style: const S(fillColor: 2, strokeColor: 1)),
    MCOImageV4Rect(first: P(30, 5), second: P(50, 25), third: P(45, 2), style: const S(fillColor: 3)),
    MCOImageV4Rect(first: P(10, 30), second: P(25, 45), third: P(25, 30), style: const S(strokeColor: 4, strokeWidth: 2)),
  ]));
  add('ellipses', doc([
    MCOImageV4Ellipse(first: P(5, 20), second: P(40, 20), third: P(5, 30), style: const S(fillColor: 3, strokeColor: 1)),
    MCOImageV4Ellipse(first: P(10, 5), second: P(50, 40), third: P(20, 35), style: const S(strokeColor: 2, strokeWidth: 2)),
    MCOImageV4Ellipse(first: P(1, 1), second: P(9, 1), third: P(5, 1), style: blk),
  ]));
  add('paths', doc([
    MCOImageV4Path(points: [P(1, 1), P(20, 5), P(30, 30), P(5, 40)], closed: true, style: const S(fillColor: 2, strokeColor: 1)),
    MCOImageV4Path(points: [P(40, 2), P(41, 3), P(43, 3), P(44, 6), P(46, 9), P(47, 9)], closed: false, style: blk),
    MCOImageV4Path(points: [P(50, 10), P(60, 10), P(60, 20), P(50, 20), P(50, 30)], closed: false, style: const S(strokeColor: 3, strokeWidth: 2)),
  ]));
  add('waves', doc([
    MCOImageV4Wave(start: P(2, 10), end: P(60, 10), depth: 8, closed: false, style: blk),
    MCOImageV4Wave(start: P(2, 30), end: P(60, 40), depth: -12, closed: true, style: const S(fillColor: 2, strokeColor: 1)),
    MCOImageV4Wave(start: P(10, 44), end: P(20, 44), depth: 1, closed: false, style: blk),
  ]));
  add('repeats', doc([
    for (var i = 0; i < 8; i++) MCOImageV4Rect(first: P(2 + i * 7, 2), second: P(6 + i * 7, 6), third: P(2 + i * 7, 6), style: const S(fillColor: 2)),
    for (var i = 0; i < 8; i++) MCOImageV4Dot(point: P(3 + i * 5, 20), style: S(strokeColor: 1 + i % 4, strokeWidth: 2)),
    for (var i = 0; i < 6; i++) MCOImageV4Line(start: P(i * 9, 30), end: P(i * 9 + 5, 40), style: S(strokeColor: 1 + i % 3)),
  ]));
  add('groups', doc([
    MCOImageV4Group(figures: [
      MCOImageV4Rect(first: P(5, 5), second: P(25, 25), third: P(5, 25), style: const S(fillColor: 3)),
      MCOImageV4Group(figures: [MCOImageV4Dot(point: P(15, 15), style: const S(strokeColor: 1, strokeWidth: 4))]),
    ]),
    MCOImageV4Group(visible: false, figures: [MCOImageV4Line(start: P(0, 0), end: P(10, 10), style: blk)]),
    MCOImageV4Line(start: P(40, 0), end: P(40, 40), style: blk, visible: false),
  ]));
  add('text-en', doc([
    MCOImageV4Text(origin: P(2, 2), fontSize: 10, align: MCOImageV4TextAlign.left, text: 'Hello from the mesh', style: blk),
    MCOImageV4Text(origin: P(0, 20), width: 64, fontSize: 8, align: MCOImageV4TextAlign.center, text: 'centred', style: const S(strokeColor: 2, fillColor: 3)),
    MCOImageV4Text(origin: P(10, 34), width: 40, fontSize: 8, align: MCOImageV4TextAlign.right, text: 'right\nnext line', style: blk),
  ]));
  for (final (lang, t) in [('ru', 'Привет, как дела?'), ('uk', 'Привіт, як справи?'), ('be', 'Прывітанне, як справы?'), ('de', 'Schöne Grüße aus München'),
      ('fr', 'Ça va très bien, merci'), ('it', 'Ciao, come stai oggi?'), ('mixed', 'Hi 👋 мир 42 ñ'), ('long', 'The quick brown fox jumps over the lazy dog. ' * 4)]) {
    add('text-$lang', doc([MCOImageV4Text(origin: P(1, 1), fontSize: 9, align: MCOImageV4TextAlign.left, text: t, style: blk)], w: 128, h: 96));
  }
  add('no-background', doc([MCOImageV4Dot(point: P(3, 3), style: blk)], bg: null));
  add('coloured-background', doc([MCOImageV4Dot(point: P(3, 3), style: blk)], bg: 3));
  add('tail-target', doc([MCOImageV4Dot(point: P(3, 3), style: blk)]), target: 'Bob', nonce: 200);
  add('tail-reply', doc([MCOImageV4Dot(point: P(3, 3), style: blk)]), reply: 1766550000);
  add('tail-both', doc([MCOImageV4Dot(point: P(3, 3), style: blk)]), target: 'Ålice ✓', reply: 0xFFFFFFFF, nonce: 255);
  add('tiny', doc([MCOImageV4Dot(point: P(0, 0), style: blk)], w: 1, h: 1));
  add('big', doc([MCOImageV4Line(start: P(0, 0), end: P(255, 255), style: blk), MCOImageV4Dot(point: P(255, 0), style: blk)], w: 256, h: 256));
  add('wide', doc([MCOImageV4Line(start: P(0, 0), end: P(199, 9), style: blk)], w: 200, h: 10));
  for (final p in PaletteProfile.values) {
    final colors = p.isDynamic ? MCOImageDynamicPalette.indicesFor(p).length : MCOImagePalette.colorsFor(p).length;
    final palette = pal(p, math.min(colors, 64));
    add('profile-${p.name}', MCOImageV4Document(width: 32, height: 32, paletteProfile: p, palette: palette, backgroundColor: 0,
        initialStyle: const S(strokeColor: 0),
        figures: [for (var i = 0; i < math.min(palette.length, 32); i++) MCOImageV4Line(start: P(i, 0), end: P(i, 31), style: S(strokeColor: i))]));
  }
  // Mixed mode: raster layers (pixels are profile colours).
  MCOImageV4RasterLayer layer(PaletteProfile p, int x, int y, int w, int h, int? transparent, int seed) {
    final ids = p.isDynamic ? MCOImageDynamicPalette.indicesFor(p) : List.generate(MCOImagePalette.colorsFor(p).length, (i) => i);
    final r = math.Random(seed);
    return MCOImageV4RasterLayer(x: x, y: y, width: w, height: h, transparentColor: transparent,
        pixels: List.generate(w * h, (i) => (i ~/ w + i % w) % 5 == 0 ? (transparent ?? ids[0]) : ids[r.nextInt(math.min(ids.length, 8))]));
  }
  add('mixed', doc([layer(PaletteProfile.master16, 4, 4, 12, 9, null, 1), MCOImageV4Line(start: P(0, 0), end: P(63, 47), style: blk)], mode: MCOImageV4Mode.mixed));
  add('mixed-transparent', doc([
    MCOImageV4Rect(first: P(0, 0), second: P(30, 30), third: P(0, 30), style: const S(fillColor: 3)),
    layer(PaletteProfile.master16, 10, 10, 20, 16, 5, 2),
    layer(PaletteProfile.master16, 40, 20, 8, 8, null, 3),
  ], mode: MCOImageV4Mode.mixed));
  add('mixed-dynamic', doc([layer(PaletteProfile.dynamicGlobal64, 0, 0, 16, 16, null, 4)], p: PaletteProfile.dynamicGlobal64, mode: MCOImageV4Mode.mixed));

  final r = math.Random(4242);
  var made = 0, tries = 0;
  while (made < 300 && tries < 3000) {
    tries++;
    final p = PaletteProfile.values[r.nextInt(PaletteProfile.values.length)];
    final w = 1 + r.nextInt(r.nextBool() ? 64 : 256), h = 1 + r.nextInt(r.nextBool() ? 64 : 256);
    final total = p.isDynamic ? MCOImageDynamicPalette.indicesFor(p).length : MCOImagePalette.colorsFor(p).length;
    final palette = pal(p, 2 + r.nextInt(math.max(1, math.min(total, 12) - 1)));
    final figs = List.generate(1 + r.nextInt(r.nextBool() ? 4 : 40), (_) => randomFigure(r, w, h, palette.length, 2));
    final d = MCOImageV4Document(width: w, height: h, paletteProfile: p, palette: palette,
        backgroundColor: r.nextInt(4) == 0 ? null : r.nextInt(palette.length), initialStyle: S(strokeColor: r.nextInt(palette.length)), figures: figs);
    try {
      add('random-$made', d, nonce: r.nextInt(256), target: r.nextInt(5) == 0 ? 'n${r.nextInt(99)}' : null, reply: r.nextInt(5) == 0 ? r.nextInt(1 << 32) : null);
      made++;
    } on MCOImageCodecException {
      // The encoder refused it (for example text that cannot be compressed); try another.
    }
  }
  stderr.writeln('random: $made of $tries');

  final good = out.firstWhere((f) => f['name'] == 'rects')['text'] as String;
  bad('empty', 'im4:');
  bad('not-im4', 'hello');
  bad('im3', 'im3:ABCDEF');
  bad('bad-char', 'im4:AB CD');
  for (var cut = 1; cut < good.length - 4; cut += 3) {
    final t = good.substring(0, good.length - cut);
    if ((jsonDecode(decodeTextJson(t)) as Map)['ok'] != true) bad('truncated-$cut', t);
  }
  final body = codec.bodyFromText(good);
  bad('tail-unknown-flag', 'im4:'+b91(Uint8List.fromList([...body, 0x04])));
  bad('tail-trailing', 'im4:'+b91(Uint8List.fromList([...body, 0x02, 1, 2, 3, 4, 9])));

  // Encoding: each drawing (no raster layers: the page never makes them) as JSON, encoded again by the same code.
  var encoded = 0;
  bool hasRaster(List figs) => figs.any((f) => f['type'] == 'raster' || (f['type'] == 'group' && hasRaster(f['figures'] as List)));
  for (final f in out) {
    final e = f['expect'] as Map;
    if (e['ok'] != true || hasRaster((e['document'] as Map)['figures'] as List)) continue;
    final r = jsonDecode(encodeDocumentJson(jsonEncode(e['document']), nonce: e['nonce'] as int)) as Map;
    if (r['ok'] != true) throw 'encode ${f['name']}: ${r['error']}';
    final back = jsonDecode(decodeTextJson(r['text'] as String)) as Map;
    if (jsonEncode(back['document']) != jsonEncode(e['document'])) throw 'round trip ${f['name']}';
    f['encoded'] = {'text': r['text'], 'app': r['app']};
    encoded++;
  }
  stderr.writeln('encoded again: $encoded');

  File(args.isEmpty ? 'v4-fixtures.json' : args[0]).writeAsStringSync(jsonEncode({
    'source': 'MeshCore Open (zjs81/meshcore-open dev 57c07f5c3ea315882a41f05419d0b6f121810cff) MCOImageV4Codec, Dart VM',
    'profiles': [for (var i = 0; i < 9; i++) profileRgb(i)],
    'global512': MCOImageDynamicPalette.global512.map((c) => c.toARGB32() & 0xFFFFFF).toList(),
    'fixtures': out,
  }));
  stderr.writeln('${out.length} fixtures');
}
