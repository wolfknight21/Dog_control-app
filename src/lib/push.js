import { supabase } from './supabase.js'

const VAPID = import.meta.env.VITE_VAPID_PUBLIC_KEY

export const zonaHoraria = () => Intl.DateTimeFormat().resolvedOptions().timeZone

export function soportaPush() {
  return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
}

function aUint8(base64url) {
  const relleno = '='.repeat((4 - (base64url.length % 4)) % 4)
  const b64 = (base64url + relleno).replace(/-/g, '+').replace(/_/g, '/')
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))
}

async function registro() {
  return navigator.serviceWorker.ready
}

// 'activo' | 'inactivo' | 'bloqueado' | 'no-soportado' | 'sin-configurar'
export async function estadoAvisos() {
  if (!soportaPush()) return 'no-soportado'
  if (!VAPID) return 'sin-configurar'
  if (Notification.permission === 'denied') return 'bloqueado'
  const reg = await registro()
  const sub = await reg.pushManager.getSubscription()
  return sub && Notification.permission === 'granted' ? 'activo' : 'inactivo'
}

export async function activarAvisos() {
  const permiso = await Notification.requestPermission()
  if (permiso !== 'granted') return permiso === 'denied' ? 'bloqueado' : 'inactivo'
  const reg = await registro()
  let sub = await reg.pushManager.getSubscription()
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: aUint8(VAPID) })
  const json = sub.toJSON()
  const { error } = await supabase.from('push_subscriptions').upsert(
    { platform: 'web', endpoint: json.endpoint, p256dh: json.keys.p256dh, auth: json.keys.auth, tz: zonaHoraria() },
    { onConflict: 'endpoint' },
  )
  if (error) throw error
  return 'activo'
}

export async function desactivarAvisos() {
  const reg = await registro()
  const sub = await reg.pushManager.getSubscription()
  if (sub) {
    await supabase.from('push_subscriptions').delete().eq('endpoint', sub.endpoint)
    await sub.unsubscribe()
  }
  return 'inactivo'
}

// Aviso local, para comprobar que el teléfono los muestra.
export async function avisoDePrueba() {
  const reg = await registro()
  await reg.showNotification('Así se verán tus avisos', {
    body: 'Cuando le toque algo a tu mascota te llegará uno como este.',
    icon: import.meta.env.BASE_URL + 'icons/icon-192.png',
    badge: import.meta.env.BASE_URL + 'icons/badge-96.png',
    data: { url: '/' },
  })
}
