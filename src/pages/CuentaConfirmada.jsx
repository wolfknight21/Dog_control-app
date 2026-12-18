import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/AuthProvider.jsx'

// Aquí llega el enlace del correo de confirmación.
export default function CuentaConfirmada() {
  const { session } = useAuth()
  const [guardado] = useState(() => sessionStorage.getItem('llegada-confirmacion') || '')
  useEffect(() => sessionStorage.removeItem('llegada-confirmacion'), [])
  const hash = new URLSearchParams(window.location.hash.slice(1))
  const query = new URLSearchParams(window.location.search)
  const error = hash.get('error_description') || query.get('error_description') || new URLSearchParams(guardado.replace(/^[#?]/, '').replace('?', '&')).get('error_description')

  return (
    <main className="app" style={{ justifyContent: 'center', textAlign: 'center' }}>
      <div className="stack" style={{ alignItems: 'center' }}>
        <span className={`sello-confirmado${error ? ' sello-error' : ''}`} aria-hidden="true">{error ? '!' : '✓'}</span>
        <span className="label-caps">Control de mascotas</span>
        {error ? (
          <>
            <h1>Este enlace ya no sirve</h1>
            <p className="muted">Puede que ya lo hayas usado o que haya vencido. Si tu cuenta ya está confirmada, solo entra con tu correo y contraseña.</p>
          </>
        ) : (
          <>
            <h1>¡Creaste tu cuenta exitosamente!</h1>
            <p className="muted">Tu correo quedó confirmado. Ya puedes registrar a tu mascota y llevar sus vacunas, baños, comidas y agua.</p>
            <p className="muted">Si estabas en la app del teléfono, vuelve a ella y entra con tu correo y contraseña.</p>
          </>
        )}
      </div>
      <Link to={session ? '/' : '/entrar'} className="btn">{session ? 'Ir a mis mascotas' : 'Entrar'}</Link>
    </main>
  )
}
