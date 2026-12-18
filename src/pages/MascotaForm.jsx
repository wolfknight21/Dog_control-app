import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import Avatar from '../components/Avatar.jsx'
import { borrarFoto, borrarFotos, subirFoto } from '../lib/fotos.js'
import { sincronizarAvisos } from '../lib/avisosNativos.js'
import { supabase } from '../lib/supabase.js'
import { ESPECIES, especieDe } from '../lib/especies.js'

const vacio = { species: 'perro', name: '', breed: '', sex: '', birth_date: '', size: '', microchip: '', notes: '' }

export default function MascotaForm() {
  const { id } = useParams()
  const editando = Boolean(id)
  const navigate = useNavigate()
  const archivoRef = useRef(null)

  const [datos, setDatos] = useState(vacio)
  const [otraEspecie, setOtraEspecie] = useState('')
  const [origOtra, setOrigOtra] = useState(null)
  const [original, setOriginal] = useState(vacio)
  const [version, setVersion] = useState(null) // updated_at al abrir: para no pisar cambios de otra persona
  const [esDueno, setEsDueno] = useState(true)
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
        const valores = Object.fromEntries(Object.keys(vacio).map((k) => [k, data[k] ?? '']))
        // Especie escrita a mano: se muestra como "Otro" con su texto
        if (valores.species && !especieDe(valores.species)) {
          setOtraEspecie(valores.species)
          setOrigOtra(valores.species)
          valores.species = 'otro'
        }
        setDatos(valores)
        setOriginal(valores)
        setVersion(data.updated_at ?? null)
        setRutaActual(data.photo_path)
        supabase.auth.getUser().then(({ data: u }) => setEsDueno(u.user?.id === data.owner_id))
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
    const limpio = (v) => (typeof v === 'string' ? v.trim() || null : v)
    if (datos.species === 'otro' && !otraEspecie.trim()) {
      setGuardando(false)
      return setError('Escribe qué animal es.')
    }
    const especie = datos.species === 'otro' ? otraEspecie.trim().toLowerCase() : datos.species
    const datosFinales = { ...datos, species: especie }
    const originalFinal = { ...original, species: original.species === 'otro' ? (origOtra ?? '') : original.species }
    // Al editar mandamos solo lo que cambió, así no se pisa lo que otra persona cambió en otros campos
    const fila = Object.fromEntries(
      Object.entries(datosFinales)
        .filter(([k, v]) => !editando || limpio(v) !== limpio(originalFinal[k]))
        .map(([k, v]) => [k, limpio(v)]),
    )
    try {
      let petId = id
      if (editando) {
        if (Object.keys(fila).length) {
          let q = supabase.from('pets').update(fila).eq('id', id)
          if (version) q = q.eq('updated_at', version)
          const { data, error } = await q.select('id')
          if (error) throw error
          if (!data?.length) {
            setGuardando(false)
            return setError('Alguien cambió el perfil mientras lo editabas. Sal y vuelve a entrar para ver sus cambios, y luego guarda los tuyos.')
          }
        }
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

  if (editando && !esDueno) {
    return (
      <>
        <header className="topbar">
          <Link to={`/mascotas/${id}`} className="volver" aria-label="Volver">‹</Link>
          <span className="titulo-pantalla">Editar perfil</span>
          <span style={{ width: 32 }} />
        </header>
        <p className="notice notice-alerta">Solo el dueño puede cambiar el perfil. Tú puedes anotar vacunas, pesos, notas y marcar lo que hagas.</p>
      </>
    )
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
          <label htmlFor="species">¿Qué animal es?</label>
          <select id="species" className="input" value={datos.species} onChange={cambiar('species')}>
            {ESPECIES.map((e) => (
              <option key={e.id} value={e.id}>{e.nombre}</option>
            ))}
            <option value="otro">Otro…</option>
          </select>
          {datos.species === 'otro' && (
            <input className="input" aria-label="¿Cuál?" placeholder="Cerdo vietnamita, erizo…" maxLength={40} required value={otraEspecie} onChange={(e) => setOtraEspecie(e.target.value)} />
          )}
        </div>
        <div className="field">
          <label htmlFor="name">Nombre *</label>
          <input id="name" className="input" required value={datos.name} onChange={cambiar('name')} />
        </div>
        <div className="field">
          <label htmlFor="breed">Raza</label>
          <input id="breed" className="input" placeholder={especieDe(datos.species)?.raza || ''} value={datos.breed} onChange={cambiar('breed')} />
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
