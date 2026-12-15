import { useState } from 'react'
import { esNativo } from '../lib/plataforma.js'
import { supabase } from '../lib/supabase.js'
import { urlConfirmacion } from '../lib/urls.js'

export default function Login() {
  const [modo, setModo] = useState('entrar') // 'entrar' | 'registro'
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState('')
  const [aviso, setAviso] = useState('')

  async function onSubmit(e) {
    e.preventDefault()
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
        <p className="muted">Vacunas, baños, comidas y agua de tu perro, todo en un lugar.</p>
      </header>

      <form className="stack" onSubmit={onSubmit}>
        <div className="field">
          <label htmlFor="email">Correo</label>
          <input id="email" className="input" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="password">Contraseña</label>
          <input
            id="password"
            className="input"
            type="password"
            minLength={6}
            autoComplete={modo === 'entrar' ? 'current-password' : 'new-password'}
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        {error && <p className="notice notice-error" role="alert">{error}</p>}
        {aviso && <p className="notice notice-ok">{aviso}</p>}
        <button className="btn" disabled={enviando}>
          {enviando ? 'Un momento…' : modo === 'entrar' ? 'Entrar' : 'Crear cuenta'}
        </button>
      </form>

      <p className="muted">
        {modo === 'entrar' ? '¿Primera vez aquí? ' : '¿Ya tienes cuenta? '}
        <button type="button" className="btn-link" onClick={() => setModo(modo === 'entrar' ? 'registro' : 'entrar')}>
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
  if (/password/i.test(msg)) return 'La contraseña necesita al menos 6 caracteres.'
  return msg
}
