import { supabase } from './supabase.js'

const KEY = 'tema'
const VALIDOS = ['claro', 'oscuro', 'sistema']

// 'claro' | 'oscuro' | 'sistema'
export function getTheme() {
  // Sin elección guardada (persona nueva o aún sin entrar) arranca en claro
  return localStorage.getItem(KEY) || 'claro'
}

export function setTheme(value) {
  localStorage.setItem(KEY, value)
  applyStoredTheme()
  window.dispatchEvent(new Event('tema-cambio'))
}

export function applyStoredTheme() {
  const value = getTheme()
  const root = document.documentElement
  if (value === 'sistema') root.removeAttribute('data-tema')
  else root.setAttribute('data-tema', value)
}

// El tema también se guarda en la cuenta, así se mantiene en otro navegador o en el teléfono
export async function guardarTemaEnCuenta(value) {
  const { error } = await supabase.auth.updateUser({ data: { tema: value } })
  return !error
}

// Al entrar, se trae el tema de la cuenta (pregunta al servidor, no a la sesión guardada)
export async function traerTemaDeCuenta() {
  const { data } = await supabase.auth.getUser()
  const tema = data?.user?.user_metadata?.tema
  if (VALIDOS.includes(tema) && tema !== getTheme()) setTheme(tema)
}
