/* Service worker: caché de la app y avisos push */
import { clientsClaim } from 'workbox-core'
import { cleanupOutdatedCaches, createHandlerBoundToURL, precacheAndRoute } from 'workbox-precaching'
import { NavigationRoute, registerRoute } from 'workbox-routing'

self.skipWaiting()
clientsClaim()
cleanupOutdatedCaches()
precacheAndRoute(self.__WB_MANIFEST)

// Cualquier ruta de la app abre index.html (SPA), también sin conexión.
if (import.meta.env.PROD) {
  registerRoute(new NavigationRoute(createHandlerBoundToURL('index.html')))
}

self.addEventListener('push', (event) => {
  let datos = {}
  try {
    datos = event.data ? event.data.json() : {}
  } catch {
    datos = { body: event.data?.text() }
  }
  const titulo = datos.title || 'Control de mascotas'
  event.waitUntil(
    self.registration.showNotification(titulo, {
      body: datos.body || '',
      icon: '/icons/icon-192.png',
      badge: '/icons/badge-96.png',
      tag: datos.tag,
      renotify: Boolean(datos.tag),
      data: { url: datos.url || '/' },
    }),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const destino = new URL(event.notification.data?.url || '/', self.location.origin).href
  event.waitUntil(
    (async () => {
      const ventanas = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      for (const v of ventanas) {
        if (v.url.startsWith(self.location.origin)) {
          await v.focus()
          return v.navigate(destino)
        }
      }
      return self.clients.openWindow(destino)
    })(),
  )
})
