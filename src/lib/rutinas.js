import { aFecha, sumarDias } from './fechas.js'

export const TIPOS_RUTINA = {
  bano: { nombre: 'Baño', color: 'azul' },
  comida: { nombre: 'Comida', color: 'ambar' },
  hidratacion: { nombre: 'Agua', color: 'azul' },
}

// Próxima hora del día (o de mañana) a partir de una lista 'HH:MM[:SS]'.
export function proximaHora(horas, desde = new Date()) {
  if (!horas?.length) return null
  const candidatas = horas
    .map((h) => {
      const [hh, mm] = h.split(':').map(Number)
      const f = new Date(desde)
      f.setHours(hh, mm, 0, 0)
      if (f <= desde) f.setDate(f.getDate() + 1)
      return f
    })
    .sort((a, b) => a - b)
  return candidatas[0]
}

// Para el baño: último baño + cada N días, a las 10:00.
export function proximoBano(ultimo, cadaDias) {
  const f = sumarDias(aFecha(ultimo), cadaDias)
  f.setHours(10, 0, 0, 0)
  return f
}

export function proximaDeRutina(r, ultimoLog) {
  if (r.kind === 'bano') {
    return r.next_due_at ? new Date(r.next_due_at) : ultimoLog && r.every_days ? proximoBano(ultimoLog, r.every_days) : null
  }
  return proximaHora(r.times)
}
