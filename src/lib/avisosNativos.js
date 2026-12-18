// Avisos en el APK: se programan en el propio teléfono, sin servidor.
import { LocalNotifications } from '@capacitor/local-notifications'
import { aFecha, aISO, fechaCorta, hoyISO, sumarDias } from './fechas.js'
import { comidaRestante } from './comida.js'
import { esNativo } from './plataforma.js'
import { supabase } from './supabase.js'

const HORA_FECHAS = 10 // vacunas y tratamientos: 10:00
// Canal con el sonido propio (android/app/src/main/res/raw/pop_up.mp3).
// Android no deja cambiar el sonido de un canal ya creado: si cambias el audio, cambia también el id.
const CANAL = 'recordatorios-pop'
const REPETIR_BANO = 3 // si no se marca el baño, recuerda hasta 3 días seguidos

// Android pide ids enteros de 32 bits
function idDe(texto) {
  let h = 0
  for (let i = 0; i < texto.length; i++) h = (Math.imul(31, h) + texto.charCodeAt(i)) | 0
  return Math.abs(h) % 2147483000 || 1
}

export async function estadoNativo() {
  const { display } = await LocalNotifications.checkPermissions()
  return display === 'granted' ? 'activo' : display === 'denied' ? 'bloqueado' : 'inactivo'
}

export async function activarNativo() {
  const { display } = await LocalNotifications.requestPermissions()
  window.dispatchEvent(new Event('avisos-cambio'))
  if (display !== 'granted') return display === 'denied' ? 'bloqueado' : 'inactivo'
  await sincronizarAvisos()
  return 'activo'
}

// Android 12+: para que suene a la hora exacta hace falta el permiso "Alarmas y recordatorios"
export async function estadoHoraExacta() {
  try {
    const { exact_alarm } = await LocalNotifications.checkExactNotificationSetting()
    return exact_alarm
  } catch {
    return 'granted'
  }
}

export async function pedirHoraExacta() {
  const { exact_alarm } = await LocalNotifications.changeExactNotificationSetting()
  await sincronizarAvisos()
  return exact_alarm
}

let canalListo = false
async function asegurarCanal() {
  if (canalListo) return
  await LocalNotifications.createChannel({
    id: CANAL,
    name: 'Recordatorios',
    description: 'Vacunas, tratamientos, rutinas y recordatorios de tus mascotas',
    importance: 5,
    sound: 'pop_up.mp3',
    vibration: true,
    visibility: 1,
  })
  canalListo = true
}

export async function cancelarTodos() {
  const { notifications } = await LocalNotifications.getPending()
  if (notifications.length) await LocalNotifications.cancel({ notifications: notifications.map((n) => ({ id: n.id })) })
}

export async function avisoDePruebaNativo() {
  await asegurarCanal()
  await LocalNotifications.schedule({
    notifications: [
      {
        id: idDe('prueba' + Date.now()),
        title: 'Así se verán tus avisos',
        body: 'Cuando le toque algo a tu mascota te llegará uno como este.',
        schedule: { at: new Date(Date.now() + 3000), allowWhileIdle: true },
        channelId: CANAL,
        isExactNotification: false,
        extra: { url: '/ajustes' },
      },
    ],
  })
}

function aLas(fecha, hora) {
  const f = new Date(aFecha(fecha))
  f.setHours(hora, 0, 0, 0)
  return f
}

// Lee todo de Supabase y vuelve a programar los avisos desde cero.
let enCurso = null
export function sincronizarAvisos() {
  if (!esNativo) return Promise.resolve()
  enCurso ??= sincronizar().finally(() => (enCurso = null))
  return enCurso
}

