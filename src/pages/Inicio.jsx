import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase.js'

export default function Inicio() {
  const [mascotas, setMascotas] = useState([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')
  const [nombre, setNombre] = useState('')
  const [raza, setRaza] = useState('')
  const [nacimiento, setNacimiento] = useState('')
  const [guardando, setGuardando] = useState(false)

  async function cargar() {
    const { data, error } = await supabase.from('pets').select('id, name, breed, birth_date').order('created_at')
    if (error) setError('No pudimos traer tus mascotas. ¿Ya corriste el SQL de Supabase?')
    else setMascotas(data)
    setCargando(false)
  }

  useEffect(() => {
    cargar()
  }, [])

  async function agregar(e) {
    e.preventDefault()
    setGuardando(true)
    setError('')
    const { error } = await supabase.from('pets').insert({
      name: nombre.trim(),
      breed: raza.trim() || null,
      birth_date: nacimiento || null,
    })
    setGuardando(false)
    if (error) return setError('No se guardó. Intenta otra vez.')
    setNombre('')
    setRaza('')
    setNacimiento('')
    cargar()
  }

  return (
    <>
      <header className="topbar">
        <h1>Tus perros</h1>
      </header>

      {error && <p className="notice notice-error" role="alert">{error}</p>}

      {cargando ? (
        <p className="muted">Cargando…</p>
      ) : mascotas.length === 0 ? (
        <p className="muted">Aún no tienes mascotas registradas. Empieza con la primera.</p>
      ) : (
        <ul className="list">
          {mascotas.map((m) => (
            <li key={m.id} className="row">
              <span className="badge" aria-hidden="true">{m.name.slice(0, 1).toUpperCase()}</span>
              <div className="row-body">
                <div className="row-title">{m.name}</div>
                <div className="muted">{[m.breed, edad(m.birth_date)].filter(Boolean).join(' · ') || 'Sin datos todavía'}</div>
              </div>
            </li>
          ))}
        </ul>
      )}

      <section className="stack">
        <h2>Agregar mascota</h2>
        <form className="stack" onSubmit={agregar}>
          <div className="field">
            <label htmlFor="nombre">Nombre</label>
            <input id="nombre" className="input" required value={nombre} onChange={(e) => setNombre(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="raza">Raza</label>
            <input id="raza" className="input" placeholder="Mestiza, labrador…" value={raza} onChange={(e) => setRaza(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="nacimiento">Fecha de nacimiento</label>
            <input id="nacimiento" className="input" type="date" value={nacimiento} onChange={(e) => setNacimiento(e.target.value)} />
          </div>
          <button className="btn" disabled={guardando}>{guardando ? 'Guardando…' : '+ Agregar'}</button>
        </form>
      </section>
    </>
  )
}

function edad(fecha) {
  if (!fecha) return ''
  const n = new Date(fecha)
  const hoy = new Date()
  let anios = hoy.getFullYear() - n.getFullYear()
  if (hoy < new Date(hoy.getFullYear(), n.getMonth(), n.getDate())) anios--
  if (anios >= 1) return `${anios} ${anios === 1 ? 'año' : 'años'}`
  const meses = Math.max(0, (hoy.getFullYear() - n.getFullYear()) * 12 + hoy.getMonth() - n.getMonth())
  return `${meses} ${meses === 1 ? 'mes' : 'meses'}`
}
