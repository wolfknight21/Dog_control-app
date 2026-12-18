import { useRef, useState } from 'react'
import { aISO, formatoDiferencia, formatoKg, fechaCorta, hoyISO, sumarDias } from '../lib/fechas.js'
import { proximaHora, proximoBano } from '../lib/rutinas.js'
import { comidaRestante, textoComida } from '../lib/comida.js'
import { zonaHoraria } from '../lib/push.js'
import { supabase } from '../lib/supabase.js'
import { vacunasSugeridas } from '../lib/especies.js'
import { borrarFotos, subirFotoDiario } from '../lib/fotos.js'
import FotoDiario from './FotoDiario.jsx'

function useEnvio(onGuardado) {
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState('')
  async function enviar(fn, explicar) {
    setEnviando(true)
    setError('')
    try {
      const mensaje = await fn()
      onGuardado(mensaje)
    } catch (e) {
      console.error(e)
      setError(explicar?.(e) || 'No se guardó. Intenta otra vez.')
    } finally {
      setEnviando(false)
    }
  }
  return { enviando, error, enviar }
}

function MensajeError({ texto }) {
  return texto ? <p className="notice notice-error" role="alert">{texto}</p> : null
}

function check({ error }) {
  if (error) throw error
}

export function FormVacuna({ petId, especie, vacunas, nombreInicial = '', onGuardado }) {
  const [nombre, setNombre] = useState(nombreInicial)
  const [aplicada, setAplicada] = useState(hoyISO())
  const [proxima, setProxima] = useState('')
  const [lote, setLote] = useState('')
  const [vet, setVet] = useState('')
  const { enviando, error, enviar } = useEnvio(onGuardado)

  const dosisPrevias = vacunas.filter((v) => v.name.toLowerCase() === nombre.trim().toLowerCase()).length

  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault()
        enviar(async () => {
          check(
            await supabase.from('vaccines').insert({
              pet_id: petId,
              name: nombre.trim(),
              dose_number: dosisPrevias + 1,
              applied_on: aplicada,
              next_due_on: proxima || null,
              lot: lote.trim() || null,
              vet: vet.trim() || null,
            }),
          )
          return `Anotada: ${nombre.trim()}, dosis ${dosisPrevias + 1}`
        })
      }}
    >
      <div className="field">
        <label htmlFor="v-nombre">Vacuna *</label>
        <input id="v-nombre" className="input" list="vacunas-comunes" required value={nombre} onChange={(e) => setNombre(e.target.value)} />
        <datalist id="vacunas-comunes">
          {vacunasSugeridas(especie).map((v) => <option key={v} value={v} />)}
        </datalist>
        {nombre.trim() && <span className="muted">Será la dosis {dosisPrevias + 1}</span>}
      </div>
      <div className="field">
        <label htmlFor="v-fecha">Se puso el</label>
        <input id="v-fecha" className="input" type="date" required value={aplicada} onChange={(e) => setAplicada(e.target.value)} />
      </div>
      <div className="field">
        <label htmlFor="v-prox">Siguiente dosis</label>
        <input id="v-prox" className="input" type="date" value={proxima} onChange={(e) => setProxima(e.target.value)} />
        <div className="fila-botones">
          {[
            ['+21 días', 21],
            ['+1 mes', 30],
            ['+1 año', 365],
          ].map(([t, d]) => (
            <button key={t} type="button" className="chip" onClick={() => setProxima(aISO(sumarDias(aplicada, d)))}>
              {t}
            </button>
          ))}
        </div>
      </div>
      <div className="dos-col">
        <div className="field">
          <label htmlFor="v-lote">Lote</label>
          <input id="v-lote" className="input" value={lote} onChange={(e) => setLote(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="v-vet">Veterinaria</label>
          <input id="v-vet" className="input" value={vet} onChange={(e) => setVet(e.target.value)} />
        </div>
      </div>
      <MensajeError texto={error} />
      <button className="btn" disabled={enviando}>{enviando ? 'Guardando…' : '+ Anotar vacuna'}</button>
    </form>
  )
}

