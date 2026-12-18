import { reglas } from '../lib/contrasena.js'

// Lista que se va marcando mientras se escribe la contraseña
export default function ReglasContrasena({ clave, email }) {
  return (
    <ul className="reglas" aria-label="Requisitos de la contraseña">
      {reglas(clave, email).map((r) => (
        <li key={r.texto} className={r.ok ? 'ok' : ''}>
          <span aria-hidden="true">{r.ok ? '✓' : '·'}</span> {r.texto}
          <span className="sr-only">{r.ok ? ' (cumplido)' : ' (falta)'}</span>
        </li>
      ))}
    </ul>
  )
}
