#!/usr/bin/env bash
set -euo pipefail

ANDROID_DIR="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$ANDROID_DIR/.." && pwd)"
BUILD="$ANDROID_DIR/build"
APP_SRC="$ANDROID_DIR/app/src/main"
SDK_DIR="${ANDROID_SDK_DIR:-$HOME/build/sdk}"
JAR="${ANDROID_JAR:-$SDK_DIR/android-34/android.jar}"
VERSION_CODE="${VERSION_CODE:-1}"
VERSION_NAME="${VERSION_NAME:-1.0.0}"
OUT="${1:-$ANDROID_DIR/build/alkoch-v$VERSION_NAME.apk}"
KEYSTORE="${ANDROID_KEYSTORE_PATH:-$ANDROID_DIR/release.keystore}"
KS_PASS="${ANDROID_KEYSTORE_PASSWORD:-alkoch123}"
KEY_ALIAS="${ANDROID_KEY_ALIAS:-alkoch}"
KEY_PASS="${ANDROID_KEY_PASSWORD:-$KS_PASS}"

log() { printf '\033[1;33m▸ %s\033[0m\n' "$*"; }
die() { printf '\033[1;31m✗ %s\033[0m\n' "$*" >&2; exit 1; }

for tool in aapt2 javac java apksigner keytool python3 zip dx npm; do
  command -v "$tool" >/dev/null 2>&1 || die "Alat tidak ditemukan: $tool"
done

[ -f "$JAR" ] || die "android.jar tidak ditemukan di $JAR"

log "Membangun web bundle (vite build)"
( cd "$ROOT" && npm run build )

log "Menyiapkan aset Android untuk $VERSION_NAME ($VERSION_CODE)"
rm -rf "$BUILD"
mkdir -p "$BUILD/res" "$BUILD/classes" "$BUILD/assets/www"
cp -R "$ROOT/dist/." "$BUILD/assets/www/"

sed 's|<manifest |<manifest package="id.alkoch.app" |' \
  "$APP_SRC/AndroidManifest.xml" > "$BUILD/AndroidManifest.xml"

log "Kompilasi resource (aapt2)"
aapt2 compile --dir "$APP_SRC/res" -o "$BUILD/res.zip"
aapt2 link -o "$BUILD/base.apk" \
  -I "$JAR" \
  --manifest "$BUILD/AndroidManifest.xml" \
  -R "$BUILD/res.zip" \
  -A "$BUILD/assets" \
  --min-sdk-version 24 \
  --target-sdk-version 34 \
  --version-code "$VERSION_CODE" \
  --version-name "$VERSION_NAME" \
  --auto-add-overlay

log "Kompilasi Java (javac)"
find "$APP_SRC/java" -name '*.java' > "$BUILD/sources.txt"
javac -source 8 -target 8 -Xlint:-options \
  -bootclasspath "$JAR" \
  -d "$BUILD/classes" \
  @"$BUILD/sources.txt"

log "Membuat classes.dex (dx)"
dx --dex --min-sdk-version=24 --output="$BUILD/classes.dex" "$BUILD/classes"
( cd "$BUILD" && zip -q base.apk classes.dex )

log "Menyelaraskan APK"
python3 "$ANDROID_DIR/tools/zipalign.py" "$BUILD/base.apk" "$BUILD/aligned.apk"

if [ ! -f "$KEYSTORE" ]; then
  log "Membuat keystore rilis baru"
  keytool -genkeypair -v \
    -keystore "$KEYSTORE" \
    -alias "$KEY_ALIAS" \
    -storepass "$KS_PASS" -keypass "$KEY_PASS" \
    -keyalg RSA -keysize 2048 -validity 10000 \
    -dname "CN=alkoch, OU=Chess AI Coach, O=alkoch, L=Jakarta, C=ID" >/dev/null 2>&1
fi

log "Menandatangani APK"
mkdir -p "$(dirname "$OUT")"
apksigner sign \
  --ks "$KEYSTORE" \
  --ks-pass "pass:$KS_PASS" \
  --key-pass "pass:$KEY_PASS" \
  --ks-key-alias "$KEY_ALIAS" \
  --min-sdk-version 24 \
  --v1-signing-enabled true \
  --v2-signing-enabled true \
  --v3-signing-enabled true \
  --out "$OUT" \
  "$BUILD/aligned.apk"

apksigner verify --print-certs "$OUT" | sed -n '1,4p'
rm -rf "$BUILD/base.apk" "$BUILD/aligned.apk"
log "Selesai: $OUT ($(du -h "$OUT" | cut -f1))"
