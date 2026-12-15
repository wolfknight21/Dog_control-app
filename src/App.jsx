import { Navigate, Route, Routes } from 'react-router-dom'
import { useAuth } from './auth/AuthProvider.jsx'
import Layout from './components/Layout.jsx'
import Nativo from './components/Nativo.jsx'
import Login from './pages/Login.jsx'
import Inicio from './pages/Inicio.jsx'
import Ajustes from './pages/Ajustes.jsx'
import Carne from './pages/Carne.jsx'
import Cuidados from './pages/Cuidados.jsx'
import CuentaConfirmada from './pages/CuentaConfirmada.jsx'
import MascotaForm from './pages/MascotaForm.jsx'

function Protegida({ children }) {
  const { session, loading } = useAuth()
  if (loading) return <p className="app muted">Cargando…</p>
  if (!session) return <Navigate to="/entrar" replace />
  return children
}

export default function App() {
  const { session } = useAuth()
  return (
    <>
    <Nativo />
    <Routes>
      <Route path="/cuenta-confirmada" element={<CuentaConfirmada />} />
      <Route path="/entrar" element={session ? <Navigate to="/" replace /> : <Login />} />
      <Route
        element={
          <Protegida>
            <Layout />
          </Protegida>
        }
      >
        <Route index element={<Inicio />} />
        <Route path="ajustes" element={<Ajustes />} />
        <Route path="mascotas/nueva" element={<MascotaForm />} />
        <Route path="mascotas/:id" element={<Cuidados />} />
        <Route path="mascotas/:id/editar" element={<MascotaForm />} />
        <Route path="mascotas/:id/carne" element={<Carne />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
    </>
  )
}
