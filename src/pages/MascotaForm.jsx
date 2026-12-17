import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import Avatar from '../components/Avatar.jsx'
import { borrarFoto, borrarFotos, subirFoto } from '../lib/fotos.js'
import { sincronizarAvisos } from '../lib/avisosNativos.js'
import { supabase } from '../lib/supabase.js'

const vacio = { name: '', breed: '', sex: '', birth_date: '', size: '', microchip: '', notes: '' }

export default function MascotaForm() {
  const { id } = useParams()
  const editando = Boolean(id)
  const navigate = useNavigate()
  const archivoRef = useRef(null)

  const [datos, setDatos] = useState(vacio)
  const [rutaActual, setRutaActual] = useState(null)
  const [archivo, setArchivo] = useState(null)
  const [vistaPrevia, setVistaPrevia] = useState(null)
  const [quitarFoto, setQuitarFoto] = useState(false)
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')
  const [confirmarBorrado, setConfirmarBorrado] = useState(false)

  useEffect(() => {
    if (!editando) return
    supabase
      .from('pets')
      .select('*')
      .eq('id', id)
      .single()
      .then(({ data, error }) => {
        if (error) return setError('No encontramos esta mascota.')
        setDatos(Object.fromEntries(Object.keys(vacio).map((k) => [k, data[k] ?? ''])))
        setRutaActual(data.photo_path)
      })
  }, [id, editando])

  useEffect(() => () => vistaPrevia && URL.revokeObjectURL(vistaPrevia), [vistaPrevia])

  function cambiar(campo) {
    return (e) => setDatos((d) => ({ ...d, [campo]: e.target.value }))
  }

  function elegirFoto(e) {
    const f = e.target.files?.[0]
    if (!f) return
    if (!f.type.startsWith('image/')) return setError('Ese archivo no es una imagen.')
    setError('')
    setArchivo(f)
    setQuitarFoto(false)
    setVistaPrevia(URL.createObjectURL(f))
  }

  function sinFoto() {
    setArchivo(null)
    setVistaPrevia(null)
    setQuitarFoto(true)
    if (archivoRef.current) archivoRef.current.value = ''
  }

  async function guardar(e) {
    e.preventDefault()
    setGuardando(true)
    setError('')
    const fila = Object.fromEntries(
      Object.entries(datos).map(([k, v]) => [k, typeof v === 'string' ? v.trim() || null : v]),
    )
    try {
      let petId = id
      if (editando) {
        const { error } = await supabase.from('pets').update(fila).eq('id', id)
        if (error) throw error
      } else {
        const { data, error } = await supabase.from('pets').insert(fila).select('id').single()
        if (error) throw error
        petId = data.id
      }

      if (archivo) {
        try {
          const ruta = await subirFoto(petId, archivo)
          await supabase.from('pets').update({ photo_path: ruta }).eq('id', petId)
          await borrarFoto(rutaActual)
        } catch {
          // El perfil ya quedó guardado. Avisamos sin perder lo demás.
          navigate(`/mascotas/${petId}`, { replace: true, state: { aviso: 'Guardamos el perfil, pero la foto no se subió. Prueba otra vez desde Editar.' } })
          return
        }
      } else if (quitarFoto && rutaActual) {
        await supabase.from('pets').update({ photo_path: null }).eq('id', petId)
        await borrarFoto(rutaActual)
      }

      navigate(`/mascotas/${petId}`, { replace: true })
    } catch {
      setError('No se guardó. Revisa tu conexión e intenta otra vez.')
      setGuardando(false)
    }
  }

  async function eliminar() {
    if (!confirmarBorrado) return setConfirmarBorrado(true)
    setGuardando(true)
    // Fotos del diario: se leen antes, porque al borrar la mascota se borran sus notas
    const { data: notas } = await supabase.from('journal_entries').select('photo_path').eq('pet_id', id).not('photo_path', 'is', null)
    const { error } = await supabase.from('pets').delete().eq('id', id)
    if (error) {
      setGuardando(false)
      return setError('No se pudo eliminar.')
    }
    await borrarFoto(rutaActual)
    await borrarFotos((notas ?? []).map((n) => n.photo_path)).catch(() => {})
    sincronizarAvisos()
    navigate('/', { replace: true })
  }

  const hayFoto = vistaPrevia || (rutaActual && !quitarFoto)

  return (
    <>
      <header className="topbar">
        <Link to={editando ? `/mascotas/${id}` : '/'} className="volver" aria-label="Volver">‹</Link>
        <h1 className="titulo-pantalla">{editando ? 'Editar perfil' : 'Nueva mascota'}</h1>
        <span style={{ width: 32 }} />
      </header>

      <form className="stack" onSubmit={guardar}>
        <div className="foto-picker">
          {vistaPrevia ? (
            <span className="avatar avatar-anillo" style={{ '--tam': '112px' }}>
              <img src={vistaPrevia} alt="Vista previa" />
            </span>
          ) : (
            <Avatar ruta={quitarFoto ? null : rutaActual} nombre={datos.name || '?'} tam={112} anillo />
          )}
          <div className="stack" style={{ gap: 'var(--s-8)' }}>
            <span className="label-caps">Foto · opcional</span>
            <p className="muted">Sale en su perfil y en su carné.</p>
            <div className="fila-botones">
              <label className="btn btn-ghost btn-chico">
                {hayFoto ? 'Cambiar' : 'Subir foto'}
                <input ref={archivoRef} type="file" accept="image/*" hidden onChange={elegirFoto} />
              </label>
              {hayFoto && (
                <button type="button" className="btn-link" onClick={sinFoto}>
                  Quitar
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="field">
          <label htmlFor="name">Nombre *</label>
          <input id="name" className="input" required value={datos.name} onChange={cambiar('name')} />
        </div>
        <div className="field">
          <label htmlFor="breed">Raza</label>
          <input id="breed" className="input" placeholder="Mestiza, labrador…" value={datos.breed} onChange={cambiar('breed')} />
        </div>
        <div className="dos-col">
          <div className="field">
            <label htmlFor="sex">Sexo</label>
            <select id="sex" className="input" value={datos.sex} onChange={cambiar('sex')}>
              <option value="">Sin indicar</option>
              <option value="hembra">Hembra</option>
              <option value="macho">Macho</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="size">Tamaño</label>
            <select id="size" className="input" value={datos.size} onChange={cambiar('size')}>
              <option value="">Sin indicar</option>
              <option value="pequeño">Pequeño</option>
              <option value="mediano">Mediano</option>
              <option value="grande">Grande</option>
              <option value="gigante">Gigante</option>
            </select>
          </div>
        </div>
        <div className="field">
          <label htmlFor="birth_date">Fecha de nacimiento</label>
          <input id="birth_date" className="input" type="date" value={datos.birth_date} onChange={cambiar('birth_date')} />
        </div>
        <div className="field">
          <label htmlFor="microchip">Microchip</label>
          <input id="microchip" className="input" inputMode="numeric" value={datos.microchip} onChange={cambiar('microchip')} />
        </div>
        <div className="field">
          <label htmlFor="notes">Notas</label>
          <textarea id="notes" className="input" rows={3} placeholder="Alergias, carácter, lo que quieras recordar" value={datos.notes} onChange={cambiar('notes')} />
        </div>

        {error && <p className="notice notice-error" role="alert">{error}</p>}

        <button className="btn" disabled={guardando}>{guardando ? 'Guardando…' : editando ? 'Guardar cambios' : 'Crear perfil'}</button>

        {editando && (
          <button type="button" className="btn btn-peligro" disabled={guardando} onClick={eliminar}>
            {confirmarBorrado ? 'Sí, eliminar con todo su historial' : 'Eliminar mascota'}
          </button>
        )}
      </form>
    </>
  )
}
