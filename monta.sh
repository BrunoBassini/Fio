#!/usr/bin/env bash
# Monta o APK só com as ferramentas do Android, sem baixar biblioteca nenhuma.
set -euo pipefail
SDK="${ANDROID_HOME:-$ANDROID_SDK_ROOT}"
BT="$SDK/build-tools/$(ls "$SDK/build-tools" | grep -E '^[0-9.]+$' | sort -V | tail -1)"
PL="$SDK/platforms/$(ls "$SDK/platforms" | grep -E '^android-[0-9]+(\.[0-9]+)?$' | sort -V | tail -1)/android.jar"
echo "ferramentas: $BT"; echo "plataforma: $PL"
rm -rf sai && mkdir -p sai/gen sai/classes sai/dex chave
"$BT/aapt2" compile --dir res -o sai/res.zip
"$BT/aapt2" link -I "$PL" --manifest AndroidManifest.xml --java sai/gen --min-sdk-version 26 --target-sdk-version 36 --version-code "${1:-1}" --version-name "teste ${1:-1}" -o sai/base.apk sai/res.zip
javac -encoding UTF-8 -source 17 -target 17 -Xlint:-options -classpath "$PL" -d sai/classes $(find src sai/gen -name '*.java')
"$BT/d8" --release --min-api 26 --lib "$PL" --output sai/dex $(find sai/classes -name '*.class')
(cd sai/dex && zip -q ../base.apk classes.dex)
"$BT/zipalign" -P 16 -f 4 sai/base.apk sai/alinhado.apk
[ -f chave/teste.jks ] || keytool -genkeypair -keystore chave/teste.jks -storepass android -keypass android -alias teste -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=fio teste" 2>/dev/null
"$BT/apksigner" sign --ks chave/teste.jks --ks-pass pass:android --out fio-teste.apk sai/alinhado.apk
"$BT/apksigner" verify --verbose fio-teste.apk | head -5
"$BT/aapt2" dump badging fio-teste.apk | grep -E "package|sdk|permission" ; ls -la fio-teste.apk
