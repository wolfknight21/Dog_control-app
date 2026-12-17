import { useEffect, useState } from 'react'
import { urlFoto } from '../lib/fotos.js'

export default function FotoDiario({ ruta, chica = false }) {
  const [url, setUrl] = useState(null)
  useEffect(() => {
    let vivo = true
    urlFoto(ruta).then((u) => vivo && setUrl(u))
    return () => {
      vivo = false
    }
  }, [ruta])
  if (!url) return <span className={`foto-diario${chica ? ' foto-diario-chica' : ''} cargando`} aria-hidden="true" />
  return <img className={`foto-diario${chica ? ' foto-diario-chica' : ''}`} src={url} alt="Foto de la nota" loading="lazy" />
}