const TIPOS_TRAT = {
  desparasitacion_interna: 'Desparasitación interna',
  desparasitacion_externa: 'Desparasitación externa',
  medicamento: 'Medicamento',
  otro: 'Otro',
}
export { TIPOS_TRAT }

// inicial: el registro existente (para editarlo o borrarlo). Sin inicial: uno nuevo.
// Cuando quien mira no puede cambiar lo que otra persona anotó
function NotaPermiso({ permiso }) {
  if (!permiso || permiso.editar) return null
  return <p className="notice notice-alerta">Lo anotó {permiso.autor}. Solo esa persona o el dueño pueden cambiarlo.</p>
}

const TODO = { editar: true, borrar: true }

export function FormTratamiento({ petId, inicial, permiso = TODO, onGuardado }) {
  const editando = Boolean(inicial?.id)
  const [tipo, setTipo] = useState(inicial?.kind ?? 'desparasitacion_interna')
  const [nombre, setNombre] = useState(inicial?.name ?? '')
  const [fecha, setFecha] = useState(inicial?.started_on ?? hoyISO())
  const [cada, setCada] = useState(inicial ? (inicial.every_days ? String(inicial.every_days) : '') : '90')
  const [dosis, setDosis] = useState(inicial?.dose ?? '')
  const [notas, setNotas] = useState(inicial?.notes ?? '')
  const [confirmar, setConfirmar] = useState(false)
  const { enviando, error, enviar } = useEnvio(onGuardado)

  function fila() {
    return {
      kind: tipo,
      name: nombre.trim() || TIPOS_TRAT[tipo],
      dose: dosis.trim() || null,
      started_on: fecha,
      every_days: Number(cada) || null,
      next_due_on: Number(cada) ? aISO(sumarDias(fecha, Number(cada))) : null,
      notes: notas.trim() || null,
    }
  }

  // Repetir: misma pauta, aplicada hoy
  function anotarOtraVez() {
    enviar(async () => {
      const f = { ...fila(), started_on: hoyISO(), notes: null }
      f.next_due_on = f.every_days ? aISO(sumarDias(hoyISO(), f.every_days)) : null
      check(await supabase.from('treatments').insert({ ...f, pet_id: petId }))
      return f.next_due_on ? `Anotado hoy. La siguiente toca el ${fechaCorta(f.next_due_on)}` : 'Anotado hoy'
    })
  }

  function borrar() {
    if (!confirmar) return setConfirmar(true)
    enviar(async () => {
      check(await supabase.from('treatments').delete().eq('id', inicial.id))
      return 'Tratamiento borrado'
    })
  }

  const cadaN = Number(cada) || null
  const proxima = cadaN ? aISO(sumarDias(fecha, cadaN)) : null

  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault()
        enviar(async () => {
          if (editando) {
            check(await supabase.from('treatments').update(fila()).eq('id', inicial.id))
            return 'Cambios guardados'
          }
          check(await supabase.from('treatments').insert({ ...fila(), pet_id: petId }))
          return proxima ? `Anotado. La siguiente toca el ${fechaCorta(proxima)}` : 'Anotado'
        })
      }}
    >
      <div className="field">
        <label htmlFor="t-tipo">Tipo</label>
        <select id="t-tipo" className="input" value={tipo} onChange={(e) => setTipo(e.target.value)}>
          {Object.entries(TIPOS_TRAT).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </div>
      <div className="field">
        <label htmlFor="t-nombre">Producto</label>
        <input id="t-nombre" className="input" placeholder={TIPOS_TRAT[tipo]} value={nombre} onChange={(e) => setNombre(e.target.value)} />
      </div>
      <div className="dos-col">
        <div className="field">
          <label htmlFor="t-fecha">Se dio el</label>
          <input id="t-fecha" className="input" type="date" required value={fecha} onChange={(e) => setFecha(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="t-cada">Repetir cada (días)</label>
          <input id="t-cada" className="input" type="number" min="1" inputMode="numeric" placeholder="No se repite" value={cada} onChange={(e) => setCada(e.target.value)} />
        </div>
      </div>
      {proxima && <span className="muted">Siguiente: {fechaCorta(proxima)}</span>}
      <div className="field">
        <label htmlFor="t-dosis">Dosis</label>
        <input id="t-dosis" className="input" placeholder="1 pastilla, 2 ml…" value={dosis} onChange={(e) => setDosis(e.target.value)} />
      </div>
      <div className="field">
        <label htmlFor="t-notas">Notas</label>
        <textarea id="t-notas" className="input" rows={2} value={notas} onChange={(e) => setNotas(e.target.value)} />
      </div>
      <MensajeError texto={error} />
      <NotaPermiso permiso={editando ? permiso : null} />
      {(!editando || permiso.editar) && (
        <button className="btn" disabled={enviando}>{enviando ? 'Guardando…' : editando ? 'Guardar cambios' : '+ Anotar'}</button>
      )}
      {editando && (
        <>
          <button type="button" className="btn btn-ghost" disabled={enviando} onClick={anotarOtraVez}>
            Se lo di hoy otra vez
          </button>
          {permiso.borrar && (
            <button type="button" className="btn btn-peligro" disabled={enviando} onClick={borrar}>
              {confirmar ? 'Sí, borrar este registro' : 'Borrar'}
            </button>
          )}
        </>
      )}
    </form>
  )
}

export function FormPeso({ petId, ultimo, onGuardado }) {
  const [kilos, setKilos] = useState('')
  const [fecha, setFecha] = useState(hoyISO())
  const [notas, setNotas] = useState('')
  const { enviando, error, enviar } = useEnvio(onGuardado)

  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault()
        const kg = Number(kilos.replace(',', '.'))
        enviar(async () => {
          if (!(kg > 0)) throw new Error('kg')
          check(await supabase.from('weights').insert({ pet_id: petId, kg, measured_on: fecha, notes: notas.trim() || null }))
          const base = `Anotado: ${formatoKg(kg)}`
          return ultimo ? `${base} · ${formatoDiferencia(kg - ultimo.kg)} desde el ${fechaCorta(ultimo.measured_on)}` : base
        })
      }}
    >
      <div className="field">
        <label htmlFor="p-kg">Kilos *</label>
        <input id="p-kg" className="input" inputMode="decimal" pattern="[0-9]+([.,][0-9]{1,2})?" required autoFocus placeholder={ultimo ? String(ultimo.kg).replace('.', ',') : '18,5'} value={kilos} onChange={(e) => setKilos(e.target.value)} />
      </div>
      <div className="field">
        <label htmlFor="p-fecha">Fecha del pesaje</label>
        <input id="p-fecha" className="input" type="date" required value={fecha} onChange={(e) => setFecha(e.target.value)} />
      </div>
      <div className="field">
        <label htmlFor="p-notas">Nota</label>
        <input id="p-notas" className="input" placeholder="Cómo lo ves de cuerpo" value={notas} onChange={(e) => setNotas(e.target.value)} />
      </div>
      <MensajeError texto={error} />
      <button className="btn" disabled={enviando}>{enviando ? 'Guardando…' : '+ Anotar peso'}</button>
    </form>
  )
}

