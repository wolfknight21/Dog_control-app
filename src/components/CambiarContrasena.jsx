import { useState } from 'react'
import { esFuerte } from '../lib/contrasena.js'
import { supabase } from '../lib/supabase.js'
import ReglasContrasena from './ReglasContrasena.jsx'

export default function CambiarContrasena({ email, onListo }) {
  const [clave, setClave] = useState('')
  const [repetir, setRepetir] = useState('')
  const [ver, setVer] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState('')

  async function guardar(e) {
    e.preventDefault()
    if (!esFuerte(clave, email)) return setError('La contraseña todavía no cumple todo lo de la lista.')
    if (clave !== repetir) return setError('Las dos contraseñas no son iguales.')
    setEnviando(true)
    setError('')
    const { error } = await supabase.auth.updateUser({ password: clave })
    setEnviando(false)
    if (error) {
      if (/different from the old/i.test(error.message)) return setError('Tiene que ser distinta de la que usas ahora.')
      if (/reauthentication|nonce/i.test(error.message)) return setError('Por seguridad, cierra sesión, vuelve a entrar y cámbiala enseguida.')
      if (/password/i.test(error.message)) return setError('La contraseña es muy débil para el servidor. Prueba una más larga.')
      return setError('No se pudo cambiar. Intenta otra vez.')
    }
    onListo('Contraseña cambiada')
  }

  return (
    <form className="stack" onSubmit={guardar}>
      <div className="field">
        <label htmlFor="nueva-clave">Contraseña nueva</label>
        <div className="clave">
          <input id="nueva-clave" className="input" type={ver ? 'text' : 'password'} autoComplete="new-password" required value={clave} onChange={(e) => setClave(e.target.value)} />
          <button type="button" className="btn-link clave-ver" onClick={() => setVer(!ver)} aria-pressed={ver}>{ver ? 'Ocultar' : 'Ver'}</button>
        </div>
      </div>
      <ReglasContrasena clave={clave} email={email} />
      <div className="field">
        <label htmlFor="repetir-clave">Repítela</label>
        <input id="repetir-clave" className="input" type={ver ? 'text' : 'password'} autoComplete="new-password" required value={repetir} onChange={(e) => setRepetir(e.target.value)} />
        {repetir && repetir !== clave && <span className="texto-alerta">No coincide con la de arriba</span>}
      </div>
      {error && <p className="notice notice-error" role="alert">{error}</p>}
      <button className="btn" disabled={enviando}>{enviando ? 'Guardando…' : 'Cambiar contraseña'}</button>
    </form>
  )
}
