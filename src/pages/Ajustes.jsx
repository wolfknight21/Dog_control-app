import { useEffect, useState } from 'react'
import { useAuth } from '../auth/AuthProvider.jsx'
import { activarNativo, avisoDePruebaNativo, estadoHoraExacta, estadoNativo, pedirHoraExacta } from '../lib/avisosNativos.js'
import { esNativo } from '../lib/plataforma.js'
import { activarAvisos, avisoDePrueba, desactivarAvisos, estadoAvisos } from '../lib/push.js'
import { supabase } from '../lib/supabase.js'
import { getTheme, setTheme } from '../lib/theme.js'

const TEXTO_ESTADO = {
  activo: esNativo ? 'Activados en este teléfono' : 'Activados en este dispositivo',
  inactivo: 'Apagados en este dispositivo',
  bloqueado: esNativo
    ? 'Están bloqueados. Actívalos en Ajustes del teléfono > Apps > Control de mascotas > Notificaciones.'
    : 'El navegador los tiene bloqueados. Actívalos desde los permisos del sitio.',
  'no-soportado': 'Este navegador no admite avisos. En iPhone, primero agrega la app a la pantalla de inicio.',
  'sin-configurar': 'Por ahora los avisos llegan en la app de Android. En la web los activaremos más adelante.',
}

export default function Ajustes() {
  const { session } = useAuth()
  const [tema, setTemaLocal] = useState(getTheme())
  const [avisos, setAvisos] = useState(null)
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState('')
  const [exacta, setExacta] = useState(null)

  useEffect(() => {
    const leerEstado = esNativo ? estadoNativo : estadoAvisos
    leerEstado().then(setAvisos)
    if (esNativo) estadoHoraExacta().then(setExacta)
  }, [])

  function cambiarTema(e) {
    setTemaLocal(e.target.value)
    setTheme(e.target.value)
  }

  async function alternarAvisos() {
    setOcupado(true)
    setError('')
    try {
      if (esNativo) setAvisos(await activarNativo())
      else setAvisos(avisos === 'activo' ? await desactivarAvisos() : await activarAvisos())
    } catch {
      setError('No pudimos activar los avisos. Intenta otra vez.')
    }
    setOcupado(false)
  }

  const puedeAlternar = esNativo ? avisos === 'inactivo' : avisos === 'activo' || avisos === 'inactivo'

  return (
    <>
      <h1>Ajustes</h1>
      <ul className="list">
        <li className="row">
          <div className="row-body">
            <div className="row-title">Cuenta</div>
            <div className="muted">{session?.user.email}</div>
          </div>
        </li>
        <li className="row">
          <div className="row-body">
            <div className="row-title">Avisos</div>
            <div className="muted">{avisos ? TEXTO_ESTADO[avisos] : 'Revisando…'}</div>
          </div>
          {puedeAlternar && (
            <button className={`btn btn-chico${avisos === 'activo' ? ' btn-ghost' : ''}`} disabled={ocupado} onClick={alternarAvisos}>
              {avisos === 'activo' ? 'Apagar' : 'Activar'}
            </button>
          )}
        </li>
        {esNativo && avisos === 'activo' && exacta && exacta !== 'granted' && (
          <li className="row">
            <div className="row-body">
              <div className="row-title">Hora exacta</div>
              <div className="muted">Sin este permiso Android puede atrasar los avisos unos minutos</div>
            </div>
            <button className="btn btn-chico" onClick={async () => setExacta(await pedirHoraExacta())}>Permitir</button>
          </li>
        )}
        {avisos === 'activo' && (
          <li className="row">
            <div className="row-body">
              <div className="row-title">Probar</div>
              <div className="muted">Te mandamos uno de prueba ahora mismo</div>
            </div>
            <button className="btn btn-chico btn-ghost" onClick={esNativo ? avisoDePruebaNativo : avisoDePrueba}>Probar</button>
          </li>
        )}
        <li className="row">
          <div className="row-body">
            <label htmlFor="tema" className="row-title">Tema</label>
          </div>
          <select id="tema" className="select-pill" value={tema} onChange={cambiarTema}>
            <option value="sistema">{esNativo ? 'Como el teléfono' : 'Como el equipo'}</option>
            <option value="claro">Claro</option>
            <option value="oscuro">Oscuro</option>
          </select>
        </li>
      </ul>
      {error && <p className="notice notice-error" role="alert">{error}</p>}
      <p className="muted">
        Te avisamos de vacunas y desparasitaciones 3 días antes y el mismo día a las 10:00, y de baños, comidas y agua a la hora que pusiste en cada rutina.
      </p>
      <button className="btn btn-ghost" onClick={() => supabase.auth.signOut()}>Cerrar sesión</button>
    </>
  )
}
