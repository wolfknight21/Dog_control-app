import { registerPlugin } from '@capacitor/core'
import { esNativo } from './plataforma.js'

// Plugin nativo propio (android/.../ImpresionPlugin.java)
const Impresion = registerPlugin('Impresion')

// En el navegador: window.print(). En el APK: diálogo de impresión de Android ("Guardar como PDF").
export async function imprimir(titulo) {
  if (!esNativo) return window.print()
  await Impresion.imprimir({ titulo })
}

// Abre Ajustes > Apps > Control de mascotas > Notificaciones (solo APK)
export function abrirAjustesAvisos() {
  return Impresion.abrirAjustesAvisos()
}
