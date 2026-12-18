import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { nombreVisible, useAuth } from '../auth/AuthProvider.jsx'
import { Casa, Engrane, Huella } from './Iconos.jsx'

const tabs = [
  { to: '/', label: 'Inicio', end: true, Icono: Casa },
  { to: '/ajustes', label: 'Ajustes', Icono: Engrane },
]

// Inicio y Cuidados aprovechan todo el ancho en computadora; formularios, carné y ajustes se leen mejor angostos
function anchoDe(ruta) {
  if (ruta === '/' || /^\/mascotas\/[^/]+$/.test(ruta)) return ruta === '/mascotas/nueva' ? 'angosta' : 'ancha'
  if (ruta.endsWith('/carne')) return 'media'
  return 'angosta'
}

export default function Layout() {
  const { pathname } = useLocation()
  const { session, nombre } = useAuth()
  return (
    <>
      <main className={`app app-con-menu app-${anchoDe(pathname)}`}>
        <Outlet />
      </main>
      <nav className="tabbar" aria-label="Secciones">
        <div className="tabbar-inner">
          <span className="tabbar-marca" aria-hidden="true"><Huella /> Control de mascotas</span>
          {tabs.map((t) => (
            <NavLink key={t.to} to={t.to} end={t.end} className={({ isActive }) => `tab${isActive || (t.to === '/' && pathname.startsWith('/mascotas')) ? ' active' : ''}`}>
              <t.Icono />
              <span>{t.label}</span>
            </NavLink>
          ))}
          <NavLink to="/ajustes" className="tabbar-usuario" title="Tu cuenta">
            <span className="usuario-inicial" aria-hidden="true">{nombreVisible(nombre, session).slice(0, 1).toUpperCase()}</span>
            <span className="row-body">
              <span className="row-title">{nombreVisible(nombre, session)}</span>
              <span className="muted">{session?.user.email}</span>
            </span>
          </NavLink>
        </div>
      </nav>
    </>
  )
}
