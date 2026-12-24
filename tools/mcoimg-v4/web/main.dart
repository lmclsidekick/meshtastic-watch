// Compiled to public/vendor/mcoimg/mcoimg-v4.js (see lib/watch/v4_json.dart):
//   MCOImgV4.decodeText(text) -> JSON string; MCOImgV4.encode(json) / encodeWithNonce(json, nonce) -> JSON string.
import 'dart:js_interop';
import 'dart:js_interop_unsafe';

import 'package:meshcore_open/watch/v4_json.dart';

void main() {
  final api = JSObject();
  api['decodeText'] = ((JSString text) => decodeTextJson(text.toDart).toJS).toJS;
  api['encode'] = ((JSString json) => encodeDocumentJson(json.toDart).toJS).toJS;
  api['encodeWithNonce'] = ((JSString json, JSNumber nonce) => encodeDocumentJson(json.toDart, nonce: nonce.toDartInt).toJS).toJS;
  api['version'] = 4.toJS;
  globalContext['MCOImgV4'] = api;
}
