// Animales que se pueden registrar. "otro" deja escribir cualquiera (se guarda tal cual en pets.species).
export const ESPECIES = [
  { id: 'perro', nombre: 'Perro', raza: 'Mestiza, labrador…', vacunas: ['Rabia', 'Polivalente', 'Leptospirosis', 'Bordetella (tos de las perreras)', 'Parvovirus', 'Moquillo', 'Giardia'] },
  { id: 'gato', nombre: 'Gato', raza: 'Mestizo, siamés…', vacunas: ['Triple felina', 'Leucemia felina', 'Rabia', 'Panleucopenia'] },
  { id: 'ave', nombre: 'Ave', raza: 'Periquito, cacatúa, gallina…', vacunas: ['Poliomavirus', 'Viruela aviar', 'Newcastle'] },
  { id: 'conejo', nombre: 'Conejo', raza: 'Cabeza de león, belier…', vacunas: ['Mixomatosis', 'Enfermedad hemorrágica vírica'] },
  { id: 'huron', nombre: 'Hurón', raza: '', vacunas: ['Moquillo', 'Rabia'] },
  { id: 'roedor', nombre: 'Roedor', raza: 'Hámster, cuyo, chinchilla…', vacunas: [] },
  { id: 'reptil', nombre: 'Reptil', raza: 'Tortuga, iguana, gecko…', vacunas: [] },
  { id: 'pez', nombre: 'Pez', raza: 'Betta, goldfish…', vacunas: [] },
  { id: 'caballo', nombre: 'Caballo', raza: 'Criollo, cuarto de milla…', vacunas: ['Influenza equina', 'Tétanos', 'Encefalitis equina', 'Rabia'] },
]

export function especieDe(species) {
  return ESPECIES.find((e) => e.id === species) ?? null
}

// "perro" -> "Perro"; algo escrito a mano ("cerdo vietnamita") -> "Cerdo vietnamita"
export function especieNombre(species) {
  const e = especieDe(species)
  if (e) return e.nombre
  if (!species) return 'Mascota'
  return species.charAt(0).toUpperCase() + species.slice(1)
}

export function vacunasSugeridas(species) {
  return especieDe(species)?.vacunas ?? ['Rabia']
}
