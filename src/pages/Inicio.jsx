import { useCallback, useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { nombreVisible, useAuth } from '../auth/AuthProvider.jsx'
import Avatar from '../components/Avatar.jsx'
import AvisoActivar from '../components/AvisoActivar.jsx'
import Hoja from '../components/Hoja.jsx'
import { Flecha } from '../components/Iconos.jsx'
import Toast from '../components/Toast.jsx'
import { sincronizarAvisos } from '../lib/avisosNativos.js'
import { aceptarInvitacion } from '../lib/familia.js'
import { edad } from '../lib/fechas.js'
import { supabase } from '../lib/supabase.js'
import { CLAVE_INVITACION } from './Unirse.jsx'

export default function Inicio() {
  const { session, nombre } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [mascotas, setMascotas] = useState(null)
  const [error, setError] = useState('')
  const [hoja, setHoja] = useState(false)
  const [codigo, setCodigo] = useState('')
  const [uniendo, setUniendo] = useState(false)
  const [errorCodigo, setErrorCodigo] = useState('')
  const [toast, setToast] = useState(location.state?.aviso ?? '')
  const cerrarToast = useCallback(() => setToast(''), [])

  useEffect(() => {
    // Llegó con un enlace de invitación antes de entrar
    const pendiente = localStorage.getItem(CLAVE_INVITACION)
    if (pendiente) {
      navigate(`/unirse/${pendiente}`, { replace: true })
      return
    }
    supabase
      .from('pets')
      .select('id, name, breed, birth_date, photo_path, owner_id')
      .order('created_at')
      .then(({ data, error }) => {
        if (error) setError('No pudimos traer tus mascotas. ¿Ya corriste el SQL de Supabase?')
        setMascotas(data ?? [])
      })
  }, [navigate])

  async function unirme(e) {
    e.preventDefault()
    setUniendo(true)
    setErrorCodigo('')
    try {
      const petId = await aceptarInvitacion(codigo)
      sincronizarAvisos()
      navigate(`/mascotas/${petId}`, { state: { aviso: 'Listo, ya puedes cuidarlo' } })
    } catch (err) {
      setErrorCodigo(err.message)
      setUniendo(false)
    }
  }

  return (
    <>
      <header className="topbar">
        <div className="saludo">
          <Link to="/ajustes" className="usuario" title={session?.user.email}>
            <span className="usuario-inicial" aria-hidden="true">{nombreVisible(nombre, session).slice(0, 1).toUpperCase()}</span>
            Hola, {nombreVisible(nombre, session)}
          </Link>
          <h1>Tus mascotas</h1>
        </div>
        <Link to="/mascotas/nueva" className="btn btn-chico">+ Agregar</Link>
      </header>

      {error && <p className="notice notice-error" role="alert">{error}</p>}

      <AvisoActivar />

      {mascotas === null ? (
        <p className="muted">Cargando…</p>
      ) : mascotas.length === 0 ? (
        <div className="vacio stack">
          <p>Aún no tienes mascotas registradas.</p>
          <Link to="/mascotas/nueva" className="btn">Crear el primer perfil</Link>
        </div>
      ) : (
        <ul className="list lista-mascotas">
          {mascotas.map((m) => (
            <li key={m.id}>
              <Link to={`/mascotas/${m.id}`} className="row">
                <Avatar ruta={m.photo_path} nombre={m.name} tam={48} />
                <span className="row-body">
                  <span className="row-title">{m.name}</span>
                  <span className="muted">
                    {[m.owner_id !== session?.user.id && 'Lo cuidas', m.breed, edad(m.birth_date)].filter(Boolean).join(' · ') || 'Sin datos todavía'}
                  </span>
                </span>
                <Flecha />
              </Link>
            </li>
          ))}
        </ul>
      )}

      <button className="btn-texto" style={{ alignSelf: 'flex-start' }} onClick={() => setHoja(true)}>Tengo un código de invitación</button>

      <Hoja abierta={hoja} titulo="Unirme con un código" onCerrar={() => setHoja(false)}>
        <form className="stack" onSubmit={unirme}>
          <div className="field">
            <label htmlFor="codigo">Código</label>
            <input
              id="codigo"
              className="input codigo-input"
              required
              autoCapitalize="characters"
              autoComplete="off"
              placeholder="ABCD-2345"
              value={codigo}
              onChange={(e) => setCodigo(e.target.value.toUpperCase())}
            />
          </div>
          {errorCodigo && <p className="notice notice-error" role="alert">{errorCodigo}</p>}
          <button className="btn" disabled={uniendo}>{uniendo ? 'Uniéndote…' : 'Unirme'}</button>
          <span className="muted">Te lo pasa el dueño de la mascota desde "Quién cuida a…" en su perfil.</span>
        </form>
      </Hoja>

      <Toast mensaje={toast} onCerrar={cerrarToast} />
    </>
  )
}
