// Compiled to public/mcoimg-v4.js: window.MCOImgV4.decodeText(text) -> JSON string (see lib/watch/v4_json.dart).
import 'dart:js_interop';
import 'dart:js_interop_unsafe';

import 'package:meshcore_open/watch/v4_json.dart';

void main() {
  final api = JSObject();
  api['decodeText'] = ((JSString text) => decodeTextJson(text.toDart).toJS).toJS;
  api['version'] = 4.toJS;
  globalContext['MCOImgV4'] = api;
}
