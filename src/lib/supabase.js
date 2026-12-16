import { createClient } from '@supabase/supabase-js'

// Si llegamos desde el enlace del correo de confirmación, lo anotamos antes de que
// Supabase limpie la URL. Así mostramos "¡Creaste tu cuenta exitosamente!" aunque
// Supabase nos mande a la página principal (Site URL) en vez de /cuenta-confirmada.
const llegada = window.location.hash + window.location.search
if (/type=signup|type=email/.test(llegada) || (/error_description/.test(llegada) && /otp_expired|access_denied/.test(llegada))) {
  sessionStorage.setItem('llegada-confirmacion', llegada)
}

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

if (!url || !key) {
  throw new Error('Faltan VITE_SUPABASE_URL o VITE_SUPABASE_PUBLISHABLE_KEY. Revisa tu .env.local')
}

export const supabase = createClient(url, key, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
})
