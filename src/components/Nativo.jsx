import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { App as CapApp } from '@capacitor/app'
import { LocalNotifications } from '@capacitor/local-notifications'
import { useAuth } from '../auth/AuthProvider.jsx'
import { activarNativo, cancelarTodos, estadoNativo, sincronizarAvisos } from '../lib/avisosNativos.js'
import { esNativo } from '../lib/plataforma.js'
import PedirAvisos from './PedirAvisos.jsx'

// Solo hace algo dentro del APK: botón atrás, toques en avisos y reprogramación.
export default function Nativo() {
  const navigate = useNavigate()
  const { session } = useAuth()

  useEffect(() => {
    if (!esNativo) return
    const subs = [
      CapApp.addListener('backButton', ({ canGoBack }) => (canGoBack ? window.history.back() : CapApp.exitApp())),
      LocalNotifications.addListener('localNotificationActionPerformed', (a) => navigate(a.notification.extra?.url || '/')),
      CapApp.addListener('appStateChange', ({ isActive }) => isActive && sincronizarAvisos()),
    ]
    return () => subs.forEach((p) => p.then((s) => s.remove()))
  }, [navigate])

  useEffect(() => {
    if (!esNativo) return
    if (!session) {
      cancelarTodos()
      return
    }
    // La primera vez que se entra, pedimos el permiso de avisos de una vez
    estadoNativo().then((e) => {
      if (e === 'inactivo' && !localStorage.getItem('avisos-preguntado')) {
        localStorage.setItem('avisos-preguntado', '1')
        activarNativo()
      } else {
        sincronizarAvisos()
      }
    })
  }, [session])

  return esNativo && session ? <PedirAvisos /> : null
}
