import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '../auth/AuthProvider.jsx'
import { activarNativo, avisoDePruebaNativo, pedirHoraExacta } from '../lib/avisosNativos.js'
import { avisarCambioAvisos, useEstadoAvisos } from '../lib/useEstadoAvisos.js'
import { esNativo } from '../lib/plataforma.js'
import { activarAvisos, avisoDePrueba, desactivarAvisos } from '../lib/push.js'
import { supabase } from '../lib/supabase.js'
import CambiarContrasena from '../components/CambiarContrasena.jsx'
import Hoja from '../components/Hoja.jsx'
import Toast from '../components/Toast.jsx'
import { getTheme, guardarTemaEnCuenta, setTheme } from '../lib/theme.js'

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
  const { session, nombre: nombreCtx, setNombre: setNombreCtx } = useAuth()
  const [tema, setTemaLocal] = useState(getTheme())
  const { avisos, setAvisos, exacta } = useEstadoAvisos()
  const [ocupado, setOcupado] = useState(false)
  const [hojaClave, setHojaClave] = useState(false)
  const [toast, setToast] = useState('')
  const cerrarToast = useCallback(() => setToast(''), [])
  const [nombre, setNombre] = useState('')
  const [nombreGuardado, setNombreGuardado] = useState('')
  const [estadoNombre, setEstadoNombre] = useState('')

  useEffect(() => {
    setNombre(nombreCtx)
    setNombreGuardado(nombreCtx)
  }, [nombreCtx])

  async function guardarNombre(e) {
    e.preventDefault()
    setEstadoNombre('Guardando…')
    const limpio = nombre.trim() || null
    const { error } = await supabase.from('profiles').upsert({ id: session.user.id, name: limpio, updated_at: new Date().toISOString() })
    if (error) return setEstadoNombre(error.message?.includes('profiles') ? 'Falta actualizar la base de datos (0007_familia.sql).' : 'No se guardó. Intenta otra vez.')
    setNombreGuardado(limpio ?? '')
    setNombreCtx(limpio ?? '')
    setEstadoNombre('Guardado')
  }
  const [error, setError] = useState('')

  function cambiarTema(e) {
    setTemaLocal(e.target.value)
    setTheme(e.target.value)
    guardarTemaEnCuenta(e.target.value).then((ok) => ok || setToast('El tema quedó en este equipo, pero no se pudo guardar en tu cuenta.'))
  }

  // Si llega el tema guardado en la cuenta después de abrir Ajustes
  useEffect(() => {
    const leer = () => setTemaLocal(getTheme())
    window.addEventListener('tema-cambio', leer)
    return () => window.removeEventListener('tema-cambio', leer)
  }, [])

  async function alternarAvisos() {
    setOcupado(true)
    setError('')
    try {
      if (esNativo) setAvisos(await activarNativo())
      else setAvisos(avisos === 'activo' ? await desactivarAvisos() : await activarAvisos())
      avisarCambioAvisos()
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
            <div className="row-title">Contraseña</div>
            <div className="muted">Cámbiala si es corta o la compartiste</div>
          </div>
          <button className="btn btn-chico btn-ghost" onClick={() => setHojaClave(true)}>Cambiar</button>
        </li>
        <li>
          <form className="row" onSubmit={guardarNombre}>
            <div className="row-body">
              <label htmlFor="mi-nombre" className="row-title">Tu nombre</label>
              <div className="muted">{estadoNombre || 'Así te ven quienes cuidan contigo'}</div>
            </div>
            <input id="mi-nombre" className="input input-chico" maxLength={40} placeholder="Ana" value={nombre} onChange={(e) => { setNombre(e.target.value); setEstadoNombre('') }} />
            {nombre.trim() !== nombreGuardado && <button className="btn btn-chico">Guardar</button>}
          </form>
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
            <button className="btn btn-chico" onClick={() => pedirHoraExacta().catch(() => {})}>Permitir</button>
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

      <Hoja abierta={hojaClave} titulo="Cambiar contraseña" onCerrar={() => setHojaClave(false)}>
        <CambiarContrasena email={session?.user.email ?? ''} onListo={(m) => { setHojaClave(false); setToast(m) }} />
      </Hoja>
      <Toast mensaje={toast} onCerrar={cerrarToast} />
    </>
  )
}
