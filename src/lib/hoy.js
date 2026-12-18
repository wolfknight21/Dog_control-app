// Lo que toca hoy, para el panel de Inicio: rutinas, baños, recordatorios, vacunas y tratamientos.
import { comidaRestante } from './comida.js'
import { aFecha, diasHasta, hoyISO } from './fechas.js'

function aHoy(hhmm) {
  const [h, m] = hhmm.split(':').map(Number)
  const f = new Date()
  f.setHours(h, m, 0, 0)
  return f
}

// Última dosis de cada vacuna o tratamiento por mascota
function ultimas(filas, campo) {
  const m = new Map()
  for (const f of filas ?? []) {
    const k = `${f.pet_id}|${f.name.trim().toLowerCase()}`
    if (!m.has(k) || m.get(k)[campo] < f[campo]) m.set(k, f)
  }
  return [...m.values()]
}

export function armarPanel({ mascotas, rutinas, logs, recordatorios, vacunas, tratamientos }) {
  const nombre = Object.fromEntries(mascotas.map((p) => [p.id, p.name]))
  const hoy = hoyISO()
  const finHoy = aFecha(hoy)
  finHoy.setHours(23, 59, 59, 999)
  const eventos = []

  // Cuántas veces se marcó hoy cada rutina
  const hechosHoy = {}
  for (const l of logs) if (new Date(l.done_at).toDateString() === new Date().toDateString()) hechosHoy[l.routine_id] = (hechosHoy[l.routine_id] ?? 0) + 1

  for (const r of rutinas) {
    if (!nombre[r.pet_id]) continue
    if (r.kind === 'bano') {
      if (r.next_due_at && new Date(r.next_due_at) <= finHoy) {
        const cuando = new Date(r.next_due_at)
        const atrasado = cuando < aFecha(hoy)
        eventos.push({ id: `${r.id}-bano`, tipo: 'bano', rutina: r, cuando: atrasado ? aFecha(hoy) : cuando, titulo: r.label || 'Baño', petId: r.pet_id, mascota: nombre[r.pet_id], hecho: Boolean(hechosHoy[r.id]), atrasado })
      }
      continue
    }
    const horas = [...(r.times ?? [])].map((h) => h.slice(0, 5)).sort()
    horas.forEach((h, i) => {
      eventos.push({
        id: `${r.id}-${h}`,
        tipo: r.kind,
        rutina: r,
        cuando: aHoy(h),
        titulo: r.label || (r.kind === 'comida' ? 'Comida' : 'Agua'),
        detalle: r.amount,
        petId: r.pet_id,
        mascota: nombre[r.pet_id],
        // La primera hora del día se da por hecha con el primer "Hecho", la segunda con el segundo…
        hecho: (hechosHoy[r.id] ?? 0) > i,
      })
    })
  }

  for (const rec of recordatorios) {
    const f = new Date(rec.remind_at)
    if (f > finHoy || !nombre[rec.pet_id]) continue
    eventos.push({ id: rec.id, tipo: 'recordatorio', cuando: f < aFecha(hoy) ? aFecha(hoy) : f, titulo: rec.title, detalle: rec.notes, petId: rec.pet_id, mascota: nombre[rec.pet_id], hecho: false, atrasado: f < new Date() })
  }

  const pendientesFecha = [
    ...ultimas(vacunas, 'applied_on').map((v) => ({ ...v, clase: 'vacuna' })),
    ...ultimas(tratamientos, 'started_on').map((t) => ({ ...t, clase: 'tratamiento' })),
  ].filter((x) => x.next_due_on && nombre[x.pet_id])

  for (const x of pendientesFecha.filter((x) => x.next_due_on <= hoy)) {
    const f = aFecha(hoy)
    f.setHours(10, 0, 0, 0)
    eventos.push({ id: `${x.id}-fecha`, tipo: x.clase, cuando: f, titulo: x.name, detalle: x.next_due_on < hoy ? 'Atrasada' : 'Le toca hoy', petId: x.pet_id, mascota: nombre[x.pet_id], hecho: false, atrasado: x.next_due_on < hoy })
  }

  eventos.sort((a, b) => a.cuando - b.cuando)

  const proxima = pendientesFecha.filter((x) => x.next_due_on >= hoy).sort((a, b) => (a.next_due_on < b.next_due_on ? -1 : 1))[0] ?? null
  const comidas = rutinas.map((r) => ({ r, c: comidaRestante(r) })).filter((x) => x.c && !x.c.sinCantidad && nombre[x.r.pet_id]).sort((a, b) => a.c.quedan - b.c.quedan)

  return {
    eventos,
    pendientes: eventos.filter((e) => !e.hecho).length,
    proxima: proxima && { ...proxima, mascota: nombre[proxima.pet_id], dias: diasHasta(proxima.next_due_on), ancla: anclaDe(proxima.clase) },
    comida: comidas[0] ? { ...comidas[0].c, mascota: nombre[comidas[0].r.pet_id], etiqueta: comidas[0].r.label } : null,
    recordatoriosPendientes: recordatorios.length,
    // Dónde abrir cada tarjeta: la mascota y la sección de su perfil
    destinoHoy: (() => {
      const e = eventos.find((x) => !x.hecho) ?? eventos[0]
      return e ? { petId: e.petId, ancla: anclaDe(e.tipo) } : null
    })(),
    destinoRecordatorio: (() => {
      const r = recordatorios.find((x) => nombre[x.pet_id])
      return r ? { petId: r.pet_id, ancla: 'recordatorios' } : null
    })(),
    destinoComida: comidas[0] ? { petId: comidas[0].r.pet_id, ancla: 'rutinas' } : null,
  }
}

// Sección del perfil donde vive cada tipo de evento
export function anclaDe(tipo) {
  if (tipo === 'recordatorio') return 'recordatorios'
  if (tipo === 'vacuna') return 'vacunas'
  if (tipo === 'tratamiento') return 'desparasitacion'
  return 'rutinas'
}

export function saludo(fecha = new Date()) {
  const h = fecha.getHours()
  return h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches'
}
