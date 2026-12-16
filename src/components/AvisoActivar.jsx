import { useState } from 'react'
import { activarNativo } from '../lib/avisosNativos.js'
import { avisarCambioAvisos, useEstadoAvisos } from '../lib/useEstadoAvisos.js'
import { abrirAjustesAvisos } from '../lib/impresion.js'
import { esNativo } from '../lib/plataforma.js'
import { activarAvisos } from '../lib/push.js'
import { Campana } from './Iconos.jsx'

// Tarjeta que aparece mientras los avisos estén apagados en este dispositivo.
export default function AvisoActivar() {
  const { avisos: estado, setAvisos: setEstado } = useEstadoAvisos()
  const [ocupado, setOcupado] = useState(false)

  // En la web, si los avisos aún no están configurados o el navegador no los admite, no molestamos
  if (estado !== 'inactivo' && estado !== 'bloqueado') return null

  async function activar() {
    setOcupado(true)
    try {
      setEstado(esNativo ? await activarNativo() : await activarAvisos())
      avisarCambioAvisos()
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
