import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Avatar from '../components/Avatar.jsx'
import AvisoActivar from '../components/AvisoActivar.jsx'
import { Flecha } from '../components/Iconos.jsx'
import { edad } from '../lib/fechas.js'
import { supabase } from '../lib/supabase.js'

export default function Inicio() {
  const [mascotas, setMascotas] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    supabase
      .from('pets')
      .select('id, name, breed, birth_date, photo_path')
      .order('created_at')
      .then(({ data, error }) => {
        if (error) setError('No pudimos traer tus mascotas. ¿Ya corriste el SQL de Supabase?')
        setMascotas(data ?? [])
      })
  }, [])

  return (
    <>
      <header className="topbar">
        <h1>Tus perros</h1>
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
        </div>
      ) : (
        <ul className="list lista-mascotas">
          {mascotas.map((m) => (
            <li key={m.id}>
              <Link to={`/mascotas/${m.id}`} className="row">
                <Avatar ruta={m.photo_path} nombre={m.name} tam={48} />
                <span className="row-body">
                  <span className="row-title">{m.name}</span>
                  <span className="muted">{[m.breed, edad(m.birth_date)].filter(Boolean).join(' · ') || 'Sin datos todavía'}</span>
                </span>
                <Flecha />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
