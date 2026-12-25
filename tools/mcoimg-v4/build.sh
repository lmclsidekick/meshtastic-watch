#!/usr/bin/env bash
# Rebuilds public/vendor/mcoimg/mcoimg-v4.js (MeshCore Open's MCOimg v4 decoder compiled to JavaScript)
# and tests/fixtures/mcoimg/v4-fixtures.json (texts decoded by the same Dart code in the Dart VM).
# Needs the Dart SDK (https://dart.dev/get-dart; built with 3.14.5). Usage: tools/mcoimg-v4/build.sh [path/to/dart]
set -euo pipefail
cd "$(dirname "$0")"
DART="${1:-dart}"
REPO=zjs81/meshcore-open
COMMIT=57c07f5c3ea315882a41f05419d0b6f121810cff   # keep in step with public/vendor/mcoimg/NOTICE.md

while read -r sum path; do
  mkdir -p "lib/$(dirname "$path")"
  curl -fsSL "https://raw.githubusercontent.com/$REPO/$COMMIT/lib/$path" -o "lib/$path"
done < upstream.sha256
(cd lib && shasum -a 256 -c ../upstream.sha256 --quiet)   # the exact files this was checked against

"$DART" pub get >/dev/null
mkdir -p out
"$DART" compile js -O2 --no-source-maps -o out/mcoimg-v4.js web/main.dart
{ printf '/* MeshCore Open MCOimg v4 decoder (MIT, see LICENSE and NOTICE.md), compiled to JavaScript by tools/mcoimg-v4/build.sh from %s@%s */\n' "$REPO" "$COMMIT"; cat out/mcoimg-v4.js; } > ../../public/vendor/mcoimg/mcoimg-v4.js
"$DART" run bin/fixtures.dart ../../tests/fixtures/mcoimg/v4-fixtures.json
shasum -a 256 ../../public/vendor/mcoimg/mcoimg-v4.js
