#!/usr/bin/env bash
# Notas de una versión del APK: los commits entre la versión anterior y esta.
# Uso: notas.sh <commit-anterior|""> <commit-actual>
set -euo pipefail
desde="${1:-}"
hasta="$2"
rango="$hasta"
[ -n "$desde" ] && rango="$desde..$hasta"

echo "### Qué cambió"
echo
git log --reverse --no-merges --format='%H' "$rango" | while read -r c; do
  titulo=$(git log -1 --format='%s' "$c")
  echo "- **$titulo**"
  # Cuerpo del commit sin las líneas de firma
  git log -1 --format='%b' "$c" \
    | grep -v -E '^(Co-Authored-By|Claude-Session):' \
    | sed -e '/^[[:space:]]*$/d' -e 's/^- /  - /' -e 's/^\([^ ]\)/  \1/'
done
