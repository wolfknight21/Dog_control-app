import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { codigoBonito, compartir, crearInvitacion, enlaceInvitacion, nombreDe, quitarIntegrante } from '../lib/familia.js'
import { sincronizarAvisos } from '../lib/avisosNativos.js'

// Contenido de la hoja "Quién cuida a ..."
export default function Familia({ pet, lista, esDueno, onCambio, onAviso }) {
  const navigate = useNavigate()
  const [codigo, setCodigo] = useState(null)
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState('')
  const [confirmar, setConfirmar] = useState(null)

  async function invitar() {
    setOcupado(true)
    setError('')
    try {
      setCodigo(await crearInvitacion(pet.id))
    } catch (e) {
      setError(e.message)
    }
    setOcupado(false)
  }

  async function mandar() {
    const r = await compartir({
      titulo: `Cuida a ${pet.name} conmigo`,
      texto: `Te invito a cuidar a ${pet.name} en Control de mascotas. Abre el enlace o escribe el código ${codigoBonito(codigo)} en la app. Vence en 48 horas.`,
      url: enlaceInvitacion(codigo),
    }).catch(() => 'error')
    if (r === 'copiado') onAviso('Invitación copiada. Pégala en WhatsApp o donde quieras.')
    if (r === 'error') setError('No se pudo copiar. Comparte el código a mano.')
  }

  async function quitar(i) {
    if (confirmar !== i.user_id) return setConfirmar(i.user_id)
    setOcupado(true)
    try {
      await quitarIntegrante(pet.id, i.user_id)
      if (i.es_yo) {
        sincronizarAvisos()
        navigate('/', { replace: true, state: { aviso: `Ya no cuidas a ${pet.name}` } })
        return
      }
      onAviso(`${nombreDe(i)} ya no cuida a ${pet.name}`)
      onCambio()
    } catch (e) {
      setError(e.message)
    }
    setConfirmar(null)
    setOcupado(false)
  }

  if (!lista) {
    return <p className="notice notice-alerta">Falta actualizar la base de datos (0007_familia.sql) para compartir.</p>
  }

  return (
    <div className="stack">
      <ul className="list">
        {lista.map((i) => (
          <li key={i.user_id} className="row">
            <span className="badge badge-rosa" aria-hidden="true">{(i.es_yo ? 'Tú' : nombreDe(i)).slice(0, 1).toUpperCase()}</span>
            <span className="row-body">
              <span className="row-title">{i.es_yo ? 'Tú' : nombreDe(i)}</span>
              <span className="muted">{[i.role === 'dueno' ? 'Dueño' : 'Cuida', !i.es_yo && i.name && i.email].filter(Boolean).join(' · ')}</span>
            </span>
            {i.role === 'cuidador' && (esDueno || i.es_yo) && (
              <button className="btn btn-chico btn-ghost" disabled={ocupado} onClick={() => quitar(i)}>
                {confirmar === i.user_id ? 'Sí, quitar' : i.es_yo ? 'Dejar de cuidar' : 'Quitar'}
              </button>
            )}
          </li>
        ))}
      </ul>

      {esDueno ? (
        codigo ? (
          <div className="invitacion stack">
            <span className="muted">Código de invitación, de un solo uso y vence en 48 horas</span>
            <span className="codigo">{codigoBonito(codigo)}</span>
            <button className="btn" onClick={mandar}>Compartir invitación</button>
            <span className="muted">Quien la reciba abre el enlace, o en la app toca "Tengo un código" en Inicio.</span>
          </div>
        ) : (
          <>
            <button className="btn" disabled={ocupado} onClick={invitar}>{ocupado ? 'Creando…' : 'Invitar a alguien'}</button>
            <span className="muted">Podrá ver todo, anotar y marcar Hecho. Solo tú cambias el perfil y borras lo que anotaron otros.</span>
          </>
        )
      ) : (
        <span className="muted">Solo el dueño puede invitar o quitar personas.</span>
      )}
      {error && <p className="notice notice-error" role="alert">{error}</p>}
      <span className="muted">Para que te vean con tu nombre, ponlo en Ajustes.</span>
    </div>
  )
}
