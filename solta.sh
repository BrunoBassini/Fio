#!/usr/bin/env bash
# Põe o app na página de baixar. "solta" é pra versão com o mesmo código que já passou na prova.
set -e; [ -f fio.apk ] || { echo "sem a chave, não solto"; exit 1; }
gh release view app >/dev/null 2>&1 || gh release create app --target android --prerelease --title "fio · app do Android" --notes "O fio da meada no Android: as mesmas telas, e ele te chama com o celular bloqueado."
gh release upload app fio.apk --clobber
