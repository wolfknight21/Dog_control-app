import { useState } from 'react'
import ReglasContrasena from '../components/ReglasContrasena.jsx'
import { esFuerte } from '../lib/contrasena.js'
import { esNativo } from '../lib/plataforma.js'
import { supabase } from '../lib/supabase.js'
import { urlConfirmacion } from '../lib/urls.js'

export default function Login() {
  const [modo, setModo] = useState('entrar') // 'entrar' | 'registro'
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [repetir, setRepetir] = useState('')
  const [ver, setVer] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState('')
  const [aviso, setAviso] = useState('')

  async function onSubmit(e) {
    e.preventDefault()
    if (modo === 'registro') {
      if (!esFuerte(password, email)) return setError('La contraseña todavía no cumple todo lo de la lista.')
      if (password !== repetir) return setError('Las dos contraseñas no son iguales.')
    }
    setEnviando(true)
    setError('')
    setAviso('')
    const { data, error } =
      modo === 'entrar'
        ? await supabase.auth.signInWithPassword({ email, password })
        : await supabase.auth.signUp({ email, password, options: { emailRedirectTo: urlConfirmacion(esNativo) } })
    setEnviando(false)
    if (error) return setError(traducir(error.message))
    if (modo === 'registro' && !data.session) {
      setAviso(esNativo ? 'Te mandamos un correo. Confírmalo y vuelve aquí para entrar.' : 'Te mandamos un correo. Ábrelo para confirmar tu cuenta y luego entra.')
    }
  }

  return (
    <main className="app" style={{ justifyContent: 'center' }}>
      <header className="stack" style={{ gap: 'var(--s-8)' }}>
        <span className="label-caps">Control de mascotas</span>
        <h1>{modo === 'entrar' ? 'Hola de nuevo' : 'Crea tu cuenta'}</h1>
        <p className="muted">Vacunas, baños, comidas y agua de tu mascota, todo en un lugar.</p>
      </header>

      <form className="stack" onSubmit={onSubmit}>
        <div className="field">
          <label htmlFor="email">Correo</label>
          <input id="email" className="input" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="password">Contraseña</label>
          <div className="clave">
            <input
              id="password"
              className="input"
              type={ver ? 'text' : 'password'}
              autoComplete={modo === 'entrar' ? 'current-password' : 'new-password'}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <button type="button" className="btn-link clave-ver" onClick={() => setVer(!ver)} aria-pressed={ver}>
              {ver ? 'Ocultar' : 'Ver'}
            </button>
          </div>
        </div>
        {modo === 'registro' && (
          <>
            <ReglasContrasena clave={password} email={email} />
            <div className="field">
              <label htmlFor="repetir">Repite la contraseña</label>
              <input id="repetir" className="input" type={ver ? 'text' : 'password'} autoComplete="new-password" required value={repetir} onChange={(e) => setRepetir(e.target.value)} />
              {repetir && repetir !== password && <span className="texto-alerta">No coincide con la de arriba</span>}
            </div>
          </>
        )}
        {error && <p className="notice notice-error" role="alert">{error}</p>}
        {aviso && <p className="notice notice-ok">{aviso}</p>}
        <button className="btn" disabled={enviando}>
          {enviando ? 'Un momento…' : modo === 'entrar' ? 'Entrar' : 'Crear cuenta'}
        </button>
      </form>

      <p className="muted">
        {modo === 'entrar' ? '¿Primera vez aquí? ' : '¿Ya tienes cuenta? '}
        <button type="button" className="btn-link" onClick={() => { setModo(modo === 'entrar' ? 'registro' : 'entrar'); setError(''); setAviso('') }}>
          {modo === 'entrar' ? 'Crea tu cuenta' : 'Entra'}
        </button>
      </p>
    </main>
  )
}

function traducir(msg) {
  if (/invalid login/i.test(msg)) return 'El correo o la contraseña no coinciden.'
  if (/already registered/i.test(msg)) return 'Ese correo ya tiene cuenta. Prueba a entrar.'
  if (/email not confirmed/i.test(msg)) return 'Todavía falta confirmar tu correo. Revisa tu bandeja.'
  if (/password/i.test(msg)) return 'La contraseña es muy débil. Usa al menos 10 caracteres con mayúsculas, minúsculas, números y un símbolo.'
  return msg
}
