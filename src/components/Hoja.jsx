import { useEffect, useRef } from 'react'

// Hoja inferior con <dialog> nativo.
export default function Hoja({ abierta, titulo, onCerrar, children }) {
  const ref = useRef(null)

  useEffect(() => {
    const d = ref.current
    if (abierta && !d.open) d.showModal()
    if (!abierta && d.open) d.close()
  }, [abierta])

  return (
    <dialog
      ref={ref}
      className="hoja"
      onClose={onCerrar}
      onClick={(e) => e.target === ref.current && onCerrar()}
      aria-label={titulo}
    >
      <div className="hoja-cuerpo">
        <div className="hoja-cabecera">
          <h2>{titulo}</h2>
          <button type="button" className="icono" onClick={onCerrar} aria-label="Cerrar">
            ×
          </button>
        </div>
        {abierta && children}
      </div>
    </dialog>
  )
}
