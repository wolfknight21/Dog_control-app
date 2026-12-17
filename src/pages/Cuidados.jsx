import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import Avatar from '../components/Avatar.jsx'
import { FormPeso, FormRecordatorio, FormRutina, FormTratamiento, FormVacuna, LIMITE_RECORDATORIOS, TIPOS_TRAT } from '../components/Formularios.jsx'
import AvisoActivar from '../components/AvisoActivar.jsx'
import Hoja from '../components/Hoja.jsx'
import { Banera, Bascula, Campana, Documento, Escudo, Flecha, Gota, Info, Jeringa, Pastilla, Plato } from '../components/Iconos.jsx'
import Toast from '../components/Toast.jsx'
import { diasHasta, edad, fechaCorta, formatoDiferencia, formatoKg, horaCorta, textoDias } from '../lib/fechas.js'
import { proximaDeRutina, proximoBano } from '../lib/rutinas.js'
import { sincronizarAvisos } from '../lib/avisosNativos.js'
import { supabase } from '../lib/supabase.js'

const PRONTO = 14
const MAX_TRATAMIENTOS = 10 // en la lista; el historial completo queda en el carné

function estado(dias) {
  if (dias === null) return 'neutro'
  if (dias < 0) return 'vencido'
  if (dias <= PRONTO) return 'pronto'
  return 'ok'
}

// Agrupa filas por nombre: la última aplicación manda la próxima fecha.
function agrupar(filas, fechaCampo) {
  const grupos = new Map()
  for (const f of filas) {
    const clave = f.name.trim().toLowerCase()
    const g = grupos.get(clave) ?? { name: f.name, filas: [] }
    g.filas.push(f)
    grupos.set(clave, g)
  }
  return [...grupos.values()]
    .map((g) => {
      g.filas.sort((a, b) => (a[fechaCampo] < b[fechaCampo] ? 1 : -1))
      const ultima = g.filas[0]
      return { ...g, ultima, dias: diasHasta(ultima.next_due_on) }
    })
    .sort((a, b) => (a.dias ?? 99999) - (b.dias ?? 99999))
}

