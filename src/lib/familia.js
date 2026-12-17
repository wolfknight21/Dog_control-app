// Cuidar en familia: integrantes, invitaciones y nombres
import { supabase } from './supabase.js'
import { WEB_PUBLICA } from './urls.js'

export async function integrantes(petId) {
  const { data, error } = await supabase.rpc('integrantes', { p: petId })
  return error ? null : data // null: falta la migración 0007
}

export function nombreDe(i) {
  if (!i) return 'alguien'
  if (i.es_yo) return 'ti'
  return i.name || (i.email ? i.email.split('@')[0] : 'otra persona')
}

export function codigoBonito(c) {
  return c ? `${c.slice(0, 4)}-${c.slice(4)}` : ''
}

export function enlaceInvitacion(c) {
  return `${WEB_PUBLICA}unirse/${c}`
}

export async function crearInvitacion(petId) {
  const { data, error } = await supabase.rpc('crear_invitacion', { p: petId })
  if (error) {
    if (error.message?.includes('DEMASIADAS_INVITACIONES')) throw new Error('Ya hay 5 invitaciones sin usar. Espera a que las usen o venzan (48 horas).')
    if (error.message?.includes('SOLO_DUENO')) throw new Error('Solo el dueño puede invitar.')
    if (error.code === 'PGRST202' || error.message?.includes('crear_invitacion')) throw new Error('Falta actualizar la base de datos (0007_familia.sql).')
    throw new Error('No se pudo crear la invitación. Intenta otra vez.')
  }
  return data
}

export async function aceptarInvitacion(codigo) {
  const { data, error } = await supabase.rpc('aceptar_invitacion', { c: codigo })
  if (error) {
    if (error.message?.includes('INVITACION_INVALIDA')) throw new Error('Ese código no sirve: ya se usó, venció o está mal escrito.')
    throw new Error('No pudimos unirte. Revisa tu conexión e intenta otra vez.')
  }
  return data
}

export async function quitarIntegrante(petId, userId) {
  const { data, error } = await supabase.from('pet_members').delete().eq('pet_id', petId).eq('user_id', userId).select('user_id')
  if (error || !data?.length) throw new Error('No se pudo quitar.')
}

// Comparte con el menú del teléfono si existe; si no, copia al portapapeles
export async function compartir({ titulo, texto, url }) {
  if (navigator.share) {
    try {
      await navigator.share({ title: titulo, text: texto, url })
      return 'compartido'
    } catch (e) {
      if (e?.name === 'AbortError') return 'cancelado'
    }
  }
  await navigator.clipboard.writeText(`${texto}\n${url}`)
  return 'copiado'
}
