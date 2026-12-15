import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { AuthProvider } from './auth/AuthProvider.jsx'
import { applyStoredTheme } from './lib/theme.js'
import App from './App.jsx'
import { esNativo } from './lib/plataforma.js'
import './styles/tokens.css'
import './styles/base.css'

applyStoredTheme()

// En el navegador usamos service worker (PWA). En el APK no hace falta.
if (!esNativo) {
  import('virtual:pwa-register').then(({ registerSW }) => registerSW({ immediate: true }))
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
)