// inicial: la rutina existente (para verla, editarla o borrarla). ultimo: su último "Hecho".
export function FormRutina({ petId, tipoInicial = 'comida', inicial, ultimo, permiso = TODO, onGuardado }) {
  const editando = Boolean(inicial?.id)
  const tipoBase = inicial?.kind ?? tipoInicial
  const [tipo, setTipo] = useState(tipoBase)
  const [etiqueta, setEtiqueta] = useState(inicial?.label ?? '')
  const [cantidad, setCantidad] = useState(inicial?.amount ?? '')
  const [horas, setHoras] = useState(
    inicial?.times?.length ? inicial.times.map((h) => h.slice(0, 5)) : tipoBase === 'hidratacion' ? ['08:00', '14:00', '20:00'] : ['08:00', '18:00'],
  )
  const [cada, setCada] = useState(inicial?.every_days ? String(inicial.every_days) : '15')
  const ultimoBanoInicial = ultimo ? aISO(new Date(ultimo)) : hoyISO()
  const [ultimoBano, setUltimoBano] = useState(ultimoBanoInicial)
  const [avisar, setAvisar] = useState(inicial ? Boolean(inicial.notify) : true)
  const [saco, setSaco] = useState(inicial?.bag_kg ? String(inicial.bag_kg) : '')
  const [abierto, setAbierto] = useState(inicial?.bag_opened_on ?? hoyISO())
  const [confirmar, setConfirmar] = useState(false)
  const { enviando, error, enviar } = useEnvio(onGuardado)

  // Cada pestaña (comida, agua, baño) tiene su propio nombre, cantidad y horas.
  // Al cambiar de pestaña se guarda lo escrito y se trae lo de la otra, sin mezclarlos.
  const borradores = useRef({})
  function cambiarTipo(t) {
    if (t === tipo) return
    borradores.current[tipo] = { etiqueta, cantidad, horas }
    const b = borradores.current[t]
    setTipo(t)
    setEtiqueta(b?.etiqueta ?? '')
    setCantidad(b?.cantidad ?? '')
    setHoras(b?.horas ?? (t === 'hidratacion' ? ['08:00', '14:00', '20:00'] : ['08:00', '18:00']))
  }

  function borrar() {
    if (!confirmar) return setConfirmar(true)
    enviar(async () => {
      check(await supabase.from('routines').delete().eq('id', inicial.id))
      return 'Rutina borrada'
    })
  }

  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault()
        enviar(async () => {
          const esBano = tipo === 'bano'
          const horasOk = esBano ? [] : [...new Set(horas.filter(Boolean))].sort()
          const proxima = esBano ? proximoBano(ultimoBano, Number(cada)) : proximaHora(horasOk)
          const fila = {
            kind: tipo,
            label: etiqueta.trim() || null,
            amount: esBano ? null : cantidad.trim() || null,
            times: horasOk,
            every_days: esBano ? Number(cada) : null,
            next_due_at: proxima?.toISOString() ?? null,
            notify: avisar,
            tz: zonaHoraria(),
            // Solo se mandan si hay saco (o lo había): así las rutinas siguen guardando aunque falte la 0006
            ...(tipo === 'comida' && Number(saco.replace(',', '.')) > 0
              ? { bag_kg: Number(saco.replace(',', '.')), bag_opened_on: abierto }
              : inicial?.bag_kg
                ? { bag_kg: null, bag_opened_on: null }
                : {}),
          }
          let id = inicial?.id
          if (editando) {
            check(await supabase.from('routines').update(fila).eq('id', id))
          } else {
            const { data, error } = await supabase.from('routines').insert({ ...fila, pet_id: petId }).select('id').single()
            if (error) throw error
            id = data.id
          }
          // Baño: el último baño se guarda como un "Hecho" en esa fecha
          if (esBano && (!editando || ultimoBano !== ultimoBanoInicial || !ultimo)) {
            const done = new Date(`${ultimoBano}T10:00:00`)
            check(await supabase.from('routine_logs').insert({ routine_id: id, pet_id: petId, done_at: done.toISOString() }))
          }
          return editando ? 'Cambios guardados' : 'Rutina creada'
        }, (e) =>
          String(e?.message).includes('bag_')
            ? 'Falta actualizar la base de datos (0006_comida_y_diario.sql).'
            : String(e?.message).includes('tz')
              ? 'Falta actualizar la base de datos (0005_rutinas_y_limite.sql).'
              : null,
        )
      }}
    >
      <div className="segmentos" role="radiogroup" aria-label="Tipo de rutina">
        {[
          ['comida', 'Comida'],
          ['hidratacion', 'Agua'],
          ['bano', 'Baño'],
        ].map(([k, t]) => (
          <button key={k} type="button" role="radio" aria-checked={tipo === k} className={`segmento${tipo === k ? ' activo' : ''}`} onClick={() => cambiarTipo(k)}>
            {t}
          </button>
        ))}
      </div>

      <div className="field">
        <label htmlFor="r-etq">Nombre</label>
        <input
          id="r-etq"
          className="input"
          placeholder={tipo === 'bano' ? 'Baño con champú' : tipo === 'comida' ? 'Croquetas' : 'Cambiar el agua'}
          value={etiqueta}
          onChange={(e) => setEtiqueta(e.target.value)}
        />
      </div>

      {tipo === 'bano' ? (
        <div className="dos-col">
          <div className="field">
            <label htmlFor="r-cada">Cada (días)</label>
            <input id="r-cada" className="input" type="number" min="1" required value={cada} onChange={(e) => setCada(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="r-ult">Último baño</label>
            <input id="r-ult" className="input" type="date" required value={ultimoBano} onChange={(e) => setUltimoBano(e.target.value)} />
          </div>
        </div>
      ) : (
        <>
          <div className="field">
            <label htmlFor="r-cant">Cantidad</label>
            <input id="r-cant" className="input" placeholder={tipo === 'comida' ? '250 g' : '1 litro'} value={cantidad} onChange={(e) => setCantidad(e.target.value)} />
          </div>
          <fieldset className="field sin-borde">
            <legend>Horas</legend>
            <div className="horas">
              {horas.map((h, i) => (
                <span key={i} className="hora">
                  <input
                    className="input"
                    type="time"
                    aria-label={`Hora ${i + 1}`}
                    value={h}
                    onChange={(e) => setHoras((hs) => hs.map((x, j) => (j === i ? e.target.value : x)))}
                  />
                  {horas.length > 1 && (
                    <button type="button" className="icono" aria-label="Quitar hora" onClick={() => setHoras((hs) => hs.filter((_, j) => j !== i))}>
                      ×
                    </button>
                  )}
                </span>
              ))}
              <button type="button" className="chip" onClick={() => setHoras((hs) => [...hs, '12:00'])}>+ Hora</button>
            </div>
          </fieldset>
        </>
      )}

      {tipo === 'comida' && (
        <fieldset className="field sin-borde">
          <legend>Saco de comida (opcional)</legend>
          <div className="dos-col">
            <div className="field">
              <label htmlFor="r-saco">Pesa (kg)</label>
              <input id="r-saco" className="input" inputMode="decimal" placeholder="15" value={saco} onChange={(e) => setSaco(e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="r-abierto">Lo abriste el</label>
              <input id="r-abierto" className="input" type="date" max={hoyISO()} value={abierto} onChange={(e) => setAbierto(e.target.value)} />
            </div>
          </div>
          {editando && saco && (
            <button type="button" className="chip" style={{ alignSelf: 'flex-start' }} onClick={() => setAbierto(hoyISO())}>Abrí uno nuevo hoy</button>
          )}
          <span className="muted">{textoComida(comidaRestante({ kind: 'comida', bag_kg: Number(saco.replace(',', '.')), bag_opened_on: abierto, amount: cantidad, times: horas.filter(Boolean) })) ?? 'Con el peso del saco te avisamos antes de que se acabe.'}</span>
        </fieldset>
      )}

      <label className="check">
        <input type="checkbox" checked={avisar} onChange={(e) => setAvisar(e.target.checked)} />
        Avisarme cuando toque
      </label>

      <MensajeError texto={error} />
      <button className="btn" disabled={enviando}>{enviando ? 'Guardando…' : editando ? 'Guardar cambios' : 'Crear rutina'}</button>
      {editando && permiso.borrar && (
        <button type="button" className="btn btn-peligro" disabled={enviando} onClick={borrar}>
          {confirmar ? 'Sí, borrar esta rutina' : 'Borrar rutina'}
        </button>
      )}
    </form>
  )
}

export const LIMITE_RECORDATORIOS = 10

function aHoraLocal(iso) {
  const f = new Date(iso)
  return `${String(f.getHours()).padStart(2, '0')}:${String(f.getMinutes()).padStart(2, '0')}`
}

export function FormRecordatorio({ petId, inicial, permiso = TODO, onGuardado }) {
  const editando = Boolean(inicial)
  const [titulo, setTitulo] = useState(inicial?.title ?? '')
  const [fecha, setFecha] = useState(inicial ? aISO(new Date(inicial.remind_at)) : aISO(sumarDias(new Date(), 1)))
  const [hora, setHora] = useState(inicial ? aHoraLocal(inicial.remind_at) : '09:00')
  const [notas, setNotas] = useState(inicial?.notes ?? '')
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState('')
  const [confirmar, setConfirmar] = useState(false)

  async function guardar(e) {
    e.preventDefault()
    const cuando = new Date(`${fecha}T${hora}:00`)
    if (cuando <= new Date()) return setError('Esa fecha y hora ya pasaron.')
    setEnviando(true)
    setError('')
    const fila = { title: titulo.trim(), notes: notas.trim() || null, remind_at: cuando.toISOString(), notified_at: null }
    const { error } = editando
      ? await supabase.from('reminders').update(fila).eq('id', inicial.id)
      : await supabase.from('reminders').insert({ ...fila, pet_id: petId })
    setEnviando(false)
    if (error) {
      return setError(
        error.message?.includes('LIMITE_RECORDATORIOS')
          ? `Ya tienes ${LIMITE_RECORDATORIOS} recordatorios pendientes. Marca alguno como listo o bórralo para crear otro.`
          : 'No se guardó. Intenta otra vez.',
      )
    }
    onGuardado(editando ? `Cambiado: te avisamos el ${fechaCorta(fecha)} a las ${hora}` : `Te avisamos el ${fechaCorta(fecha)} a las ${hora}`)
  }

  async function borrar() {
    if (!confirmar) return setConfirmar(true)
    setEnviando(true)
    const { error } = await supabase.from('reminders').delete().eq('id', inicial.id)
    setEnviando(false)
    if (error) return setError('No se pudo borrar. Intenta otra vez.')
    onGuardado('Recordatorio borrado')
  }

  return (
    <form className="stack" onSubmit={guardar}>
      <div className="field">
        <label htmlFor="rec-titulo">¿Qué hay que recordar? *</label>
        <input id="rec-titulo" className="input" required placeholder="Cita con la veterinaria, comprar croquetas…" value={titulo} onChange={(e) => setTitulo(e.target.value)} />
      </div>
      <div className="dos-col">
        <div className="field">
          <label htmlFor="rec-fecha">Día</label>
          <input id="rec-fecha" className="input" type="date" required min={hoyISO()} value={fecha} onChange={(e) => setFecha(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="rec-hora">Hora</label>
          <input id="rec-hora" className="input" type="time" required value={hora} onChange={(e) => setHora(e.target.value)} />
        </div>
      </div>
      <div className="field">
        <label htmlFor="rec-notas">Nota</label>
        <input id="rec-notas" className="input" placeholder="Llevar el carné" value={notas} onChange={(e) => setNotas(e.target.value)} />
      </div>
      <MensajeError texto={error} />
      <button className="btn" disabled={enviando}>{enviando ? 'Guardando…' : editando ? 'Guardar cambios' : '+ Crear recordatorio'}</button>
      {editando && permiso.borrar && (
        <button type="button" className="btn btn-peligro" disabled={enviando} onClick={borrar}>
          {confirmar ? 'Sí, borrar este recordatorio' : 'Borrar recordatorio'}
        </button>
      )}
    </form>
  )
}

// Diario de salud: qué pasó, cuándo y una foto opcional
export function FormDiario({ petId, inicial, permiso = TODO, onGuardado }) {
  const editando = Boolean(inicial?.id)
  const [fecha, setFecha] = useState(inicial?.happened_on ?? hoyISO())
  const [texto, setTexto] = useState(inicial?.text ?? '')
  const [archivo, setArchivo] = useState(null)
  const [vista, setVista] = useState(null)
  const [quitar, setQuitar] = useState(false)
  const [confirmar, setConfirmar] = useState(false)
  const { enviando, error, enviar } = useEnvio(onGuardado)
  const fotoActual = quitar ? null : inicial?.photo_path

  function elegir(e) {
    const f = e.target.files?.[0]
    if (!f) return
    setArchivo(f)
    setVista(URL.createObjectURL(f))
    setQuitar(false)
  }

  function borrar() {
    if (!confirmar) return setConfirmar(true)
    enviar(async () => {
      check(await supabase.from('journal_entries').delete().eq('id', inicial.id))
      await borrarFotos([inicial.photo_path]).catch(() => {})
      return 'Nota borrada'
    })
  }

  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault()
        enviar(async () => {
          let ruta = fotoActual ?? null
          if (archivo) ruta = await subirFotoDiario(petId, archivo)
          const fila = { happened_on: fecha, text: texto.trim(), photo_path: ruta }
          if (editando) check(await supabase.from('journal_entries').update(fila).eq('id', inicial.id))
          else check(await supabase.from('journal_entries').insert({ ...fila, pet_id: petId }))
          // la foto anterior ya no se usa
          if (editando && inicial.photo_path && inicial.photo_path !== ruta) await borrarFotos([inicial.photo_path]).catch(() => {})
          return editando ? 'Cambios guardados' : 'Anotado en el diario'
        }, (e) => (String(e?.message).includes('journal_entries') ? 'Falta actualizar la base de datos (0006_comida_y_diario.sql).' : null))
      }}
    >
      <div className="field">
        <label htmlFor="d-texto">¿Qué pasó? *</label>
        <textarea id="d-texto" className="input" rows={3} required maxLength={1000} placeholder="Vomitó después de comer, se rasca la oreja izquierda…" value={texto} onChange={(e) => setTexto(e.target.value)} />
      </div>
      <div className="field">
        <label htmlFor="d-fecha">Día</label>
        <input id="d-fecha" className="input" type="date" required max={hoyISO()} value={fecha} onChange={(e) => setFecha(e.target.value)} />
      </div>
      <div className="diario-foto">
        {vista ? <img src={vista} alt="Foto elegida" /> : fotoActual ? <FotoDiario ruta={fotoActual} /> : null}
        <label className="btn btn-ghost btn-chico">
          {vista || fotoActual ? 'Cambiar foto' : 'Agregar foto'}
          <input type="file" accept="image/*" hidden onChange={elegir} />
        </label>
        {(vista || fotoActual) && (
          <button type="button" className="btn-link" onClick={() => { setArchivo(null); setVista(null); setQuitar(true) }}>Quitar</button>
        )}
      </div>
      <MensajeError texto={error} />
      <NotaPermiso permiso={editando ? permiso : null} />
      {(!editando || permiso.editar) && (
        <button className="btn" disabled={enviando}>{enviando ? 'Guardando…' : editando ? 'Guardar cambios' : 'Anotar en el diario'}</button>
      )}
      {editando && permiso.borrar && (
        <button type="button" className="btn btn-peligro" disabled={enviando} onClick={borrar}>
          {confirmar ? 'Sí, borrar esta nota' : 'Borrar nota'}
        </button>
      )}
    </form>
  )
}
