#!/usr/bin/env bash
# Monta o app só com as ferramentas do Android, sem baixar biblioteca nenhuma.
# Saem dois: fio.apk (o de verdade, assinado com a chave guardada no GitHub) e fio-prova.apk (só pra testar aqui).
set -euo pipefail; cd "$(dirname "$0")"
SDK="${ANDROID_HOME:-$ANDROID_SDK_ROOT}"
BT="$SDK/build-tools/$(ls "$SDK/build-tools" | grep -E '^[0-9.]+$' | sort -V | tail -1)"
PL="$SDK/platforms/$(ls "$SDK/platforms" | grep -E '^android-[0-9]+(\.[0-9]+)?$' | sort -V | tail -1)/android.jar"
echo "ferramentas: $BT"; echo "plataforma: $PL"; N="${1:-1}"
rm -rf sai && mkdir -p sai/gen sai/classes sai/dex
"$BT/aapt2" compile --dir res -o sai/res.zip
liga() { "$BT/aapt2" link -I "$PL" --manifest AndroidManifest.xml --java sai/gen --min-sdk-version 26 --target-sdk-version 36 --version-code "$N" --version-name "1.$N" "$@" sai/res.zip; }
liga -o sai/fio.apk; liga --debug-mode -o sai/prova.apk
javac -encoding UTF-8 -source 17 -target 17 -Xlint:-options -classpath "$PL" -d sai/classes $(find src sai/gen -name '*.java')
"$BT/d8" --release --min-api 26 --lib "$PL" --output sai/dex $(find sai/classes -name '*.class')
keytool -genkeypair -keystore sai/prova.p12 -storetype PKCS12 -storepass android -alias fio -keyalg EC -groupname secp256r1 -validity 30 -dname "CN=prova" 2>/dev/null
pronto() { (cd sai/dex && zip -q "../$1.apk" classes.dex); "$BT/zipalign" -P 16 -f 4 "sai/$1.apk" "sai/$1-a.apk"; "$BT/apksigner" sign --ks "$2" --ks-key-alias fio --ks-pass "pass:$3" --out "$4" "sai/$1-a.apk"; "$BT/apksigner" verify --print-certs "$4" | grep -i "SHA-256" | head -1; }
pronto prova sai/prova.p12 android ../fio-prova.apk
if [ -n "${CHAVE_FIO:-}" ]; then printf '%s' "$CHAVE_FIO" | tr -d ' \r\n' | base64 -d > sai/fio.p12 && pronto fio sai/fio.p12 fio-da-meada ../fio.apk && echo "CHAVE OK"; rm -f sai/fio.p12; else echo "SEM CHAVE: só o de prova"; fi
"$BT/aapt2" dump badging ../fio-prova.apk | grep -E "package|sdk|permission"; ls -la ../*.apk
