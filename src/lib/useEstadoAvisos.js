// Estado de los avisos compartido por toda la app.
// Se vuelve a leer cuando alguien los activa, al volver a la app y al regresar de los ajustes del teléfono.
import { useCallback, useEffect, useState } from 'react'
import { App as CapApp } from '@capacitor/app'
import { estadoHoraExacta, estadoNativo } from './avisosNativos.js'
import { esNativo } from './plataforma.js'
import { estadoAvisos } from './push.js'

const EVENTO = 'avisos-cambio'

export function avisarCambioAvisos() {
  window.dispatchEvent(new Event(EVENTO))
}

export function useEstadoAvisos() {
  const [avisos, setAvisos] = useState(null)
  const [exacta, setExacta] = useState(null)

  const leer = useCallback(async () => {
    const e = await (esNativo ? estadoNativo() : estadoAvisos()).catch(() => null)
    setAvisos(e)
    if (esNativo) setExacta(await estadoHoraExacta())
    return e
  }, [])

  useEffect(() => {
    leer()
    window.addEventListener(EVENTO, leer)
    const alVolver = () => document.visibilityState === 'visible' && leer()
    document.addEventListener('visibilitychange', alVolver)
    const sub = esNativo ? CapApp.addListener('appStateChange', ({ isActive }) => isActive && leer()) : null
    return () => {
      window.removeEventListener(EVENTO, leer)
      document.removeEventListener('visibilitychange', alVolver)
      sub?.then((s) => s.remove())
    }
  }, [leer])

  return { avisos, setAvisos, exacta, setExacta, leer }
}
