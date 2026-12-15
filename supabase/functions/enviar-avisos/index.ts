// Edge Function: enviar-avisos
// La llama pg_cron cada 5 minutos (ver supabase/migrations/0003_avisos.sql).
// Manda avisos push de rutinas (baño, comida, agua) y de vacunas y tratamientos que se acercan.
//
// Secretos necesarios (Supabase > Edge Functions > Secrets):
//   VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT (ej. mailto:tu@correo.com), CRON_SECRET
// SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY ya vienen puestos por Supabase.

import { createClient } from 'npm:@supabase/supabase-js@2'
import webpush from 'npm:web-push@3.6.7'

const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false },
})

webpush.setVapidDetails(
  Deno.env.get('VAPID_SUBJECT') ?? 'mailto:avisos@example.com',
  Deno.env.get('VAPID_PUBLIC_KEY')!,
  Deno.env.get('VAPID_PRIVATE_KEY')!,
)

const HORA_AVISO_FECHAS = 10 // 10:00 hora local
const TZ_POR_DEFECTO = 'America/Guatemala'
const MARGEN_ATRASO_MS = 2 * 60 * 60 * 1000 // si un aviso lleva más de 2 h vencido, no lo mandamos tarde

// --- zona horaria (inicio) ---
function partesLocales(ts: number, tz: string) {
  const f = new Intl.DateTimeFormat('en-US', {
    timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
  })
  const p: Record<string, number> = {}
  for (const { type, value } of f.formatToParts(new Date(ts))) if (type !== 'literal') p[type] = Number(value)
  return { y: p.year, m: p.month, d: p.day, h: p.hour, min: p.minute, s: p.second }
}

function desfaseMin(ts: number, tz: string) {
  const p = partesLocales(ts, tz)
  return Math.round((Date.UTC(p.y, p.m - 1, p.d, p.h, p.min, p.s) - ts) / 60000)
}

// Hora local (y, m, d, hh, mm) en tz -> instante UTC
function localAUtc(y: number, m: number, d: number, hh: number, mm: number, tz: string) {
  const ingenuo = Date.UTC(y, m - 1, d, hh, mm)
  let ts = ingenuo - desfaseMin(ingenuo, tz) * 60000
  const corr = desfaseMin(ts, tz)
  ts = ingenuo - corr * 60000
  return ts
}

// Próxima ocurrencia (> desde) de alguna de las horas 'HH:MM[:SS]' en tz
function proximaEnZona(horas: string[], tz: string, desde: number) {
  const hoy = partesLocales(desde, tz)
  let mejor: number | null = null
  for (let dia = 0; dia <= 1; dia++) {
    for (const h of horas) {
      const [hh, mm] = h.split(':').map(Number)
      const ts = localAUtc(hoy.y, hoy.m, hoy.d + dia, hh, mm, tz)
      if (ts > desde && (mejor === null || ts < mejor)) mejor = ts
    }
  }
  return mejor
}

function fechaLocalISO(ts: number, tz: string, masDias = 0) {
  const p = partesLocales(ts, tz)
  const f = new Date(Date.UTC(p.y, p.m - 1, p.d + masDias))
  return f.toISOString().slice(0, 10)
}
// --- zona horaria (fin) ---

