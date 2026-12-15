// Las fechas de la base llegan como 'AAAA-MM-DD'. Las leemos como fecha local.
export function aFecha(valor) {
  if (!valor) return null
  if (valor instanceof Date) return valor
  if (/^\d{4}-\d{2}-\d{2}$/.test(valor)) {
    const [a, m, d] = valor.split('-').map(Number)
    return new Date(a, m - 1, d)
  }
  return new Date(valor)
}

export function hoyISO() {
  const h = new Date()
  return aISO(h)
}

export function aISO(fecha) {
  const f = aFecha(fecha)
  return `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, '0')}-${String(f.getDate()).padStart(2, '0')}`
}

export function sumarDias(fecha, dias) {
  const f = new Date(aFecha(fecha))
  f.setDate(f.getDate() + dias)
  return f
}

const corto = new Intl.DateTimeFormat('es', { day: 'numeric', month: 'short', year: 'numeric' })
export function fechaCorta(valor) {
  const f = aFecha(valor)
  return f ? corto.format(f).replace('.', '') : ''
}

const hora = new Intl.DateTimeFormat('es', { hour: '2-digit', minute: '2-digit' })
export function horaCorta(valor) {
  return hora.format(aFecha(valor))
}

export function diasHasta(valor) {
  const f = aFecha(valor)
  if (!f) return null
  const hoy = new Date()
  hoy.setHours(0, 0, 0, 0)
  const d = new Date(f)
  d.setHours(0, 0, 0, 0)
  return Math.round((d - hoy) / 86400000)
}

export function textoDias(dias) {
  if (dias === null) return ''
  if (dias === 0) return 'Hoy'
  if (dias === 1) return 'Mañana'
  if (dias === -1) return 'Ayer'
  if (dias < 0) return `Hace ${-dias} días`
  return `En ${dias} días`
}

export function edad(fecha) {
  const n = aFecha(fecha)
  if (!n) return ''
  const hoy = new Date()
  let anios = hoy.getFullYear() - n.getFullYear()
  if (hoy < new Date(hoy.getFullYear(), n.getMonth(), n.getDate())) anios--
  if (anios >= 1) return `${anios} ${anios === 1 ? 'año' : 'años'}`
  let meses = (hoy.getFullYear() - n.getFullYear()) * 12 + hoy.getMonth() - n.getMonth()
  if (hoy.getDate() < n.getDate()) meses--
  meses = Math.max(0, meses)
  return `${meses} ${meses === 1 ? 'mes' : 'meses'}`
}

const kg = new Intl.NumberFormat('es', { maximumFractionDigits: 2 })
export function formatoKg(n) {
  return `${kg.format(n)} kg`
}
export function formatoDiferencia(n) {
  const s = kg.format(Math.abs(n))
  return n > 0 ? `+${s} kg` : n < 0 ? `-${s} kg` : 'sin cambio'
}
