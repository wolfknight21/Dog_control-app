import { useLayoutEffect, useRef, useState } from 'react'
import { aFecha, fechaCorta, formatoKg } from '../lib/fechas.js'

const ALTO = 168
const M = { arriba: 12, derecha: 12, abajo: 24, izquierda: 44 }

function escalaKg(min, max) {
  // Tres líneas guía en números redondos
  const rango = Math.max(max - min, 1)
  const paso = [0.5, 1, 2, 5, 10, 20].find((p) => rango / p <= 3) ?? 50
  const desde = Math.floor(min / paso) * paso
  const hasta = Math.ceil(max / paso) * paso
  const marcas = []
  for (let v = desde; v <= hasta + 1e-9; v += paso) marcas.push(Number(v.toFixed(2)))
  return { desde, hasta: hasta === desde ? desde + paso : hasta, marcas }
}

// Una sola serie: línea de 2px con puntos, guía al pasar el cursor o el dedo
export default function CurvaPeso({ pesos, interactiva = true }) {
  const caja = useRef(null)
  const [ancho, setAncho] = useState(0)
  const [activo, setActivo] = useState(null)

  useLayoutEffect(() => {
    const el = caja.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setAncho(Math.round(e.contentRect.width)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const datos = [...pesos].filter((p) => p.kg).sort((a, b) => (a.measured_on < b.measured_on ? -1 : 1))
  if (datos.length < 2) return null

  const t0 = aFecha(datos[0].measured_on).getTime()
  const t1 = aFecha(datos.at(-1).measured_on).getTime()
  const kgs = datos.map((p) => Number(p.kg))
  const { desde, hasta, marcas } = escalaKg(Math.min(...kgs), Math.max(...kgs))
  const anchoUtil = Math.max(ancho - M.izquierda - M.derecha, 1)
  const altoUtil = ALTO - M.arriba - M.abajo
  const x = (p) => M.izquierda + (t1 === t0 ? anchoUtil / 2 : ((aFecha(p.measured_on).getTime() - t0) / (t1 - t0)) * anchoUtil)
  const y = (v) => M.arriba + (1 - (v - desde) / (hasta - desde)) * altoUtil
  const puntos = datos.map((p) => ({ ...p, px: x(p), py: y(Number(p.kg)) }))
  const linea = puntos.map((p, i) => `${i ? 'L' : 'M'}${p.px.toFixed(1)},${p.py.toFixed(1)}`).join(' ')

  function mover(e) {
    const r = caja.current.getBoundingClientRect()
    const cx = e.clientX - r.left
    let cerca = puntos[0]
    for (const p of puntos) if (Math.abs(p.px - cx) < Math.abs(cerca.px - cx)) cerca = p
    setActivo(cerca)
  }

  const resumen = `Peso de ${fechaCorta(datos[0].measured_on)} a ${fechaCorta(datos.at(-1).measured_on)}: de ${formatoKg(kgs[0])} a ${formatoKg(kgs.at(-1))}`

  return (
    <figure className="curva-peso">
      <div
        ref={caja}
        className="curva-lienzo"
        onPointerMove={interactiva ? mover : undefined}
        onPointerDown={interactiva ? mover : undefined}
        onPointerLeave={interactiva ? () => setActivo(null) : undefined}
      >
        {ancho > 0 && (
          <svg width={ancho} height={ALTO} role="img" aria-label={resumen}>
            {marcas.map((v) => (
              <g key={v}>
                <line className="curva-guia" x1={M.izquierda} x2={ancho - M.derecha} y1={y(v)} y2={y(v)} />
                <text className="curva-eje" x={M.izquierda - 8} y={y(v)} dy="0.32em" textAnchor="end">{v}</text>
              </g>
            ))}
            <text className="curva-eje" x={M.izquierda} y={ALTO - 6} textAnchor="start">{fechaCorta(datos[0].measured_on)}</text>
            <text className="curva-eje" x={ancho - M.derecha} y={ALTO - 6} textAnchor="end">{fechaCorta(datos.at(-1).measured_on)}</text>
            {activo && <line className="curva-cruz" x1={activo.px} x2={activo.px} y1={M.arriba} y2={ALTO - M.abajo} />}
            <path className="curva-linea" d={linea} />
            {puntos.map((p) => (
              <circle key={p.id ?? p.measured_on} className={`curva-punto${activo === p ? ' activo' : ''}`} cx={p.px} cy={p.py} r={activo === p ? 5 : 4} />
            ))}
          </svg>
        )}
        {activo && (
          <div className="curva-tip" style={{ left: Math.min(Math.max(activo.px, 60), ancho - 60), top: activo.py }}>
            <b>{formatoKg(activo.kg)}</b>
            <span>{fechaCorta(activo.measured_on)}</span>
          </div>
        )}
      </div>
      <figcaption className="sr-only">
        <table>
          <caption>Pesajes</caption>
          <tbody>
            {datos.map((p) => (
              <tr key={p.id ?? p.measured_on}><td>{fechaCorta(p.measured_on)}</td><td>{formatoKg(p.kg)}</td></tr>
            ))}
          </tbody>
        </table>
      </figcaption>
    </figure>
  )
}
