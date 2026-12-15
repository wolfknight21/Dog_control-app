import { NavLink, Outlet } from 'react-router-dom'

const tabs = [
  { to: '/', label: 'Inicio', end: true },
  { to: '/ajustes', label: 'Ajustes' },
]

export default function Layout() {
  return (
    <>
      <main className="app">
        <Outlet />
      </main>
      <nav className="tabbar" aria-label="Secciones">
        <div className="tabbar-inner">
          {tabs.map((t) => (
            <NavLink key={t.to} to={t.to} end={t.end} className={({ isActive }) => `tab${isActive ? ' active' : ''}`}>
              {t.label}
            </NavLink>
          ))}
        </div>
      </nav>
    </>
  )
}
