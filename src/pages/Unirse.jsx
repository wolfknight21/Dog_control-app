import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../auth/AuthProvider.jsx'
import { aceptarInvitacion, codigoBonito } from '../lib/familia.js'
import { sincronizarAvisos } from '../lib/avisosNativos.js'

export const CLAVE_INVITACION = 'invitacion-pendiente'

// /unirse/:codigo — llega desde el enlace que comparte el dueño
export default function Unirse() {
  const { codigo } = useParams()
  const { session, loading } = useAuth()
  const navigate = useNavigate()
  const [error, setError] = useState('')

  useEffect(() => {
    if (loading) return
    if (!session) {
      // Se usa al entrar o al crear la cuenta
      localStorage.setItem(CLAVE_INVITACION, codigo)
      return
    }
    aceptarInvitacion(codigo)
      .then((petId) => {
        localStorage.removeItem(CLAVE_INVITACION)
        sincronizarAvisos()
        navigate(`/mascotas/${petId}`, { replace: true, state: { aviso: 'Listo, ya puedes cuidarlo' } })
      })
      .catch((e) => {
        localStorage.removeItem(CLAVE_INVITACION)
        setError(e.message)
      })
  }, [codigo, session, loading, navigate])

  return (
    <main className="app app-angosta" style={{ justifyContent: 'center', textAlign: 'center' }}>
      <div className="stack" style={{ alignItems: 'center' }}>
        <span className="label-caps">Control de mascotas</span>
        <h1>Te invitaron a cuidar</h1>
        <span className="codigo">{codigoBonito(codigo)}</span>
        {error ? (
          <>
            <p className="notice notice-error" role="alert">{error}</p>
            <Link to="/" className="btn">Ir a mis mascotas</Link>
          </>
        ) : session ? (
          <p className="muted">Uniéndote…</p>
        ) : (
          <>
            <p className="muted">Entra o crea tu cuenta. Al terminar te unimos solo.</p>
            <Link to="/entrar" className="btn">Entrar o crear cuenta</Link>
          </>
        )}
      </div>
    </main>
  )
}
