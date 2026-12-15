import { Navigate, Route, Routes } from 'react-router-dom'
import { useAuth } from './auth/AuthProvider.jsx'
import Layout from './components/Layout.jsx'
import Login from './pages/Login.jsx'
import Inicio from './pages/Inicio.jsx'
import Ajustes from './pages/Ajustes.jsx'

function Protegida({ children }) {
  const { session, loading } = useAuth()
  if (loading) return <p className="app muted">Cargando…</p>
  if (!session) return <Navigate to="/entrar" replace />
  return children
}

export default function App() {
  const { session } = useAuth()
  return (
    <Routes>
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
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
