#!/usr/bin/env bash
# Rehace CHANGELOG.md y la sección "Historial de cambios" del README a partir de las etiquetas apk-N.
# Solo cuenta los cambios a la app (ver notas.sh). Se corre solo después de publicar cada APK.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
REPO=https://github.com/wolfknight21/Dog_control-app
tags=$(git tag -l 'apk-*' --sort=version:refname)

changelog=$(mktemp); resumen=$(mktemp)
ant=""
bloques=()
for tag in $tags; do
  fecha=$(git log -1 --format='%cd' --date=format:'%d/%m/%Y' "$tag")
  cuerpo=$(bash .github/scripts/notas.sh "$ant" "$tag" | sed '1,2d')
  bloques=("## [$tag]($REPO/releases/tag/$tag) · $fecha"$'\n\n'"$cuerpo"$'\n' "${bloques[@]}")
  # En el README solo las versiones con cambios, una línea por cambio
  titulos=$(echo "$cuerpo" | grep '^- \*\*' | sed 's/^- \*\*\(.*\)\*\*$/\1/' | paste -sd ';' - | sed 's/;/; /g' || true)
  if [ -n "$titulos" ]; then
    printf -- '- **[%s](%s/releases/tag/%s)** · %s: %s\n' "$tag" "$REPO" "$tag" "$fecha" "$titulos" | cat - "$resumen" > "$resumen.n" && mv "$resumen.n" "$resumen"
  fi
  ant=$tag
done

{
  echo "# Versiones del APK"
  echo
  echo "Qué cambió en la app en cada versión. Solo cuentan los cambios a la app: los del README, la base de datos (SQL) o GitHub no generan un APK nuevo."
  echo
  echo "Todas las versiones están en [Releases]($REPO/releases). La más nueva siempre está en [este enlace]($REPO/releases/latest/download/control-mascotas.apk)."
  echo
  printf '%s\n' "${bloques[@]}"
} > "$changelog"
mv "$changelog" CHANGELOG.md

# Reemplaza lo que hay entre las marcas del README
python3 - "$resumen" <<'PY'
import sys, re
lista = open(sys.argv[1]).read().strip()
p = 'README.md'
s = open(p).read()
nuevo = ("<!-- historial:inicio -->\n"
         "Cada versión del APK y qué cambió en la app (lo más nuevo arriba). El detalle de cada una está en [CHANGELOG.md](CHANGELOG.md) y en [Releases](https://github.com/wolfknight21/Dog_control-app/releases).\n\n"
         + lista + "\n<!-- historial:fin -->")
s = re.sub(r"<!-- historial:inicio -->.*?<!-- historial:fin -->", lambda m: nuevo, s, flags=re.S)
open(p, 'w').write(s)
PY
