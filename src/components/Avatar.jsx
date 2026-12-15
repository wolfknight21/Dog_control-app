import { useEffect, useState } from 'react'
import { urlFoto } from '../lib/fotos.js'

export default function Avatar({ ruta, nombre = '', tam = 40, anillo = false }) {
  const [url, setUrl] = useState(null)
  const [fallo, setFallo] = useState(false)

  useEffect(() => {
    let vivo = true
    setFallo(false)
    urlFoto(ruta).then((u) => vivo && setUrl(u))
    return () => {
      vivo = false
    }
  }, [ruta])

  return (
    <span className={`avatar${anillo ? ' avatar-anillo' : ''}`} style={{ '--tam': `${tam}px` }} aria-hidden={!url}>
      {ruta && url && !fallo ? <img src={url} alt={`Foto de ${nombre}`} onError={() => setFallo(true)} /> : <span>{nombre.slice(0, 1).toUpperCase()}</span>}
    </span>
  )
}
