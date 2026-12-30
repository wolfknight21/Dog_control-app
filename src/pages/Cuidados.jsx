import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import Avatar from '../components/Avatar.jsx'
import { FormDiario, FormPeso, FormRecordatorio, FormRutina, FormTratamiento, FormVacuna, LIMITE_RECORDATORIOS, TIPOS_TRAT } from '../components/Formularios.jsx'
import AvisoActivar from '../components/AvisoActivar.jsx'
import Hoja from '../components/Hoja.jsx'
import { Banera, Bascula, Campana, Documento, Escudo, Flecha, Gota, Info, Jeringa, Pastilla, Plato } from '../components/Iconos.jsx'
import Toast from '../components/Toast.jsx'
import { diasHasta, edad, fechaCorta, formatoDiferencia, formatoKg, horaCorta, textoDias } from '../lib/fechas.js'
import { proximaDeRutina, proximoBano } from '../lib/rutinas.js'
import { comidaRestante, textoComida } from '../lib/comida.js'
import { cambioBrusco } from '../lib/peso.js'
import CurvaPeso from '../components/CurvaPeso.jsx'
import FotoDiario from '../components/FotoDiario.jsx'
import { sincronizarAvisos } from '../lib/avisosNativos.js'
import { supabase } from '../lib/supabase.js'
import { especieNombre } from '../lib/especies.js'
import { useAuth } from '../auth/AuthProvider.jsx'
import Familia from '../components/Familia.jsx'
import FotoHeroe from '../components/FotoHeroe.jsx'
import { integrantes, nombreDe } from '../lib/familia.js'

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
  const { session } = useAuth()
  const uid = session?.user.id

  const cargar = useCallback(async () => {
    const [pet, vac, trat, peso, rut, logs, rec, recTotal, diario, familia] = await Promise.all([
      supabase.from('pets').select('*').eq('id', id).single(),
      supabase.from('vaccines').select('*').eq('pet_id', id),
      supabase.from('treatments').select('*').eq('pet_id', id),
      supabase.from('weights').select('*').eq('pet_id', id).order('measured_on', { ascending: false }).order('created_at', { ascending: false }).limit(60),
      supabase.from('routines').select('*').eq('pet_id', id).eq('active', true).order('created_at'),
      supabase.from('routine_logs').select('routine_id, done_at, owner_id').eq('pet_id', id).order('done_at', { ascending: false }).limit(200),
      supabase.from('reminders').select('*').eq('pet_id', id).eq('done', false).order('remind_at'),
      supabase.from('reminders').select('id', { count: 'exact', head: true }).eq('done', false).eq('owner_id', uid),
      supabase.from('journal_entries').select('*').eq('pet_id', id).order('happened_on', { ascending: false }).order('created_at', { ascending: false }),
      integrantes(id),
    ])
    if (pet.error) return setError('No encontramos esta mascota.')
    const ultimoLog = {}
    const ultimoPor = {}
    for (const l of logs.data ?? []) {
      if (ultimoLog[l.routine_id]) continue
      ultimoLog[l.routine_id] = l.done_at
      ultimoPor[l.routine_id] = l.owner_id
    }
    setD({ pet: pet.data, vacunas: vac.data ?? [], tratamientos: trat.data ?? [], pesos: peso.data ?? [], rutinas: rut.data ?? [], ultimoLog, recordatorios: rec.data ?? [], recordatoriosTotal: recTotal.count ?? 0, diario: diario.data ?? [], familia, ultimoPor })
  }, [id, uid])

  useEffect(() => {
    cargar()
  }, [cargar])

  // Al llegar desde el panel con #seccion, bajar hasta ella cuando ya cargó y marcarla un momento
  const listo = Boolean(d)
  useEffect(() => {
    const ancla = location.hash.slice(1)
    if (!listo || !ancla) return
    const el = document.getElementById(ancla)
    if (!el) return
    // Las fotos y la gráfica terminan de cargar después y mueven la página: se vuelve a ajustar
    const bajar = () => el.scrollIntoView({ behavior: 'smooth', block: 'start' })
    const tiempos = [0, 500, 1200].map((ms) => setTimeout(bajar, ms))
    el.classList.add('seccion-resaltada')
    const t = setTimeout(() => el.classList.remove('seccion-resaltada'), 2200)
    return () => [...tiempos, t].forEach(clearTimeout)
  }, [listo, location.hash])

  useEffect(() => {
    if (location.state?.aviso) navigate(location.pathname + location.hash, { replace: true, state: null })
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
  const esDueno = pet.owner_id === uid
  const persona = (userId) => nombreDe(d.familia?.find((i) => i.user_id === userId))
  // Lo que anotó otra persona solo lo cambia ella o el dueño
  const permiso = (fila) => {
    const propio = esDueno || !fila?.owner_id || fila.owner_id === uid
    return { editar: propio, borrar: propio, autor: persona(fila?.owner_id) }
  }
  const compartida = (d.familia?.length ?? 1) > 1
  const brusco = cambioBrusco(pesos)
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
    // En la base de datos, con candado: si otra persona lo acaba de marcar no se duplica
    const { data, error } = await supabase.rpc('marcar_hecho', { r: r.id })
    if (error) {
      // Sin la migración 0007: como antes
      const ahora = new Date()
      await supabase.from('routine_logs').insert({ routine_id: r.id, pet_id: pet.id, done_at: ahora.toISOString() })
      if (r.kind === 'bano' && r.every_days) {
        await supabase.from('routines').update({ next_due_at: proximoBano(ahora, r.every_days).toISOString() }).eq('id', r.id)
      }
    }
    const fila = data?.[0]
    if (fila && !fila.nuevo) {
      setToast(fila.por === uid ? `Ya lo habías marcado a las ${horaCorta(fila.done_at)}` : `Ya lo hizo ${persona(fila.por)} a las ${horaCorta(fila.done_at)}`)
    } else {
      setToast(r.kind === 'bano' ? `Baño anotado. El siguiente toca en ${r.every_days} días` : 'Anotado')
    }
    cargar()
    sincronizarAvisos()
  }

  const bio = [especieNombre(pet.species), pet.breed, edad(pet.birth_date)].filter(Boolean).join(' · ')

  return (
    <>
      <header className="topbar">
        <Link to="/" className="volver" aria-label="Volver">‹</Link>
        <span className="titulo-pantalla">Cuidados</span>
        <span style={{ width: 32 }} />
      </header>

      <div className="cuidados-arriba">
      <div className="stack perfil-tarjeta">
      <FotoHeroe ruta={pet.photo_path} nombre={pet.name} />
      {/* Encabezado tipo perfil */}
      <section className="perfil">
        <div className="perfil-info">
          <h1 className="perfil-nombre titulo-grande">{pet.name}</h1>
          <p className="perfil-bio">{bio || especieNombre(pet.species)}</p>
          {pet.microchip && <p className="muted">Microchip {pet.microchip}</p>}
          <p className="perfil-stats">
            <span><b>{d.vacunas.length}</b> {d.vacunas.length === 1 ? 'vacuna' : 'vacunas'}</span>
            <span><b>{d.tratamientos.length}</b> {d.tratamientos.length === 1 ? 'tratamiento' : 'tratamientos'}</span>
            {ultimoPeso && <span><b>{formatoKg(ultimoPeso.kg)}</b> de peso</span>}
          </p>
        </div>
        <Avatar ruta={pet.photo_path} nombre={pet.name} tam={88} anillo />
      </section>
      <div className={esDueno ? 'dos-col' : 'stack'}>
        {esDueno && <Link to={`/mascotas/${pet.id}/editar`} className="btn btn-secundario">Editar perfil</Link>}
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
          <span className="muted">Vacunas, tratamientos, pesos y diario, listo para imprimir o guardar en PDF</span>
        </span>
        <Flecha />
      </Link>
      <button className="list row row-boton" onClick={() => setHoja({ tipo: 'familia' })}>
        <span className="badge badge-azul" aria-hidden="true">{compartida ? d.familia.length : '+'}</span>
        <span className="row-body">
          <span className="row-title">Quién cuida a {pet.name}</span>
          <span className="muted">
            {compartida
              ? d.familia.map((i) => (i.es_yo ? 'Tú' : nombreDe(i))).join(', ')
              : esDueno ? 'Invita a tu familia para que anoten y marquen Hecho' : 'Solo tú'}
          </span>
        </span>
        <Flecha />
      </button>
      </div>
      </div>

      {/* Atajos de colores a cada sección  */}
      <nav className="mosaicos" aria-label="Ir a">
        {[
          ['vacunas', 'Vacunas', `${d.vacunas.length} anotadas`, Jeringa, 'tono-rosa'],
          ['desparasitacion', 'Desparasitación', `${d.tratamientos.length} anotados`, Pastilla, 'tono-verde'],
          ['peso', 'Peso', ultimoPeso ? formatoKg(ultimoPeso.kg) : 'Sin pesajes', Bascula, 'tono-ambar'],
          ['rutinas', 'Rutinas', `${rutinas.length} activas`, Plato, 'tono-azul'],
        ].map(([ancla, titulo, sub, Icono, tono]) => (
          <a key={ancla} href={`#${ancla}`} className={`mosaico ${tono}`} onClick={(e) => { e.preventDefault(); document.getElementById(ancla)?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }}>
            <span className="tarjeta-icono"><Icono /></span>
            <b>{titulo}</b>
            <span>{sub}</span>
            <span className="mosaico-flecha" aria-hidden="true">↗</span>
          </a>
        ))}
      </nav>

      <div className="cuidados-grid">
      {/* Columna del día a día */}
      <div className="cuidados-col">
      {/* Rutinas */}
      <Seccion id="rutinas" titulo="Rutinas" accion="+ Rutina" onAccion={() => setHoja({ tipo: 'rutina' })}>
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
              const comida = comidaRestante(r)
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
                      {ultimoLog[r.id] && (
                        <span className="muted">
                          Última vez: {fechaCorta(ultimoLog[r.id])}, {horaCorta(ultimoLog[r.id])}
                          {compartida && d.ultimoPor[r.id] && ` · ${d.ultimoPor[r.id] === uid ? 'tú' : persona(d.ultimoPor[r.id])}`}
                        </span>
                      )}
                      {comida && <span className={comida.quedan <= 5 ? 'texto-alerta' : 'muted'}>{textoComida(comida)}</span>}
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

      {/* Recordatorios con día y hora */}
      <Seccion
        id="recordatorios"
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

      {/* Diario de salud */}
      <Seccion id="diario" titulo="Diario de salud" accion="+ Nota" onAccion={() => setHoja({ tipo: 'diario' })}>
        {d.diario.length === 0 ? (
          <Vacio texto="Anota lo raro que notes: vómitos, rasquidos, cojera. Le sirve a tu veterinaria y sale en el carné." />
        ) : (
          <ul className="list">
            {d.diario.slice(0, 5).map((n) => (
              <li key={n.id}>
                <button className="row row-boton diario-fila" onClick={() => setHoja({ tipo: 'diario', inicial: n })}>
                  <span className="row-body">
                    <span className="muted">{fechaCorta(n.happened_on)}</span>
                    <span className="diario-texto">{n.text}</span>
                  </span>
                  {n.photo_path && <FotoDiario ruta={n.photo_path} chica />}
                  <Flecha />
                </button>
              </li>
            ))}
            <li className="row">
              <span className="muted">¿Algo mal escrito? Toca la nota para corregirla o borrarla.</span>
            </li>
            {d.diario.length > 5 && (
              <li className="row">
                <Link to={`/mascotas/${pet.id}/carne`} className="muted">
                  {d.diario.length - 5 === 1 ? '1 nota más' : `${d.diario.length - 5} notas más`} en el carné
                </Link>
              </li>
            )}
          </ul>
        )}
      </Seccion>
      </div>

      {/* Columna de salud */}
      <div className="cuidados-col">
      {/* Vacunas */}
      <Seccion id="vacunas" titulo="Su pauta" accion="+ Vacuna" onAccion={() => setHoja({ tipo: 'vacuna' })}>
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

      {/* Tratamientos */}
      <Seccion id="desparasitacion" titulo="Desparasitación" accion="+ Tratamiento" onAccion={() => setHoja({ tipo: 'tratamiento' })}>
        {tratamientos.length === 0 ? (
          <Vacio texto={`${TIPOS_TRAT.desparasitacion_interna} y externa, pastillas, lo que le des.`} />
        ) : (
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
          </ul>
        )}
      </Seccion>

      {/* Peso con su curva */}
      <Seccion id="peso" titulo="Peso" accion="+ Peso" onAccion={() => setHoja({ tipo: 'peso' })}>
        <ul className="list">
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
          {pesos.length >= 2 && (
            <li className="curva-fila">
              <CurvaPeso pesos={pesos} />
            </li>
          )}
        </ul>
        {brusco && (
          <p className="notice notice-alerta" role="status">
            {brusco.texto}
          </p>
        )}
        {pesos.length === 1 && <p className="muted">Con dos pesajes o más verás aquí cómo cambia su peso.</p>}
      </Seccion>
      </div>
      </div>

      <p className="nota">
        <Info />
        <span>Las fechas son una guía. Quien decide es tu veterinaria, que conoce a {pet.name} y la ley de tu país.</span>
      </p>

      <Hoja
        abierta={Boolean(hoja)}
        titulo={hoja?.tipo === 'recordatorio' && hoja.inicial ? 'Editar recordatorio' : hoja?.tipo === 'tratamiento' && hoja.inicial ? 'Editar tratamiento' : hoja?.tipo === 'rutina' && hoja.inicial ? 'Editar rutina' : hoja?.tipo === 'diario' ? (hoja.inicial ? 'Editar nota' : 'Nueva nota del diario') : hoja?.tipo === 'familia' ? `Quién cuida a ${pet.name}` : { vacuna: 'Anotar vacuna', tratamiento: 'Anotar tratamiento', peso: 'Anotar peso', rutina: 'Nueva rutina', recordatorio: 'Nuevo recordatorio' }[hoja?.tipo] ?? ''}
        onCerrar={() => setHoja(null)}
      >
        {hoja?.tipo === 'vacuna' && <FormVacuna petId={pet.id} especie={pet.species} vacunas={d.vacunas} nombreInicial={hoja.nombre} onGuardado={guardado} />}
        {hoja?.tipo === 'tratamiento' && <FormTratamiento key={hoja.inicial?.id ?? 'nuevo'} petId={pet.id} inicial={hoja.inicial} permiso={permiso(hoja.inicial)} onGuardado={guardado} />}
        {hoja?.tipo === 'peso' && <FormPeso petId={pet.id} ultimo={ultimoPeso} onGuardado={guardado} />}
        {hoja?.tipo === 'recordatorio' && <FormRecordatorio key={hoja.inicial?.id ?? 'nuevo'} petId={pet.id} inicial={hoja.inicial} permiso={permiso(hoja.inicial)} onGuardado={guardado} />}
        {hoja?.tipo === 'diario' && <FormDiario key={hoja.inicial?.id ?? 'nueva'} petId={pet.id} inicial={hoja.inicial} permiso={permiso(hoja.inicial)} onGuardado={guardado} />}
        {hoja?.tipo === 'familia' && <Familia pet={pet} lista={d.familia} esDueno={esDueno} onCambio={cargar} onAviso={setToast} />}
        {hoja?.tipo === 'rutina' && <FormRutina key={hoja.inicial?.id ?? 'nueva'} petId={pet.id} tipoInicial={hoja.tipoRutina} inicial={hoja.inicial} ultimo={hoja.inicial ? ultimoLog[hoja.inicial.id] : null} permiso={permiso(hoja.inicial)} onGuardado={guardado} />}
      </Hoja>

      <Toast mensaje={toast} onCerrar={cerrarToast} />
    </>
  )
}

function Seccion({ id, titulo, accion, onAccion, children }) {
  return (
    <section id={id} className="stack seccion" style={{ gap: 'var(--s-12)' }}>
      <div className="seccion-cabecera">
        <h2 className="panel-titulo">{titulo}</h2>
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
