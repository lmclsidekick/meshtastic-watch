// Stand-in for Flutter's Color, all MCOimg's palettes need.
class Color {
  final int _v;
  const Color(int value) : _v = value & 0xFFFFFFFF;
  const Color.fromARGB(int a, int r, int g, int b) : _v = ((a & 0xff) << 24) | ((r & 0xff) << 16) | ((g & 0xff) << 8) | (b & 0xff);
  int toARGB32() => _v;
  @override
  bool operator ==(Object o) => o is Color && o._v == _v;
  @override
  int get hashCode => _v;
}
