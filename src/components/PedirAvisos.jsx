import { useCallback, useEffect, useState } from 'react'
import { App as CapApp } from '@capacitor/app'
import { activarNativo, estadoNativo } from '../lib/avisosNativos.js'
import { abrirAjustesAvisos } from '../lib/impresion.js'
import Hoja from './Hoja.jsx'

const CLAVE = 'avisos-ultimo-recordatorio'
const CADA_MS = 60 * 60 * 1000 // como mucho una vez por hora al volver a la app

// Cada vez que se abre la app (o se vuelve a ella) con los avisos apagados, insiste.
export default function PedirAvisos() {
  const [estado, setEstado] = useState(null)
  const [abierta, setAbierta] = useState(false)

  const revisar = useCallback(async (forzar = false) => {
    const e = await estadoNativo()
    setEstado(e)
    if (e === 'activo') return setAbierta(false)
    const ultimo = Number(localStorage.getItem(CLAVE) || 0)
    if (forzar || Date.now() - ultimo > CADA_MS) {
      localStorage.setItem(CLAVE, String(Date.now()))
      setAbierta(true)
    }
  }, [])

  useEffect(() => {
    // Al abrir la app (en frío). La primera vez de todas ya se pidió el permiso del sistema.
    const t = setTimeout(() => {
      if (localStorage.getItem('avisos-preguntado')) revisar(true)
    }, 1500)
    const sub = CapApp.addListener('appStateChange', ({ isActive }) => isActive && revisar(false))
    return () => {
      clearTimeout(t)
      sub.then((s) => s.remove())
    }
  }, [revisar])

  async function activar() {
    if (estado === 'bloqueado') {
      await abrirAjustesAvisos().catch(() => {})
      setAbierta(false)
      return
    }
    const nuevo = await activarNativo()
    setEstado(nuevo)
    if (nuevo === 'activo') setAbierta(false)
  }

  return (
    <Hoja abierta={abierta} titulo="Los avisos están apagados" onCerrar={() => setAbierta(false)}>
      <div className="stack">
        <p>
          Sin avisos no te enteras cuando toca la comida, el agua, el baño, una vacuna o un recordatorio. Son la parte más importante de la app.
        </p>
        {estado === 'bloqueado' && (
          <p className="muted">Los bloqueaste antes, así que hay que activarlos desde los ajustes del teléfono. Te llevamos directo: activa <b>Mostrar notificaciones</b>.</p>
        )}
        <button className="btn" onClick={activar}>{estado === 'bloqueado' ? 'Abrir ajustes de avisos' : 'Activar avisos'}</button>
        <button className="btn btn-ghost" onClick={() => setAbierta(false)}>Ahora no</button>
      </div>
    </Hoja>
  )
}