export default function Cuidados() {
  const { id } = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const [d, setD] = useState(null)
  const [error, setError] = useState('')
  const [hoja, setHoja] = useState(null) // { tipo, ...extra }
  const [toast, setToast] = useState(location.state?.aviso ?? '')

  const cargar = useCallback(async () => {
    const [pet, vac, trat, peso, rut, logs, rec, recTotal] = await Promise.all([
      supabase.from('pets').select('*').eq('id', id).single(),
      supabase.from('vaccines').select('*').eq('pet_id', id),
      supabase.from('treatments').select('*').eq('pet_id', id),
      supabase.from('weights').select('*').eq('pet_id', id).order('measured_on', { ascending: false }).order('created_at', { ascending: false }).limit(10),
      supabase.from('routines').select('*').eq('pet_id', id).eq('active', true).order('created_at'),
      supabase.from('routine_logs').select('routine_id, done_at').eq('pet_id', id).order('done_at', { ascending: false }).limit(200),
      supabase.from('reminders').select('*').eq('pet_id', id).eq('done', false).order('remind_at'),
      supabase.from('reminders').select('id', { count: 'exact', head: true }).eq('done', false),
    ])
    if (pet.error) return setError('No encontramos esta mascota.')
    const ultimoLog = {}
    for (const l of logs.data ?? []) ultimoLog[l.routine_id] ??= l.done_at
    setD({ pet: pet.data, vacunas: vac.data ?? [], tratamientos: trat.data ?? [], pesos: peso.data ?? [], rutinas: rut.data ?? [], ultimoLog, recordatorios: rec.data ?? [], recordatoriosTotal: recTotal.count ?? 0 })
  }, [id])

  useEffect(() => {
    cargar()
  }, [cargar])

  useEffect(() => {
    if (location.state?.aviso) navigate(location.pathname, { replace: true, state: null })
  }, [location, navigate])

  const vacunas = useMemo(() => (d ? agrupar(d.vacunas, 'applied_on') : []), [d])
  const tratamientosTodos = useMemo(() => (d ? agrupar(d.tratamientos, 'started_on') : []), [d])
  // Solo los 10 más recientes (por la última vez que se dio); los más viejos salen de la lista
  const tratamientos = useMemo(() => {
    const recientes = [...tratamientosTodos].sort((a, b) => (a.ultima.started_on < b.ultima.started_on ? 1 : -1)).slice(0, MAX_TRATAMIENTOS)
    return tratamientosTodos.filter((g) => recientes.includes(g))
  }, [tratamientosTodos])
  const ocultos = tratamientosTodos.length - tratamientos.length
  const cerrarToast = useCallback(() => setToast(''), [])

  if (error) return <p className="notice notice-error">{error}</p>
  if (!d) return <p className="muted">Cargando…</p>

  const { pet, pesos, rutinas, ultimoLog } = d
  const ultimoPeso = pesos[0]
  const pendientes = [...vacunas, ...tratamientos].filter((g) => g.dias !== null && g.dias <= PRONTO)
  const vencidos = pendientes.filter((g) => g.dias < 0)

  function guardado(mensaje) {
    setHoja(null)
    setToast(mensaje)
    cargar()
    sincronizarAvisos()
  }

  async function recordatorioListo(r) {
    await supabase.from('reminders').update({ done: true }).eq('id', r.id)
    setToast('Listo, quitado de la lista')
    cargar()
    sincronizarAvisos()
  }

  async function hecho(r) {
    const ahora = new Date()
    await supabase.from('routine_logs').insert({ routine_id: r.id, pet_id: pet.id, done_at: ahora.toISOString() })
    if (r.kind === 'bano' && r.every_days) {
      await supabase.from('routines').update({ next_due_at: proximoBano(ahora, r.every_days).toISOString() }).eq('id', r.id)
    }
    setToast(r.kind === 'bano' ? `Baño anotado. El siguiente toca en ${r.every_days} días` : 'Anotado')
    cargar()
    sincronizarAvisos()
  }

  const bio = [pet.species === 'perro' ? 'Perro' : pet.species, pet.breed, edad(pet.birth_date)].filter(Boolean).join(' · ')

  return (
    <>
      <header className="topbar">
        <Link to="/" className="volver" aria-label="Volver">‹</Link>
        <span className="titulo-pantalla">Cuidados</span>
        <span style={{ width: 32 }} />
      </header>

      <div className="cuidados-arriba">
      <div className="stack">
      {/* Encabezado tipo perfil */}
      <section className="perfil">
        <div className="perfil-info">
          <h1 className="perfil-nombre">{pet.name}</h1>
          <p className="perfil-bio">{bio || 'Perro'}</p>
          {pet.microchip && <p className="muted">Microchip {pet.microchip}</p>}
          <p className="perfil-stats">
            <span><b>{d.vacunas.length}</b> {d.vacunas.length === 1 ? 'vacuna' : 'vacunas'}</span>
            <span><b>{d.tratamientos.length}</b> {d.tratamientos.length === 1 ? 'tratamiento' : 'tratamientos'}</span>
            {ultimoPeso && <span><b>{formatoKg(ultimoPeso.kg)}</b></span>}
          </p>
        </div>
        <Avatar ruta={pet.photo_path} nombre={pet.name} tam={88} anillo />
      </section>
      <div className="dos-col">
        <Link to={`/mascotas/${pet.id}/editar`} className="btn btn-secundario">Editar perfil</Link>
        <button className="btn btn-ghost" onClick={() => setHoja({ tipo: 'peso' })}>Anotar peso</button>
      </div>

      </div>

      <div className="stack">
      <AvisoActivar />

      {/* Resumen */}
      <div className={`resumen resumen-${vencidos.length ? 'vencido' : pendientes.length ? 'pronto' : 'ok'}`}>
        <span className="label-caps">{vencidos.length ? 'Hay algo atrasado' : pendientes.length ? 'Se acerca algo' : 'Todo en orden'}</span>
        <p>
          {vencidos.length
            ? `${vencidos.map((g) => g.name).join(', ')} ya ${vencidos.length === 1 ? 'pasó' : 'pasaron'} de fecha.`
            : pendientes.length
              ? `${pendientes[0].name}: ${textoDias(pendientes[0].dias).toLowerCase()}.`
              : vacunas.length
                ? 'No hay nada pendiente en las próximas dos semanas.'
                : 'Anota sus vacunas para saber cuándo le toca la siguiente.'}
        </p>
      </div>

      <Link to={`/mascotas/${pet.id}/carne`} className="list row">
        <span className="badge badge-rosa"><Documento /></span>
        <span className="row-body">
          <span className="row-title">Ver el carné</span>
          <span className="muted">Vacunas, tratamientos y pesos, listo para imprimir o guardar en PDF</span>
        </span>
        <Flecha />
      </Link>
      </div>
      </div>

      <div className="cuidados-grid">
      {/* Vacunas */}
      <Seccion titulo="Su pauta" accion="+ Vacuna" onAccion={() => setHoja({ tipo: 'vacuna' })}>
        {vacunas.length === 0 ? (
          <Vacio texto="Todavía no hay vacunas anotadas." />
        ) : (
          <ul className="list">
            {vacunas.map((g) => (
              <li key={g.name}>
                <button className="row row-boton" onClick={() => setHoja({ tipo: 'vacuna', nombre: g.name })}>
                  <span className={`badge badge-${g.name.toLowerCase().startsWith('rabia') ? 'azul' : 'rosa'}`}>
                    {g.name.toLowerCase().startsWith('rabia') ? <Escudo /> : <Jeringa />}
                  </span>
                  <span className="row-body">
                    <span className="row-title">{g.name}</span>
                    <span className="muted">
                      {[g.ultima.next_due_on && textoDias(g.dias), `${g.filas.length} ${g.filas.length === 1 ? 'dosis puesta' : 'dosis puestas'}`, g.ultima.next_due_on && fechaCorta(g.ultima.next_due_on)]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  </span>
                  <Estado dias={g.dias} />
                  <Flecha />
                </button>
              </li>
            ))}
          </ul>
        )}
      </Seccion>

      {/* Tratamientos y peso */}
      <Seccion titulo="Desparasitación y peso" accion="+ Tratamiento" onAccion={() => setHoja({ tipo: 'tratamiento' })}>
        <ul className="list">
          {tratamientos.map((g) => (
            <li key={g.name}>
              <button className="row row-boton" onClick={() => setHoja({ tipo: 'tratamiento', inicial: g.ultima })}>
                <span className="badge badge-verde"><Pastilla /></span>
                <span className="row-body">
                  <span className="row-title">{g.name}</span>
                  <span className="muted">
                    La última: {fechaCorta(g.ultima.started_on)}
                    {g.ultima.next_due_on && ` · siguiente ${fechaCorta(g.ultima.next_due_on)}`}
                  </span>
                </span>
                <Estado dias={g.dias} />
                <Flecha />
              </button>
            </li>
          ))}
          {ocultos > 0 && (
            <li className="row">
              <Link to={`/mascotas/${pet.id}/carne`} className="muted">
                {ocultos === 1 ? '1 tratamiento más antiguo' : `${ocultos} tratamientos más antiguos`} en el carné
              </Link>
            </li>
          )}
          <li>
            <button className="row row-boton" onClick={() => setHoja({ tipo: 'peso' })}>
              <span className="badge badge-ambar"><Bascula /></span>
              <span className="row-body">
                <span className="row-title">{ultimoPeso ? `Peso: ${formatoKg(ultimoPeso.kg)}` : 'Peso'}</span>
                <span className="muted">
                  {ultimoPeso
                    ? [fechaCorta(ultimoPeso.measured_on), pesos[1] && `${formatoDiferencia(ultimoPeso.kg - pesos[1].kg)} desde el anterior`].filter(Boolean).join(' · ')
                    : 'Anota el primer pesaje'}
                </span>
              </span>
              <Flecha />
            </button>
          </li>
        </ul>
        {tratamientos.length === 0 && <p className="muted">{TIPOS_TRAT.desparasitacion_interna} y externa, pastillas, lo que le des.</p>}
      </Seccion>

      {/* Recordatorios con día y hora */}
      <Seccion
        titulo="Recordatorios"
        accion={d.recordatoriosTotal >= LIMITE_RECORDATORIOS ? `${LIMITE_RECORDATORIOS} de ${LIMITE_RECORDATORIOS}` : '+ Recordatorio'}
        onAccion={() => (d.recordatoriosTotal >= LIMITE_RECORDATORIOS ? setToast(`Llegaste al máximo de ${LIMITE_RECORDATORIOS} recordatorios pendientes. Marca alguno como listo o bórralo.`) : setHoja({ tipo: 'recordatorio' }))}
      >
        {d.recordatorios.length === 0 ? (
          <Vacio texto="Para algo puntual: una cita, comprar comida, recoger un análisis." />
        ) : (
          <ul className="list">
            {d.recordatorios.map((r) => {
              const pasado = new Date(r.remind_at) < new Date()
              return (
                <li key={r.id} className="row row-doble">
                  <button className="row-boton row-principal" onClick={() => setHoja({ tipo: 'recordatorio', inicial: r })} aria-label={`Editar ${r.title}`}>
                    <span className={`badge badge-${pasado ? 'ambar' : 'rosa'}`}><Campana /></span>
                    <span className="row-body">
                      <span className="row-title">{r.title}</span>
                      <span className="muted">{[`${fechaCorta(r.remind_at)}, ${horaCorta(r.remind_at)}`, r.notes].filter(Boolean).join(' · ')}</span>
                    </span>
                    {pasado && <span className="punto punto-pronto" title="Ya pasó" />}
                  </button>
                  <button className="btn btn-chico btn-ghost" onClick={() => recordatorioListo(r)}>Listo</button>
                </li>
              )
            })}
          </ul>
        )}
      </Seccion>

      {/* Rutinas */}
      <Seccion titulo="Rutinas" accion="+ Rutina" onAccion={() => setHoja({ tipo: 'rutina' })}>
        {rutinas.length === 0 ? (
          <div className="atajos">
            <button className="chip" onClick={() => setHoja({ tipo: 'rutina', tipoRutina: 'comida' })}>+ Comidas</button>
            <button className="chip" onClick={() => setHoja({ tipo: 'rutina', tipoRutina: 'hidratacion' })}>+ Agua</button>
            <button className="chip" onClick={() => setHoja({ tipo: 'rutina', tipoRutina: 'bano' })}>+ Baño</button>
          </div>
        ) : (
          <ul className="list">
            {rutinas.map((r) => {
              const proxima = proximaDeRutina(r, ultimoLog[r.id])
              const Icono = r.kind === 'bano' ? Banera : r.kind === 'comida' ? Plato : Gota
              const nombre = r.label || (r.kind === 'bano' ? 'Baño' : r.kind === 'comida' ? 'Comida' : 'Agua')
              const detalle =
                r.kind === 'bano'
                  ? [`Cada ${r.every_days} días`, proxima && `${textoDias(diasHasta(proxima))}`.toLowerCase()]
                  : [r.times.map((h) => h.slice(0, 5)).join(', '), r.amount]
              return (
                <li key={r.id} className="row row-doble">
                  <button className="row-boton row-principal" onClick={() => setHoja({ tipo: 'rutina', inicial: r })} aria-label={`Editar ${nombre}`}>
                    <span className={`badge badge-${r.kind === 'comida' ? 'ambar' : 'azul'}`}><Icono /></span>
                    <span className="row-body">
                      <span className="row-title">{nombre}</span>
                      <span className="muted">{detalle.filter(Boolean).join(' · ')}</span>
                      {ultimoLog[r.id] && <span className="muted">Última vez: {fechaCorta(ultimoLog[r.id])}, {horaCorta(ultimoLog[r.id])}</span>}
                      {!r.notify && <span className="muted">Sin aviso</span>}
                    </span>
                    {r.kind === 'bano' && proxima && <Estado dias={diasHasta(proxima)} />}
                  </button>
                  <button className="btn btn-chico btn-ghost" onClick={() => hecho(r)}>Hecho</button>
                </li>
              )
            })}
          </ul>
        )}
      </Seccion>
      </div>

      <p className="nota">
        <Info />
        <span>Las fechas son una guía. Quien decide es tu veterinaria, que conoce a {pet.name} y la ley de tu país.</span>
      </p>

      <Hoja
        abierta={Boolean(hoja)}
        titulo={hoja?.tipo === 'recordatorio' && hoja.inicial ? 'Editar recordatorio' : hoja?.tipo === 'tratamiento' && hoja.inicial ? 'Editar tratamiento' : hoja?.tipo === 'rutina' && hoja.inicial ? 'Editar rutina' : { vacuna: 'Anotar vacuna', tratamiento: 'Anotar tratamiento', peso: 'Anotar peso', rutina: 'Nueva rutina', recordatorio: 'Nuevo recordatorio' }[hoja?.tipo] ?? ''}
        onCerrar={() => setHoja(null)}
      >
        {hoja?.tipo === 'vacuna' && <FormVacuna petId={pet.id} vacunas={d.vacunas} nombreInicial={hoja.nombre} onGuardado={guardado} />}
        {hoja?.tipo === 'tratamiento' && <FormTratamiento key={hoja.inicial?.id ?? 'nuevo'} petId={pet.id} inicial={hoja.inicial} onGuardado={guardado} />}
        {hoja?.tipo === 'peso' && <FormPeso petId={pet.id} ultimo={ultimoPeso} onGuardado={guardado} />}
        {hoja?.tipo === 'recordatorio' && <FormRecordatorio key={hoja.inicial?.id ?? 'nuevo'} petId={pet.id} inicial={hoja.inicial} onGuardado={guardado} />}
        {hoja?.tipo === 'rutina' && <FormRutina key={hoja.inicial?.id ?? 'nueva'} petId={pet.id} tipoInicial={hoja.tipoRutina} inicial={hoja.inicial} ultimo={hoja.inicial ? ultimoLog[hoja.inicial.id] : null} onGuardado={guardado} />}
      </Hoja>

      <Toast mensaje={toast} onCerrar={cerrarToast} />
    </>
  )
}

function Seccion({ titulo, accion, onAccion, children }) {
  return (
    <section className="stack" style={{ gap: 'var(--s-12)' }}>
      <div className="seccion-cabecera">
        <h2>{titulo}</h2>
        <button className="btn-texto" onClick={onAccion}>{accion}</button>
      </div>
      {children}
    </section>
  )
}

function Vacio({ texto }) {
  return <p className="vacio">{texto}</p>
}

function Estado({ dias }) {
  const e = estado(dias)
  if (e === 'neutro' || e === 'ok') return null
  return <span className={`punto punto-${e}`} title={e === 'vencido' ? 'Atrasado' : 'Pronto'} />
}
