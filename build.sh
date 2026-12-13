#!/bin/sh
# Builds the add-on from the copy bundled in your ScreenZen app, plus instant.js.
set -eu

SRC="${SCREENZEN_APP:-/Applications/ScreenZen.app}/Contents/Resources/ScreenZenFirefoxExtension"
HERE="$(cd "$(dirname "$0")" && pwd)"
OUT="$HERE/build"

[ -f "$SRC/manifest.json" ] || { echo "ScreenZen add-on not found at: $SRC" >&2; exit 1; }

rm -rf "$OUT"
mkdir -p "$OUT/addon"
cp -R "$SRC/." "$OUT/addon/"
cp "$HERE/instant.js" "$OUT/addon/instant.js"

M="$OUT/addon/manifest.json"
BASE_VERSION="$(plutil -extract version raw "$M")"
plutil -replace name -string "Instant blocking for ScreenZen (unofficial)" "$M"
plutil -replace version -string "$BASE_VERSION.100" "$M"
plutil -replace description -string "Blocks sites before they load. Needs the ScreenZen app. Not made by ScreenZen." "$M"
plutil -insert permissions -string webRequest -append "$M"
plutil -insert permissions -string webRequestBlocking -append "$M"
plutil -replace background.scripts -json '["background.js","instant.js"]' "$M"
plutil -replace browser_specific_settings -json '{"gecko":{"id":"screenzen-instant@unofficial","strict_min_version":"115.0"}}' "$M"

(cd "$OUT/addon" && zip -qr -X "$OUT/screenzen-instant.xpi" . -x '.*')
echo "Built $OUT/screenzen-instant.xpi (based on ScreenZen add-on $BASE_VERSION)"
