import { createContext, useContext, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase.js'
import { traerTemaDeCuenta } from '../lib/theme.js'

const AuthContext = createContext({ session: null, loading: true, nombre: '', setNombre: () => {} })

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [loading, setLoading] = useState(true)
  const [nombre, setNombre] = useState('')
  const uid = session?.user.id

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setLoading(false)
    })
    const { data: sub } = supabase.auth.onAuthStateChange((_event, next) => setSession(next))
    return () => sub.subscription.unsubscribe()
  }, [])

  // El nombre que pone en Ajustes (tabla profiles). Si no hay o falta la 0007, queda vacío.
  useEffect(() => {
    let vivo = true
    if (!uid) {
      setNombre('')
      return
    }
    traerTemaDeCuenta()
    supabase.from('profiles').select('name').eq('id', uid).maybeSingle().then(({ data }) => vivo && setNombre(data?.name ?? ''))
    return () => {
      vivo = false
    }
  }, [uid])

  return <AuthContext.Provider value={{ session, loading, nombre, setNombre }}>{children}</AuthContext.Provider>
}

export function useAuth() {
  return useContext(AuthContext)
}

// "Milo" si puso nombre; si no, la parte del correo antes de la @
export function nombreVisible(nombre, session) {
  return nombre || session?.user.email?.split('@')[0] || ''
}
