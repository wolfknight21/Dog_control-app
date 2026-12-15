// Dirección pública de la web (GitHub Pages). El APK la usa para el enlace del correo.
export const WEB_PUBLICA = 'https://wolfknight21.github.io/Dog_control-app/'

export function urlConfirmacion(esNativo) {
  const base = esNativo ? WEB_PUBLICA : window.location.origin + import.meta.env.BASE_URL
  return base + 'cuenta-confirmada'
}
