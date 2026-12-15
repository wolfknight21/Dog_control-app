import { useEffect } from 'react'

export default function Toast({ mensaje, onCerrar }) {
  useEffect(() => {
    if (!mensaje) return
    const t = setTimeout(onCerrar, 5000)
    return () => clearTimeout(t)
  }, [mensaje, onCerrar])

  if (!mensaje) return null
  return (
    <div className="toast" role="status">
      <span>{mensaje}</span>
      <button className="icono" onClick={onCerrar} aria-label="Cerrar aviso">×</button>
    </div>
  )
}
