import { aFecha, fechaCorta } from './fechas.js'

const kg = new Intl.NumberFormat('es', { maximumFractionDigits: 1 })
const UMBRAL = 0.1 // 10 %
const VENTANA_DIAS = 60

// Compara el último pesaje con los de los últimos 60 días y devuelve el cambio más fuerte si pasa del 10 %.
export function cambioBrusco(pesos) {
  const orden = [...pesos].sort((a, b) => (a.measured_on < b.measured_on ? 1 : -1))
  const [ultimo, ...antes] = orden
  if (!ultimo) return null
  let peor = null
  for (const p of antes) {
    const dias = (aFecha(ultimo.measured_on) - aFecha(p.measured_on)) / 86400000
    if (dias <= 0 || dias > VENTANA_DIAS || !p.kg) continue
    const pct = (ultimo.kg - p.kg) / p.kg
    if (Math.abs(pct) >= UMBRAL && (!peor || Math.abs(pct) > Math.abs(peor.pct))) peor = { pct, desde: p, dif: ultimo.kg - p.kg }
  }
  if (!peor) return null
  const verbo = peor.dif < 0 ? 'Bajó' : 'Subió'
  return {
    ...peor,
    texto: `${verbo} ${kg.format(Math.abs(peor.dif))} kg (${Math.round(Math.abs(peor.pct) * 100)} %) desde el ${fechaCorta(peor.desde.measured_on)}. Un cambio así conviene comentarlo con tu veterinaria.`,
  }
}
