// Lo que toca hoy, para el panel de Inicio: rutinas, baños, recordatorios, vacunas y tratamientos.
import { comidaRestante } from './comida.js'
import { aFecha, diasHasta, hoyISO } from './fechas.js'

function aHoy(hhmm) {
  const [h, m] = hhmm.split(':').map(Number)
  const f = new Date()
  f.setHours(h, m, 0, 0)
  return f
}

// A qué hora del día corresponde cada "Hecho": a la hora más reciente que ya llegó
// (o llega en menos de una hora) y no estaba marcada. Si todas esas ya estaban, a la primera libre.
// Así un Hecho a las 17:05 cuenta para la toma de las 17:00 y no para la de las 9:00.
export function asignarHechos(horas, marcas) {
  const cubiertas = new Set()
  for (const m of [...marcas].sort((a, b) => a - b)) {
    const limite = m.getTime() + 60 * 60 * 1000
    let elegida = -1
    horas.forEach((h, i) => {
      if (!cubiertas.has(i) && h.getTime() <= limite) elegida = i
    })
    if (elegida === -1) elegida = horas.findIndex((_, i) => !cubiertas.has(i))
    if (elegida !== -1) cubiertas.add(elegida)
  }
  return cubiertas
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

export function armarPanel({ mascotas, rutinas, logs, recordatorios, vacunas, tratamientos, recordatoriosTodos = [], diario = [] }) {
  const nombre = Object.fromEntries(mascotas.map((p) => [p.id, p.name]))
  const hoy = hoyISO()
  const finHoy = aFecha(hoy)
  finHoy.setHours(23, 59, 59, 999)
  const eventos = []

  // Cuántas veces se marcó hoy cada rutina
  const hechosHoy = {}
  const marcasHoy = {}
  for (const l of logs) {
    if (new Date(l.done_at).toDateString() !== new Date().toDateString()) continue
    hechosHoy[l.routine_id] = (hechosHoy[l.routine_id] ?? 0) + 1
    ;(marcasHoy[l.routine_id] ??= []).push(new Date(l.done_at))
  }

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
    const cubiertas = asignarHechos(horas.map(aHoy), marcasHoy[r.id] ?? [])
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
        hecho: cubiertas.has(i),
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
    anotaciones: armarAnotaciones({ mascotas, vacunas, tratamientos, recordatoriosTodos, diario }),
    informe: armarInforme({ mascotas, eventos, pendientesFecha, recordatorios }),
  }
}

// Lo último que pasó con la salud de cada mascota: citas y recordatorios (por hacer o hechos),
// tratamientos (en curso o terminados), vacunas y notas del diario. El peso no entra aquí.
function armarAnotaciones({ mascotas, vacunas, tratamientos, recordatoriosTodos, diario }) {
  const pet = Object.fromEntries(mascotas.map((p) => [p.id, p]))
  const hoy = hoyISO()
  const ahora = new Date()
  const todas = [
    ...(recordatoriosTodos ?? []).map((r) => ({
      id: `r${r.id}`, petId: r.pet_id, fecha: r.remind_at, texto: r.title, ancla: 'recordatorios',
      tipo: r.done ? 'Hecho' : new Date(r.remind_at) < ahora ? 'Pendiente' : 'Por hacer', resaltar: !r.done,
    })),
    ...(tratamientos ?? []).map((t) => {
      const enCurso = !t.ends_on || t.ends_on >= hoy
      return { id: `t${t.id}`, petId: t.pet_id, fecha: t.started_on, texto: t.name, tipo: enCurso ? 'En tratamiento' : 'Terminó', resaltar: enCurso, ancla: 'desparasitacion' }
    }),
    ...(vacunas ?? []).map((v) => ({ id: `v${v.id}`, petId: v.pet_id, fecha: v.applied_on, texto: v.name, tipo: 'Vacuna', ancla: 'vacunas' })),
    ...(diario ?? []).map((n) => ({ id: `d${n.id}`, petId: n.pet_id, fecha: n.happened_on, texto: n.text, tipo: 'Diario', ancla: 'diario' })),
  ].filter((a) => a.fecha && pet[a.petId] && sigueVigente(a, ahora))
  const clave = (a) => String(a.fecha).slice(0, 10)
  todas.sort((a, b) => (clave(a) < clave(b) ? 1 : clave(a) > clave(b) ? -1 : 0))
  return todas.slice(0, 5).map((a) => ({ ...a, mascota: pet[a.petId] }))
}

// Lo abierto (por hacer, pendiente, en tratamiento) se queda. Lo hecho o terminado se va a los 7 días
// y las vacunas y notas del diario a los 30, así el cuadro no crece sin fin (y nunca pasa de 5).
const DIAS_HECHO = 7
const DIAS_NOTA = 30
function sigueVigente(a, ahora) {
  if (a.resaltar || a.tipo === 'Pendiente') return true
  const dias = (ahora - aFecha(String(a.fecha).length === 10 ? a.fecha : new Date(a.fecha))) / 86400000
  return dias <= (a.tipo === 'Hecho' || a.tipo === 'Terminó' ? DIAS_HECHO : DIAS_NOTA)
}

// Una fila por mascota: cómo va hoy y lo próximo que tiene con fecha
function armarInforme({ mascotas, eventos, pendientesFecha, recordatorios }) {
  const hoy = hoyISO()
  const ahora = new Date()
  return mascotas.map((m) => {
    const suyos = eventos.filter((e) => e.petId === m.id && !e.hecho)
    const estado = suyos.some((e) => e.atrasado) ? 'atrasado' : suyos.length ? 'pendiente' : 'al-dia'
    const citas = [
      ...pendientesFecha.filter((x) => x.pet_id === m.id && x.next_due_on >= hoy).map((x) => ({ cuando: aFecha(x.next_due_on), titulo: x.name, conHora: false, ancla: anclaDe(x.clase) })),
      ...recordatorios.filter((r) => r.pet_id === m.id && new Date(r.remind_at) >= ahora).map((r) => ({ cuando: new Date(r.remind_at), titulo: r.title, conHora: true, ancla: 'recordatorios' })),
    ].sort((a, b) => a.cuando - b.cuando)
    return { mascota: m, estado, pendientes: suyos.length, proxima: citas[0] ?? null }
  })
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
