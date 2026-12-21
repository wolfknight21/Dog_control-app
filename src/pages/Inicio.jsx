import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { nombreVisible, useAuth } from '../auth/AuthProvider.jsx'
import Avatar from '../components/Avatar.jsx'
import AvisoActivar from '../components/AvisoActivar.jsx'
import Hoja from '../components/Hoja.jsx'
import { Banera, Campana, Flecha, Gota, Huella, Jeringa, Pastilla, Plato, Reloj } from '../components/Iconos.jsx'
import Toast from '../components/Toast.jsx'
import { sincronizarAvisos } from '../lib/avisosNativos.js'
import { aceptarInvitacion } from '../lib/familia.js'
import { edad, fechaCorta, horaCorta } from '../lib/fechas.js'
import { anclaDe, armarPanel, saludo } from '../lib/hoy.js'
import { supabase } from '../lib/supabase.js'
import { CLAVE_INVITACION } from './Unirse.jsx'

export default function Inicio() {
  const { session, nombre } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [mascotas, setMascotas] = useState(null)
  const [datos, setDatos] = useState(null)
  const [error, setError] = useState('')
  const [hoja, setHoja] = useState(false)
  const [codigo, setCodigo] = useState('')
  const [uniendo, setUniendo] = useState(false)
  const [errorCodigo, setErrorCodigo] = useState('')
  const [toast, setToast] = useState(location.state?.aviso ?? '')
  const cerrarToast = useCallback(() => setToast(''), [])

  const cargar = useCallback(async () => {
    const inicioHoy = new Date()
    inicioHoy.setHours(0, 0, 0, 0)
    const [pets, rut, logs, rec, vac, trat, recTodos, diario] = await Promise.all([
      supabase.from('pets').select('id, name, breed, birth_date, photo_path, owner_id, species').order('created_at'),
      supabase.from('routines').select('*').eq('active', true),
      supabase.from('routine_logs').select('routine_id, done_at').gte('done_at', inicioHoy.toISOString()),
      supabase.from('reminders').select('id, pet_id, title, notes, remind_at').eq('done', false).order('remind_at'),
      supabase.from('vaccines').select('id, pet_id, name, applied_on, next_due_on'),
      supabase.from('treatments').select('id, pet_id, name, started_on, ends_on, next_due_on'),
      supabase.from('reminders').select('id, pet_id, title, remind_at, done').order('remind_at', { ascending: false }).limit(15),
      supabase.from('journal_entries').select('id, pet_id, text, happened_on').order('happened_on', { ascending: false }).limit(10),
    ])
    if (pets.error) setError('No pudimos traer tus mascotas. ¿Ya corriste el SQL de Supabase?')
    setMascotas(pets.data ?? [])
    setDatos({ rutinas: rut.data ?? [], logs: logs.data ?? [], recordatorios: rec.data ?? [], vacunas: vac.data ?? [], tratamientos: trat.data ?? [], recordatoriosTodos: recTodos.data ?? [], diario: diario.data ?? [] })
  }, [])

  useEffect(() => {
    // Llegó con un enlace de invitación antes de entrar
    const pendiente = localStorage.getItem(CLAVE_INVITACION)
    if (pendiente) {
      navigate(`/unirse/${pendiente}`, { replace: true })
      return
    }
    cargar()
  }, [navigate, cargar])

  const panel = useMemo(() => (mascotas && datos ? armarPanel({ mascotas, ...datos }) : null), [mascotas, datos])

  async function hecho(ev) {
    const varias = (ev.rutina.times?.length ?? 0) > 1
    if (varias) {
      // Rutina con varias horas: el Hecho se guarda con la hora de la toma que se tocó,
      // así queda marcada esa y no otra, aunque se anote tarde.
      const { data: ya } = await supabase.from('routine_logs').select('done_at').eq('routine_id', ev.rutina.id).eq('done_at', ev.cuando.toISOString()).limit(1)
      if (ya?.length) {
        setToast('Esa toma ya estaba marcada')
      } else {
        const { error } = await supabase.from('routine_logs').insert({ routine_id: ev.rutina.id, pet_id: ev.petId, owner_id: session.user.id, done_at: ev.cuando.toISOString() })
        if (error) return setToast('No se pudo anotar. Intenta otra vez.')
        setToast(`${ev.titulo} de las ${horaCorta(ev.cuando)}: anotado`)
      }
    } else {
      const { data, error } = await supabase.rpc('marcar_hecho', { r: ev.rutina.id })
      if (error) return setToast('No se pudo anotar. Intenta otra vez.')
      const fila = data?.[0]
      setToast(fila && !fila.nuevo ? `Ya estaba marcado a las ${horaCorta(fila.done_at)}` : `${ev.titulo} de ${ev.mascota}: anotado`)
    }
    cargar()
    sincronizarAvisos()
  }

  async function unirme(e) {
    e.preventDefault()
    setUniendo(true)
    setErrorCodigo('')
    try {
      const petId = await aceptarInvitacion(codigo)
      sincronizarAvisos()
      navigate(`/mascotas/${petId}`, { state: { aviso: 'Listo, ya puedes cuidarlo' } })
    } catch (err) {
      setErrorCodigo(err.message)
      setUniendo(false)
    }
  }

  const quien = nombreVisible(nombre, session)
  const nombres = mascotas?.map((m) => m.name) ?? []
  const deQuien = nombres.length === 0 ? '' : nombres.length === 1 ? nombres[0] : `${nombres.slice(0, -1).join(', ')} y ${nombres.at(-1)}`

  // Ruta al perfil y la sección que corresponde; si no hay dato, la primera mascota
  const destino = (d, ancla) => {
    const petId = d?.petId ?? mascotas[0]?.id
    return petId ? `/mascotas/${petId}#${d?.ancla ?? ancla}` : '/'
  }

  return (
    <>
      <div className="barra-usuario">
        <Link to="/ajustes" className="pildora-usuario">
          <span className="usuario-inicial" aria-hidden="true">{quien.slice(0, 1).toUpperCase()}</span>
          <span className="pildora-textos">
            <span className="pildora-sub">Hola de nuevo</span>
            <b>{quien}</b>
          </span>
        </Link>
        <Link to="/ajustes" className="boton-redondo" aria-label="Avisos y ajustes"><Campana /></Link>
      </div>

      <header className="panel-cabecera">
        <div className="saludo">
          <h1 className="panel-saludo">{saludo()}, <span className="acento">{quien}</span></h1>
          <p className="muted">{deQuien ? `Esto es lo de hoy para ${deQuien}.` : 'Registra a tu primera mascota para empezar.'}</p>
        </div>
        <Link to="/mascotas/nueva" className="btn btn-chico">+ Agregar</Link>
      </header>

      {error && <p className="notice notice-error" role="alert">{error}</p>}

      <AvisoActivar />

      {mascotas === null ? (
        <p className="muted">Cargando…</p>
      ) : mascotas.length === 0 ? (
        <div className="vacio stack">
          <p>Aún no tienes mascotas registradas.</p>
          <Link to="/mascotas/nueva" className="btn">Crear el primer perfil</Link>
          <button className="btn btn-ghost" onClick={() => setHoja(true)}>Tengo un código de invitación</button>
        </div>
      ) : (
        <div className="panel-cuerpo">
            {panel && (
              <div className="tarjetas-resumen">
                <Link to={destino(panel.destinoHoy, 'rutinas')} className="tarjeta-resumen tono-rosa">
                  <span className="tarjeta-icono"><Reloj /></span>
                  <span className="tarjeta-etiqueta">Para hoy</span>
                  <b className="tarjeta-numero">{panel.pendientes}</b>
                  <span className="tarjeta-pie">{panel.eventos.length ? `pendientes de ${panel.eventos.length}` : 'Nada programado'}</span>
                  <span className="tarjeta-deco" aria-hidden="true"><Huella /></span>
                </Link>
                <Link to={destino(panel.proxima && { petId: panel.proxima.pet_id, ancla: panel.proxima.ancla }, 'vacunas')} className="tarjeta-resumen tono-azul">
                  <span className="tarjeta-icono"><Jeringa /></span>
                  <span className="tarjeta-etiqueta">Próxima vacuna o tratamiento</span>
                  <b className="tarjeta-numero">{panel.proxima ? (panel.proxima.dias === 0 ? 'Hoy' : `${panel.proxima.dias} d`) : '—'}</b>
                  <span className="tarjeta-pie">{panel.proxima ? `${panel.proxima.name} · ${panel.proxima.mascota}, ${fechaCorta(panel.proxima.next_due_on)}` : 'Sin fechas pendientes'}</span>
                  <span className="tarjeta-deco" aria-hidden="true"><Pastilla /></span>
                </Link>
                {panel.comida ? (
                  <Link to={destino(panel.destinoComida, 'rutinas')} className={`tarjeta-resumen ${panel.comida.quedan <= 5 ? 'tono-ambar' : 'tono-verde'}`}>
                    <span className="tarjeta-icono"><Plato /></span>
                    <span className="tarjeta-etiqueta">Comida en el saco</span>
                    <b className="tarjeta-numero">{panel.comida.quedan <= 0 ? '0 d' : `${panel.comida.quedan} d`}</b>
                    <span className="tarjeta-pie">{`${panel.comida.etiqueta || 'Saco'} · ${panel.comida.mascota}`}</span>
                    <span className="tarjeta-deco" aria-hidden="true"><Plato /></span>
                  </Link>
                ) : (
                  <Link to={destino(panel.destinoRecordatorio, 'recordatorios')} className="tarjeta-resumen tono-verde">
                    <span className="tarjeta-icono"><Campana /></span>
                    <span className="tarjeta-etiqueta">Recordatorios</span>
                    <b className="tarjeta-numero">{panel.recordatoriosPendientes}</b>
                    <span className="tarjeta-pie">{panel.recordatoriosPendientes === 1 ? 'pendiente' : 'pendientes'}</span>
                    <span className="tarjeta-deco" aria-hidden="true"><Campana /></span>
                  </Link>
                )}
              </div>
            )}

            {panel && (
              <section className="cartilla tono-cartilla" aria-labelledby="t-cartilla">
                <h2 id="t-cartilla" className="cartilla-titulo">Anotaciones</h2>
                {panel.anotaciones.length === 0 ? (
                  <p className="cartilla-vacia">Todavía no hay anotaciones. Aquí salen las visitas al veterinario, los tratamientos, las vacunas y lo que anotes en el diario.</p>
                ) : (
                  <ul className="cartilla-lista">
                    {panel.anotaciones.map((a) => (
                      <li key={a.id}>
                        <Link to={`/mascotas/${a.petId}#${a.ancla}`} className="cartilla-fila">
                          <Avatar ruta={a.mascota.photo_path} nombre={a.mascota.name} tam={36} />
                          <span className="cartilla-texto">
                            <b>{mascotas.length > 1 ? `${a.mascota.name} · ${a.texto}` : a.texto}</b>
                            <span>{fechaCorta(a.fecha)}</span>
                          </span>
                          <span className={`cartilla-pildora${a.resaltar ? ' resaltar' : ''}`}>{a.tipo}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            )}

            {panel && (
              <section className="informe" aria-labelledby="t-informe">
                <h2 id="t-informe" className="cartilla-titulo">Informe de tus mascotas</h2>
                <table className="informe-tabla">
                  <thead>
                    <tr><th scope="col">Nombre</th><th scope="col">Estado</th><th scope="col">Próxima cita</th></tr>
                  </thead>
                  <tbody>
                    {panel.informe.map((f) => (
                      <tr key={f.mascota.id} onClick={() => navigate(`/mascotas/${f.mascota.id}${f.proxima ? `#${f.proxima.ancla}` : ''}`)}>
                        <th scope="row">
                          <Link to={`/mascotas/${f.mascota.id}${f.proxima ? `#${f.proxima.ancla}` : ''}`} className="informe-nombre" onClick={(e) => e.stopPropagation()}>
                            <Avatar ruta={f.mascota.photo_path} nombre={f.mascota.name} tam={32} />
                            <span>{f.mascota.name}</span>
                          </Link>
                        </th>
                        <td><span className={`estado estado-${f.estado}`}>{{ 'al-dia': 'Al día', pendiente: `${f.pendientes} para hoy`, atrasado: 'Atrasado' }[f.estado]}</span></td>
                        <td>{f.proxima ? <><span className="informe-cita">{f.proxima.titulo}</span><span className="informe-fecha">{fechaCorta(f.proxima.cuando)}{f.proxima.conHora ? `, ${horaCorta(f.proxima.cuando)}` : ''}</span></> : <span className="informe-fecha">Sin cita</span>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>
            )}

            <section className="stack panel-mascotas" style={{ gap: 'var(--s-12)' }}>
              <h2 className="panel-titulo">Tus mascotas</h2>
              <ul className="list lista-mascotas">
                {mascotas.map((m) => (
                  <li key={m.id}>
                    <Link to={`/mascotas/${m.id}`} className="row">
                      <Avatar ruta={m.photo_path} nombre={m.name} tam={48} />
                      <span className="row-body">
                        <span className="row-title">{m.name}</span>
                        <span className="muted">
                          {[m.owner_id !== session?.user.id && 'Lo cuidas', m.breed, edad(m.birth_date)].filter(Boolean).join(' · ') || 'Sin datos todavía'}
                        </span>
                      </span>
                      <Flecha />
                    </Link>
                  </li>
                ))}
              </ul>
              <button className="btn-texto" style={{ alignSelf: 'flex-start' }} onClick={() => setHoja(true)}>Tengo un código de invitación</button>
            </section>

          {panel && (
            <aside className="panel-hoy">
              <h2 className="panel-titulo">Hoy</h2>
              {panel.eventos.length === 0 ? (
                <p className="vacio">No hay nada programado para hoy. Agrega rutinas o recordatorios en el perfil de cada mascota.</p>
              ) : (
                <ol className="linea-tiempo">
                  {panel.eventos.map((ev) => {
                    const Icono = { comida: Plato, hidratacion: Gota, bano: Banera, recordatorio: Campana, vacuna: Jeringa, tratamiento: Pastilla }[ev.tipo] ?? Huella
                    const esRutina = Boolean(ev.rutina)
                    return (
                      <li key={ev.id} className={`evento${ev.hecho ? ' hecho' : ''}${ev.atrasado && !ev.hecho ? ' atrasado' : ''}`}>
                        <span className="evento-hora">{ev.tipo === 'vacuna' || ev.tipo === 'tratamiento' || (ev.tipo === 'bano' && ev.atrasado) ? 'Hoy' : horaCorta(ev.cuando)}</span>
                        <div className="evento-tarjeta">
                          <span className="evento-icono"><Icono /></span>
                          <Link to={`/mascotas/${ev.petId}#${anclaDe(ev.tipo)}`} className="row-body evento-cuerpo">
                            <span className="row-title">{ev.titulo}</span>
                            <span className="muted">{[ev.mascota, ev.detalle, ev.atrasado && !ev.hecho && ev.tipo !== 'vacuna' && ev.tipo !== 'tratamiento' && 'Atrasado'].filter(Boolean).join(' · ')}</span>
                          </Link>
                          {ev.hecho ? (
                            <span className="evento-listo" aria-label="Hecho">✓</span>
                          ) : esRutina ? (
                            <button className="btn btn-chico btn-ghost" onClick={() => hecho(ev)}>Hecho</button>
                          ) : null}
                        </div>
                      </li>
                    )
                  })}
                </ol>
              )}
            </aside>
          )}
        </div>
      )}

      <Hoja abierta={hoja} titulo="Unirme con un código" onCerrar={() => setHoja(false)}>
        <form className="stack" onSubmit={unirme}>
          <div className="field">
            <label htmlFor="codigo">Código</label>
            <input
              id="codigo"
              className="input codigo-input"
              required
              autoCapitalize="characters"
              autoComplete="off"
              placeholder="ABCD-2345"
              value={codigo}
              onChange={(e) => setCodigo(e.target.value.toUpperCase())}
            />
          </div>
          {errorCodigo && <p className="notice notice-error" role="alert">{errorCodigo}</p>}
          <button className="btn" disabled={uniendo}>{uniendo ? 'Uniéndote…' : 'Unirme'}</button>
          <span className="muted">Te lo pasa el dueño de la mascota desde "Quién cuida a…" en su perfil.</span>
        </form>
      </Hoja>

      <Toast mensaje={toast} onCerrar={cerrarToast} />
    </>
  )
}
