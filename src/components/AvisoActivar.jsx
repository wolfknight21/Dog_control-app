import { useEffect, useState } from 'react'
import { activarNativo, estadoNativo } from '../lib/avisosNativos.js'
import { abrirAjustesAvisos } from '../lib/impresion.js'
import { esNativo } from '../lib/plataforma.js'
import { activarAvisos, estadoAvisos } from '../lib/push.js'
import { Campana } from './Iconos.jsx'

// Tarjeta que aparece mientras los avisos estén apagados en este dispositivo.
export default function AvisoActivar() {
  const [estado, setEstado] = useState(null)
  const [ocupado, setOcupado] = useState(false)

  useEffect(() => {
    const leer = esNativo ? estadoNativo : estadoAvisos
    leer().then(setEstado)
  }, [])

  // En la web, si los avisos aún no están configurados o el navegador no los admite, no molestamos
  if (estado !== 'inactivo' && estado !== 'bloqueado') return null

  async function activar() {
    setOcupado(true)
    try {
      setEstado(esNativo ? await activarNativo() : await activarAvisos())
    } catch {
      /* se queda la tarjeta */
    }
    setOcupado(false)
  }

  return (
    <div className="aviso-activar" role="status">
      <span className="badge badge-rosa"><Campana /></span>
      <div className="row-body">
        <span className="row-title">{estado === 'bloqueado' ? 'Los avisos están bloqueados' : 'Activa los avisos'}</span>
        <span className="muted">
          {estado === 'bloqueado'
            ? 'Sin ellos no te llegan los recordatorios. Actívalos en los ajustes del teléfono > Apps > Control de mascotas > Notificaciones.'
            : 'Sin ellos no te llegan los recordatorios de vacunas, comidas, agua y baños.'}
        </span>
      </div>
      {estado === 'inactivo' && (
        <button className="btn btn-chico" disabled={ocupado} onClick={activar}>Activar</button>
      )}
      {estado === 'bloqueado' && esNativo && (
        <button className="btn btn-chico" onClick={() => abrirAjustesAvisos().catch(() => {})}>Ajustes</button>
      )}
    </div>
  )
}
