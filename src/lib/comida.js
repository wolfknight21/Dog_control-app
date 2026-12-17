// Cuánto queda del saco de comida, a partir de la cantidad y las horas de la rutina.
import { aFecha, aISO, sumarDias } from './fechas.js'

// "250 g", "0,3 kg", "250" → gramos. Si no se entiende (una taza), null.
export function gramosDe(texto) {
  const m = String(texto ?? '').toLowerCase().match(/(\d+(?:[.,]\d+)?)\s*([a-záéíóúñ]*)/)
  if (!m) return null
  const n = Number(m[1].replace(',', '.'))
  const unidad = m[2]
  if (!n) return null
  if (/^(kg|kilo|kilos|kilogramos?)$/.test(unidad)) return n * 1000
  if (/^(g|gr|grs|gramos?)?$/.test(unidad)) return n
  return null // tazas, latas, puñados: no se puede calcular
}

// { porDia, diasQueDura, seAcaba (Date), quedan (días enteros desde hoy) } o null si faltan datos
export function comidaRestante(r, hoy = new Date()) {
  if (r.kind !== 'comida' || !r.bag_kg || !r.bag_opened_on) return null
  const porToma = gramosDe(r.amount)
  const tomas = r.times?.length ?? 0
  if (!porToma || !tomas) return { sinCantidad: true }
  const porDia = porToma * tomas
  const diasQueDura = Math.floor((r.bag_kg * 1000) / porDia)
  const seAcaba = sumarDias(r.bag_opened_on, diasQueDura)
  const inicioHoy = aFecha(aISO(hoy))
  const quedan = Math.round((aFecha(seAcaba) - inicioHoy) / 86400000)
  return { porDia, diasQueDura, seAcaba, quedan }
}

export function textoComida(c) {
  if (!c) return null
  if (c.sinCantidad) return 'Escribe la cantidad en gramos (250 g) para calcular el saco'
  if (c.quedan <= 0) return 'El saco ya se debió acabar'
  if (c.quedan === 1) return 'Queda comida para 1 día'
  return `Queda comida para unos ${c.quedan} días`
}