async function sincronizar() {
  if ((await estadoNativo()) !== 'activo') return
  const hoy = hoyISO()
  await asegurarCanal()
  const exacto = (await estadoHoraExacta()) === 'granted'
  const [pets, rutinas, vacunas, tratamientos, recordatorios] = await Promise.all([
    supabase.from('pets').select('id, name'),
    supabase.from('routines').select('*').eq('active', true).eq('notify', true),
    supabase.from('vaccines').select('id, pet_id, name, applied_on, next_due_on'),
    supabase.from('treatments').select('id, pet_id, kind, name, started_on, next_due_on'),
    supabase.from('reminders').select('id, pet_id, title, notes, remind_at').eq('done', false).gt('remind_at', new Date().toISOString()),
  ])
  if (pets.error) return
  const nombre = Object.fromEntries((pets.data ?? []).map((p) => [p.id, p.name]))
  const ahora = new Date()
  const lista = []

  for (const r of rutinas.data ?? []) {
    const perro = nombre[r.pet_id] ?? 'Tu mascota'
    const url = `/mascotas/${r.pet_id}`
    if (r.kind === 'bano') {
      if (!r.next_due_at) continue
      for (let i = 0; i < REPETIR_BANO; i++) {
        const at = new Date(new Date(r.next_due_at).getTime() + i * 86400000)
        if (at <= ahora) continue
        lista.push({
          id: idDe(`${r.id}-bano-${i}`),
          title: `Le toca el baño a ${perro}`,
          body: 'Cuando termines, márcalo como hecho.',
          schedule: { at, allowWhileIdle: true },
          extra: { url },
        })
      }
    } else {
      // Saco de comida: avisa 3 días y 1 día antes de que se acabe
      const c = comidaRestante(r)
      if (c?.seAcaba) {
        for (const n of [3, 1]) {
          const at = aLas(sumarDias(c.seAcaba, -n), HORA_FECHAS)
          if (at <= ahora) continue
          lista.push({
            id: idDe(`${r.id}-saco-${aISO(c.seAcaba)}-${n}`),
            title: n === 1 ? `A ${perro} le queda comida para 1 día` : `A ${perro} le queda comida para ${n} días`,
            body: `${r.label || 'El saco'} se acaba cerca del ${fechaCorta(c.seAcaba)}. Buen momento para comprar.`,
            schedule: { at, allowWhileIdle: true },
            extra: { url },
          })
        }
      }
      const detalle = r.label ? `${r.label}${r.amount ? `, ${r.amount}` : ''}` : r.amount ?? ''
      for (const t of r.times ?? []) {
        const [hour, minute] = t.split(':').map(Number)
        lista.push({
          id: idDe(`${r.id}-${t}`),
          title: r.kind === 'comida' ? `Hora de comer para ${perro}` : `Revisa el agua de ${perro}`,
          body: detalle || (r.kind === 'comida' ? 'Es la hora de su comida.' : 'Que tenga agua fresca.'),
          schedule: { on: { hour, minute }, allowWhileIdle: true },
          extra: { url },
        })
      }
    }
  }

  // Solo cuenta la última dosis de cada vacuna o tratamiento
  function ultimas(filas, campo) {
    const m = new Map()
    for (const f of filas ?? []) {
      const k = `${f.pet_id}|${f.name.trim().toLowerCase()}`
      if (!m.has(k) || m.get(k)[campo] < f[campo]) m.set(k, f)
    }
    return [...m.values()].filter((f) => f.next_due_on && f.next_due_on >= hoy)
  }

  for (const v of ultimas(vacunas.data, 'applied_on')) {
    const perro = nombre[v.pet_id] ?? 'Tu mascota'
    const url = `/mascotas/${v.pet_id}/carne`
    const antes = aLas(sumarDias(v.next_due_on, -3), HORA_FECHAS)
    const dia = aLas(v.next_due_on, HORA_FECHAS)
    if (antes > ahora) lista.push({ id: idDe(`${v.id}-3d`), title: `${perro}: ${v.name} en 3 días`, body: `Le toca el ${fechaCorta(v.next_due_on)}. Buen momento para pedir cita.`, schedule: { at: antes, allowWhileIdle: true }, extra: { url } })
    if (dia > ahora) lista.push({ id: idDe(`${v.id}-hoy`), title: `${perro} tiene una vacuna pendiente`, body: `Le toca ${v.name}. Ábrela para ver el carné.`, schedule: { at: dia, allowWhileIdle: true }, extra: { url } })
  }

  for (const t of ultimas(tratamientos.data, 'started_on')) {
    const perro = nombre[t.pet_id] ?? 'Tu mascota'
    const url = `/mascotas/${t.pet_id}`
    const que = t.kind.startsWith('desparasitacion') ? 'la desparasitación' : 'un tratamiento'
    const antes = aLas(sumarDias(t.next_due_on, -3), HORA_FECHAS)
    const dia = aLas(t.next_due_on, HORA_FECHAS)
    if (antes > ahora) lista.push({ id: idDe(`${t.id}-3d`), title: `${perro}: ${t.name} en 3 días`, body: `Le toca el ${fechaCorta(t.next_due_on)}.`, schedule: { at: antes, allowWhileIdle: true }, extra: { url } })
    if (dia > ahora) lista.push({ id: idDe(`${t.id}-hoy`), title: `${perro} tiene ${que} pendiente`, body: `Le toca ${t.name}. Ábrela para anotarla.`, schedule: { at: dia, allowWhileIdle: true }, extra: { url } })
  }

  for (const r of recordatorios.data ?? []) {
    const perro = nombre[r.pet_id] ?? 'Tu mascota'
    lista.push({
      id: idDe(`${r.id}-rec`),
      title: `${perro}: ${r.title}`,
      body: r.notes || 'Tienes un recordatorio para ahora.',
      schedule: { at: new Date(r.remind_at), allowWhileIdle: true },
      extra: { url: `/mascotas/${r.pet_id}` },
    })
  }

  // Mismo canal (sonido) para todos; hora exacta solo si el permiso está dado,
  // así nunca abrimos la pantalla de ajustes del sistema sin que la persona lo pida.
  for (const n of lista) {
    n.channelId = CANAL
    n.isExactNotification = exacto
  }

  await cancelarTodos()
  if (lista.length) await LocalNotifications.schedule({ notifications: lista })
}
