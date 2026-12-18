import { useEffect, useState } from 'react'
import { urlFoto } from '../lib/fotos.js'
import { Huella } from './Iconos.jsx'

// Foto grande de la mascota arriba del perfil (solo en teléfono)
export default function FotoHeroe({ ruta, nombre }) {
  const [url, setUrl] = useState(null)
  useEffect(() => {
    let vivo = true
    urlFoto(ruta).then((u) => vivo && setUrl(u))
    return () => {
      vivo = false
    }
  }, [ruta])
  return (
    <div className="foto-heroe">
      {ruta && url ? <img src={url} alt={`Foto de ${nombre}`} /> : <span className="foto-heroe-vacia" aria-hidden="true"><Huella /></span>}
    </div>
  )
}
