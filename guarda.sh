#!/usr/bin/env bash
# Guarda o que a montagem e a prova mostraram num canto próprio, pra dar pra olhar depois.
set -e; git config --global user.name fio; git config --global user.email fio@users.noreply.github.com
rm -rf /tmp/p; mkdir -p /tmp/p; cp -r provas /tmp/p/; cd /tmp/p; git init -q -b x; git add -A; git commit -qm "provas $1"
git push -qf "https://x-access-token:$2@github.com/$3.git" "x:refs/heads/android-provas-$1"