const fechaBonita = (iso: string) =>
  new Intl.DateTimeFormat('es', { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(iso + 'T00:00:00Z'))

type Sub = { id: string; owner_id: string; endpoint: string; p256dh: string; auth: string; tz: string | null }
type Aviso = { title: string; body: string; url: string; tag: string }

Deno.serve(async (req) => {
  const secreto = Deno.env.get('CRON_SECRET')
  if (!secreto || req.headers.get('x-cron-secret') !== secreto) return new Response('No autorizado', { status: 401 })

  const ahora = Date.now()
  const resumen = { rutinas: 0, fechas: 0, recordatorios: 0, envios: 0, fallidos: 0, borradas: 0 }

  const { data: subs, error: errSubs } = await sb.from('push_subscriptions').select('*').eq('platform', 'web')
  if (errSubs) return Response.json({ error: errSubs.message }, { status: 500 })

  const porDueno = new Map<string, Sub[]>()
  for (const s of (subs ?? []) as Sub[]) porDueno.set(s.owner_id, [...(porDueno.get(s.owner_id) ?? []), s])

  async function enviar(owner: string, aviso: Aviso) {
    for (const s of porDueno.get(owner) ?? []) {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(aviso), { TTL: 3600 })
        resumen.envios++
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode
        if (code === 404 || code === 410) {
          await sb.from('push_subscriptions').delete().eq('id', s.id)
          resumen.borradas++
        } else resumen.fallidos++
      }
    }
  }

  // 1) Rutinas que ya tocan
  const { data: rutinas } = await sb
    .from('routines')
    .select('id, owner_id, pet_id, kind, label, amount, times, every_days, next_due_at, tz, pets(name)')
    .eq('active', true)
    .eq('notify', true)
    .lte('next_due_at', new Date(ahora).toISOString())

  for (const r of rutinas ?? []) {
    const tz = r.tz || TZ_POR_DEFECTO
    const nombre = (r.pets as unknown as { name: string })?.name ?? 'Tu perro'
    const vencida = new Date(r.next_due_at).getTime()
    const aTiempo = ahora - vencida <= MARGEN_ATRASO_MS

    if (aTiempo && porDueno.has(r.owner_id)) {
      const url = `/mascotas/${r.pet_id}`
      const etiqueta = r.label ? `${r.label}${r.amount ? `, ${r.amount}` : ''}` : r.amount ?? ''
      const aviso: Aviso =
        r.kind === 'bano'
          ? { title: `Le toca el baño a ${nombre}`, body: 'Cuando termines, márcalo como hecho en la app.', url, tag: `rutina-${r.id}` }
          : r.kind === 'comida'
            ? { title: `Hora de comer para ${nombre}`, body: etiqueta || 'Es la hora de su comida.', url, tag: `rutina-${r.id}` }
            : { title: `Revisa el agua de ${nombre}`, body: etiqueta || 'Que tenga agua fresca.', url, tag: `rutina-${r.id}` }
      await enviar(r.owner_id, aviso)
      resumen.rutinas++
    }

    // Programar la siguiente
    let siguiente: number | null
    if (r.kind === 'bano') {
      // Si no lo han marcado como hecho, recordamos otra vez mañana a las 10:00
      siguiente = proximaEnZona(['10:00'], tz, Math.max(ahora, vencida) + 60 * 60 * 1000)
    } else {
      siguiente = proximaEnZona(r.times ?? [], tz, ahora)
    }
    await sb.from('routines').update({ next_due_at: siguiente ? new Date(siguiente).toISOString() : null }).eq('id', r.id)
  }

  // 2) Vacunas y tratamientos: 3 días antes y el mismo día, desde las 10:00 hora local
  for (const [owner, susSubs] of porDueno) {
    const tz = susSubs.find((s) => s.tz)?.tz || TZ_POR_DEFECTO
    if (partesLocales(ahora, tz).h < HORA_AVISO_FECHAS) continue
    const hoy = fechaLocalISO(ahora, tz)
    const en3 = fechaLocalISO(ahora, tz, 3)

    const [{ data: vacunas }, { data: tratamientos }] = await Promise.all([
      sb.from('vaccines').select('id, pet_id, name, applied_on, next_due_on, pets(name)').eq('owner_id', owner).in('next_due_on', [hoy, en3]),
      sb.from('treatments').select('id, pet_id, kind, name, started_on, next_due_on, pets(name)').eq('owner_id', owner).in('next_due_on', [hoy, en3]),
    ])

    const candidatos = [
      ...(vacunas ?? []).map((v) => ({ ...v, tabla: 'vaccines' as const, fecha: v.applied_on })),
      ...(tratamientos ?? []).map((t) => ({ ...t, tabla: 'treatments' as const, fecha: t.started_on })),
    ]

    for (const c of candidatos) {
      // Si ya se puso una dosis más nueva de lo mismo, esta fecha ya no cuenta
      const campo = c.tabla === 'vaccines' ? 'applied_on' : 'started_on'
      const { count } = await sb.from(c.tabla).select('id', { count: 'exact', head: true }).eq('pet_id', c.pet_id).ilike('name', c.name).gt(campo, c.fecha)
      if (count) continue

      const cuando = c.next_due_on === hoy ? 'hoy' : '3dias'
      const { error: dup } = await sb.from('avisos_enviados').insert({ ref_tabla: c.tabla, ref_id: c.id, cuando })
      if (dup) continue // ya se mandó

      const nombre = (c.pets as unknown as { name: string })?.name ?? 'Tu perro'
      const esDesparasitacion = c.tabla === 'treatments' && String((c as { kind?: string }).kind).startsWith('desparasitacion')
      let aviso: Aviso
      if (c.tabla === 'vaccines') {
        aviso = cuando === 'hoy'
          ? { title: `${nombre} tiene una vacuna pendiente`, body: `Le toca ${c.name}. Ábrela para ver el carné.`, url: `/mascotas/${c.pet_id}/carne`, tag: `vac-${c.id}` }
          : { title: `${nombre}: ${c.name} en 3 días`, body: `Le toca el ${fechaBonita(c.next_due_on)}. Buen momento para pedir cita.`, url: `/mascotas/${c.pet_id}/carne`, tag: `vac-${c.id}` }
      } else {
        const que = esDesparasitacion ? 'la desparasitación' : 'un tratamiento'
        aviso = cuando === 'hoy'
          ? { title: `${nombre} tiene ${que} pendiente`, body: `Le toca ${c.name}. Ábrela para anotarla.`, url: `/mascotas/${c.pet_id}`, tag: `trat-${c.id}` }
          : { title: `${nombre}: ${c.name} en 3 días`, body: `Le toca el ${fechaBonita(c.next_due_on)}.`, url: `/mascotas/${c.pet_id}`, tag: `trat-${c.id}` }
      }
      await enviar(owner, aviso)
      resumen.fechas++
    }
  }

  // 3) Recordatorios con día y hora exactos
  const { data: recordatorios } = await sb
    .from('reminders')
    .select('id, owner_id, pet_id, title, notes, remind_at, pets(name)')
    .eq('done', false)
    .is('notified_at', null)
    .lte('remind_at', new Date(ahora).toISOString())
  for (const r of recordatorios ?? []) {
    const aTiempo = ahora - new Date(r.remind_at).getTime() <= MARGEN_ATRASO_MS
    if (aTiempo && porDueno.has(r.owner_id)) {
      const nombre = (r.pets as unknown as { name: string })?.name ?? 'Tu perro'
      await enviar(r.owner_id, { title: `${nombre}: ${r.title}`, body: r.notes || 'Tienes un recordatorio para ahora.', url: `/mascotas/${r.pet_id}`, tag: `rec-${r.id}` })
      resumen.recordatorios++
    }
    await sb.from('reminders').update({ notified_at: new Date(ahora).toISOString() }).eq('id', r.id)
  }

  return Response.json(resumen)
})
