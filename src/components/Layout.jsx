import { NavLink, Outlet, useLocation } from 'react-router-dom'

const tabs = [
  { to: '/', label: 'Inicio', end: true },
  { to: '/ajustes', label: 'Ajustes' },
]

// Inicio y Cuidados aprovechan todo el ancho en computadora; formularios, carné y ajustes se leen mejor angostos
function anchoDe(ruta) {
  if (ruta === '/' || /^\/mascotas\/[^/]+$/.test(ruta)) return ruta === '/mascotas/nueva' ? 'angosta' : 'ancha'
  if (ruta.endsWith('/carne')) return 'media'
  return 'angosta'
}

export default function Layout() {
  const { pathname } = useLocation()
  return (
    <>
      <main className={`app app-con-menu app-${anchoDe(pathname)}`}>
        <Outlet />
      </main>
      <nav className="tabbar" aria-label="Secciones">
        <div className="tabbar-inner">
          <span className="tabbar-marca" aria-hidden="true">Control de mascotas</span>
          {tabs.map((t) => (
            <NavLink key={t.to} to={t.to} end={t.end} className={({ isActive }) => `tab${isActive || (t.to === '/' && pathname.startsWith('/mascotas')) ? ' active' : ''}`}>
              {t.label}
            </NavLink>
          ))}
        </div>
      </nav>
    </>
  )
}
