import { useState } from 'react'
import { useAuth } from '../auth/AuthProvider.jsx'
import { supabase } from '../lib/supabase.js'
import { getTheme, setTheme } from '../lib/theme.js'

export default function Ajustes() {
  const { session } = useAuth()
  const [tema, setTemaLocal] = useState(getTheme())

  function cambiarTema(e) {
    setTemaLocal(e.target.value)
    setTheme(e.target.value)
  }

  return (
    <>
      <h1>Ajustes</h1>
      <ul className="list">
        <li className="row">
          <div className="row-body">
            <div className="row-title">Cuenta</div>
            <div className="muted">{session?.user.email}</div>
          </div>
        </li>
        <li className="row">
          <div className="row-body">
            <label htmlFor="tema" className="row-title">Tema</label>
          </div>
          <select id="tema" className="select-pill" value={tema} onChange={cambiarTema}>
            <option value="sistema">Como el teléfono</option>
            <option value="claro">Claro</option>
            <option value="oscuro">Oscuro</option>
          </select>
        </li>
      </ul>
      <button className="btn btn-ghost" onClick={() => supabase.auth.signOut()}>Cerrar sesión</button>
    </>
  )
}
