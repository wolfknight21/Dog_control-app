import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import Avatar from '../components/Avatar.jsx'
import { TIPOS_TRAT } from '../components/Formularios.jsx'
import { aFecha, edad, fechaCorta, formatoKg, hoyISO } from '../lib/fechas.js'
import { imprimir } from '../lib/impresion.js'
import { esNativo } from '../lib/plataforma.js'
import CurvaPeso from '../components/CurvaPeso.jsx'
import FotoDiario from '../components/FotoDiario.jsx'
import { supabase } from '../lib/supabase.js'
import { especieNombre } from '../lib/especies.js'

// Edad de la mascota en una fecha concreta, corta: "14 sem", "1 a", "5 a".
function edadEn(nacimiento, fecha) {
  const n = aFecha(nacimiento)
  const f = aFecha(fecha)
  if (!n || !f) return ''
  const dias = Math.round((f - n) / 86400000)
  if (dias < 0) return ''
  if (dias < 120) return `${Math.floor(dias / 7)} sem`
  if (dias < 365) return `${Math.floor(dias / 30)} m`
  return `${Math.floor(dias / 365)} a`
}

export default function Carne() {
  const { id } = useParams()
  const [d, setD] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    Promise.all([
      supabase.from('pets').select('*').eq('id', id).single(),
      supabase.from('vaccines').select('*').eq('pet_id', id).order('applied_on'),
      supabase.from('treatments').select('*').eq('pet_id', id).order('started_on', { ascending: false }),
      supabase.from('weights').select('*').eq('pet_id', id).order('measured_on', { ascending: false }).limit(60),
      supabase.from('journal_entries').select('*').eq('pet_id', id).order('happened_on', { ascending: false }).limit(30),
    ]).then(([pet, vac, trat, peso, diario]) => {
      if (pet.error) return setError('No encontramos esta mascota.')
      setD({ pet: pet.data, vacunas: vac.data ?? [], tratamientos: trat.data ?? [], pesos: peso.data ?? [], diario: diario.data ?? [] })
    })
  }, [id])

  useEffect(() => {
    if (d) document.title = `Carné de ${d.pet.name}`
    return () => {
      document.title = 'Control de mascotas'
    }
  }, [d])

  if (error) return <p className="notice notice-error">{error}</p>
  if (!d) return <p className="muted">Cargando…</p>

  const { pet, vacunas, tratamientos, pesos } = d

  const grupos = []
  for (const v of vacunas) {
    let g = grupos.find((x) => x.name.toLowerCase() === v.name.toLowerCase())
    if (!g) grupos.push((g = { name: v.name, dosis: [] }))
    g.dosis.push(v)
  }
  const hoy = hoyISO()
  const proximas = grupos
    .map((g) => ({ name: g.name, fecha: g.dosis.at(-1).next_due_on }))
    .filter((x) => x.fecha)
    .sort((a, b) => (a.fecha < b.fecha ? -1 : 1))
  const alDia = grupos.filter((g) => !g.dosis.at(-1).next_due_on || g.dosis.at(-1).next_due_on >= hoy).length
  const siguiente = proximas.find((x) => x.fecha >= hoy)

  const ultimoPorTratamiento = []
  for (const t of tratamientos) {
    if (!ultimoPorTratamiento.some((x) => x.name.toLowerCase() === t.name.toLowerCase())) ultimoPorTratamiento.push(t)
  }
  const siguienteTrat = ultimoPorTratamiento
    .filter((t) => t.next_due_on && t.next_due_on >= hoy)
    .sort((a, b) => (a.next_due_on < b.next_due_on ? -1 : 1))[0]

  const bio = [especieNombre(pet.species), pet.breed, edad(pet.birth_date)].filter(Boolean).join(' · ')

  return (
    <>
      <header className="topbar no-imprimir">
        <Link to={`/mascotas/${pet.id}`} className="volver" aria-label="Volver">‹</Link>
        <span className="titulo-pantalla">Carné</span>
        <span style={{ width: 32 }} />
      </header>

      <button className="btn no-imprimir" onClick={() => imprimir(`Carné de ${pet.name}`).catch(() => setError('No se pudo abrir la impresión. Intenta otra vez.'))}>
        Imprimir o guardar PDF
      </button>
      {esNativo && <p className="muted no-imprimir">En la ventana que se abre, elige la impresora <b>Guardar como PDF</b>.</p>}

      <article className="carne">
        <header className="carne-cabecera">
          <div className="carne-titulo">
            <Avatar ruta={pet.photo_path} nombre={pet.name} tam={72} />
            <div>
              <h1 className="carne-nombre">{pet.name}</h1>
              <p className="muted">{bio}</p>
            </div>
          </div>
          <div className="carne-sello">
            <span className="carne-etiqueta">Carné de vacunación</span>
            <span className="muted">Estado al <b>{fechaCorta(hoy)}</b></span>
          </div>
        </header>

        <p className="carne-resumen">
          {grupos.length === 0
            ? 'Todavía no hay vacunas anotadas.'
            : <>
                Tiene al día <b>{alDia}</b> de sus <b>{grupos.length}</b> vacunas.
                {siguiente && <> La próxima es <b>{siguiente.name}</b>, el <b>{fechaCorta(siguiente.fecha)}</b>.</>}
                {siguienteTrat && <> {siguienteTrat.name} toca el <b>{fechaCorta(siguienteTrat.next_due_on)}</b>.</>}
              </>}
        </p>

        <div className="carne-cuerpo">
          <section className="carne-ficha">
            <h2 className="carne-seccion">Ficha</h2>
            <Dato valor={[especieNombre(pet.species), pet.breed].filter(Boolean).join(' · ')} etiqueta={pet.size ? `Porte ${pet.size}` : 'Especie y raza'} />
            {pet.sex && <Dato valor={pet.sex === 'hembra' ? 'Hembra' : 'Macho'} etiqueta="Sexo" />}
            {pet.birth_date && <Dato valor={edad(pet.birth_date)} etiqueta={`Nació el ${fechaCorta(pet.birth_date)}`} />}
            {pesos[0] && <Dato valor={formatoKg(pesos[0].kg)} etiqueta={`Último pesaje, ${fechaCorta(pesos[0].measured_on)}`} />}
            {pet.microchip && <Dato valor={pet.microchip} etiqueta="Microchip" />}
            {pet.notes && <Dato valor={pet.notes} etiqueta="Notas" />}
          </section>

          <section className="carne-tablas">
            <h2 className="carne-seccion">Vacunas</h2>
            {grupos.length === 0 ? (
              <p className="muted">Sin registros.</p>
            ) : (
              <table className="carne-tabla">
                <thead>
                  <tr><th>Dosis</th><th>Fecha</th><th>Edad</th><th>Lote</th></tr>
                </thead>
                {grupos.map((g) => (
                  <tbody key={g.name}>
                    <tr className="carne-grupo">
                      <th colSpan={2}>{g.name}</th>
                      <td colSpan={2} className="derecha muted">{g.dosis.at(-1).next_due_on && `Siguiente: ${fechaCorta(g.dosis.at(-1).next_due_on)}`}</td>
                    </tr>
                    {g.dosis.map((v, i) => (
                      <tr key={v.id}>
                        <td><span className="punto punto-ok" /> {v.dose_number ?? i + 1}</td>
                        <td>{fechaCorta(v.applied_on)}</td>
                        <td>{edadEn(pet.birth_date, v.applied_on)}</td>
                        <td>{v.lot ?? ''}</td>
                      </tr>
                    ))}
                  </tbody>
                ))}
              </table>
            )}

            <h2 className="carne-seccion">Desparasitación y tratamientos</h2>
            {tratamientos.length === 0 ? (
              <p className="muted">Sin registros.</p>
            ) : (
              <table className="carne-tabla">
                <thead>
                  <tr><th>Producto</th><th>Fecha</th><th>Tipo</th><th>Siguiente</th></tr>
                </thead>
                <tbody>
                  {tratamientos.slice(0, 12).map((t) => (
                    <tr key={t.id}>
                      <td>{t.name}</td>
                      <td>{fechaCorta(t.started_on)}</td>
                      <td>{TIPOS_TRAT[t.kind]?.replace('Desparasitación ', '') ?? ''}</td>
                      <td>{t.next_due_on ? fechaCorta(t.next_due_on) : ''}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {pesos.length > 0 && (
              <>
                <h2 className="carne-seccion">Pesajes</h2>
                {pesos.length >= 2 && <CurvaPeso pesos={pesos} interactiva={false} />}
                <table className="carne-tabla">
                  <tbody>
                    {pesos.slice(0, 6).map((p) => (
                      <tr key={p.id}><td>{fechaCorta(p.measured_on)}</td><td className="derecha">{formatoKg(p.kg)}</td></tr>
                    ))}
                  </tbody>
                </table>
              </>
            )}

            {d.diario.length > 0 && (
              <>
                <h2 className="carne-seccion">Diario de salud</h2>
                <table className="carne-tabla carne-diario">
                  <tbody>
                    {d.diario.map((n) => (
                      <tr key={n.id}>
                        <td className="nowrap">{fechaCorta(n.happened_on)}</td>
                        <td>
                          {n.text}
                          {n.photo_path && <FotoDiario ruta={n.photo_path} chica />}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </>
            )}
          </section>
        </div>
      </article>
    </>
  )
}

function Dato({ valor, etiqueta }) {
  return (
    <div className="carne-dato">
      <b>{valor}</b>
      <span className="muted">{etiqueta}</span>
    </div>
  )
}
