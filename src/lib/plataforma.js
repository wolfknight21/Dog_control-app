import { Capacitor } from '@capacitor/core'

// true dentro del APK (Capacitor), false en el navegador
export const esNativo = Capacitor.isNativePlatform()
