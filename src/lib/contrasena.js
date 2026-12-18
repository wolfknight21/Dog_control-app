// Reglas de contraseña. Las mismas se configuran en Supabase para que el servidor también las exija.
const COMUNES = ['contrasena', 'contraseña', 'password', 'qwerty', '123456', 'abc123', 'mascota', 'perro', 'admin', 'iloveyou']

export const MINIMO = 10

export function reglas(clave, email = '') {
  const usuario = email.split('@')[0]?.toLowerCase() ?? ''
  const baja = clave.toLowerCase()
  return [
    { ok: clave.length >= MINIMO, texto: `Al menos ${MINIMO} caracteres` },
    { ok: /[a-zñ]/.test(clave) && /[A-ZÑ]/.test(clave), texto: 'Mayúsculas y minúsculas' },
    { ok: /\d/.test(clave), texto: 'Al menos un número' },
    { ok: /[^A-Za-zÑñ0-9]/.test(clave), texto: 'Al menos un símbolo, como ! ? # $ % .' },
    {
      ok: clave.length > 0 && !COMUNES.some((c) => baja.includes(c)) && !(usuario.length >= 4 && baja.includes(usuario)),
      texto: 'Que no sea fácil de adivinar (ni tu correo ni palabras como "contraseña")',
    },
  ]
}

export function esFuerte(clave, email) {
  return reglas(clave, email).every((r) => r.ok)
}
