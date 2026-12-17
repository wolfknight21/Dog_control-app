#!/usr/bin/env bash
# Notas de una versión del APK: los commits que cambian la app entre la versión anterior y esta.
# Los de README, CHANGELOG, SQL o flujos de GitHub no cuentan: no cambian lo que trae el APK.
# Uso: notas.sh <anterior|""> <actual>            -> lista de cambios en Markdown
#      notas.sh --titulo <anterior|""> <actual>   -> título corto de la versión
set -euo pipefail
modo=notas
if [ "${1:-}" = "--titulo" ]; then modo=titulo; shift; fi
desde="${1:-}"
hasta="$2"
rango="$hasta"
[ -n "$desde" ] && rango="$desde..$hasta"
APP=(src public android index.html package.json package-lock.json vite.config.js capacitor.config.json)
commits=$(git log --reverse --no-merges --format='%H' "$rango" -- "${APP[@]}")

if [ "$modo" = titulo ]; then
  ultimo=$(echo "$commits" | tail -1)
  if [ -n "$ultimo" ]; then git log -1 --format='%s' "$ultimo" | cut -c1-70; else echo "Sin cambios en la app"; fi
  exit 0
fi

echo "### Qué cambió"
echo
if [ -z "$commits" ]; then
  echo "Sin cambios en la app respecto a la versión anterior."
  exit 0
fi
for c in $commits; do
  echo "- **$(git log -1 --format='%s' "$c")**"
  git log -1 --format='%b' "$c" \
    | grep -v -E '^(Co-Authored-By|Claude-Session):' \
    | sed -e '/^[[:space:]]*$/d' -e 's/^- /  - /' -e 's/^\([^ ]\)/  \1/' || true
done
