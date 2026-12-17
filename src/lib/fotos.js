import { supabase } from './supabase.js'

const BUCKET = 'mascotas'
const LADO = 640

// Diario: sin recortar, lado mayor a 1280px, para que se vea bien lo que se fotografió
export async function comprimirEntera(archivo, max = 1280) {
  const bitmap = await createImageBitmap(archivo)
  const k = Math.min(1, max / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * k)
  canvas.height = Math.round(bitmap.height * k)
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close?.()
  return new Promise((ok, mal) =>
    canvas.toBlob((b) => (b ? ok(b) : mal(new Error('No se pudo procesar la imagen'))), 'image/webp', 0.82),
  )
}

export async function subirFotoDiario(petId, archivo) {
  const { data: u } = await supabase.auth.getUser()
  const blob = await comprimirEntera(archivo)
  const ruta = `${u.user.id}/diario-${petId}-${Date.now()}.webp`
  const { error } = await supabase.storage.from(BUCKET).upload(ruta, blob, { contentType: 'image/webp' })
  if (error) throw error
  return ruta
}

export async function borrarFotos(rutas) {
  const lista = rutas.filter(Boolean)
  if (lista.length) await supabase.storage.from(BUCKET).remove(lista)
}

// Recorta al centro en cuadrado y la baja a 640px en webp, para que pese poco.
export async function comprimir(archivo) {
  const bitmap = await createImageBitmap(archivo)
  const lado = Math.min(bitmap.width, bitmap.height)
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = Math.min(LADO, lado)
  const ctx = canvas.getContext('2d')
  ctx.drawImage(
    bitmap,
    (bitmap.width - lado) / 2,
    (bitmap.height - lado) / 2,
    lado,
    lado,
    0,
    0,
    canvas.width,
    canvas.height,
  )
  bitmap.close?.()
  return new Promise((ok, mal) =>
    canvas.toBlob((b) => (b ? ok(b) : mal(new Error('No se pudo procesar la imagen'))), 'image/webp', 0.85),
  )
}

export async function subirFoto(petId, archivo) {
  const { data: u } = await supabase.auth.getUser()
  const blob = await comprimir(archivo)
  const ruta = `${u.user.id}/${petId}-${Date.now()}.webp`
  const { error } = await supabase.storage.from(BUCKET).upload(ruta, blob, { contentType: 'image/webp' })
  if (error) throw error
  return ruta
}

export async function borrarFoto(ruta) {
  if (!ruta) return
  await supabase.storage.from(BUCKET).remove([ruta])
}

const cache = new Map()
export async function urlFoto(ruta) {
  if (!ruta) return null
  const guardada = cache.get(ruta)
  if (guardada && guardada.vence > Date.now()) return guardada.url
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(ruta, 3600)
  if (error) return null
  cache.set(ruta, { url: data.signedUrl, vence: Date.now() + 3500 * 1000 })
  return data.signedUrl
}
