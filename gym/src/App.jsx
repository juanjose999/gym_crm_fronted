import { useState } from 'react'
import { getSession, logout as cerrarSesion } from './api.js'
import Icon from './components/Icon.jsx'
import Modal from './components/Modal.jsx'
import Login from './pages/Login.jsx'
import Dashboard from './pages/Dashboard.jsx'
import Socios from './pages/Socios.jsx'
import Planes from './pages/Planes.jsx'
import Productos from './pages/Productos.jsx'
import Membresias from './pages/Membresias.jsx'
import Ordenes from './pages/Ordenes.jsx'
import Asistencias from './pages/Asistencias.jsx'
import Deudas from './pages/Deudas.jsx'
import Gimnasio from './pages/Gimnasio.jsx'
import MiCuenta from './pages/MiCuenta.jsx'

// Secciones del menú del administrador
const ADMIN_PAGES = {
  dashboard: { label: 'Resumen', icon: 'resumen', component: Dashboard },
  socios: { label: 'Clientes', icon: 'socios', component: Socios },
  planes: { label: 'Planes', icon: 'planes', component: Planes },
  membresias: { label: 'Inscripciones', icon: 'membresias', component: Membresias },
  asistencias: { label: 'Asistencias', icon: 'asistencias', component: Asistencias },

  productos: { label: 'Productos', icon: 'productos', component: Productos },
  pedidos: { label: 'Pedidos', icon: 'ordenes', component: Ordenes },
  deudas: { label: 'Deudas', icon: 'deudas', component: Deudas },
  gimnasio: { label: 'Mi cuenta', icon: 'usuario', component: Gimnasio },
}

// En el celular el menú de abajo muestra solo estos grupos; sus secciones salen como pestañas.
const GRUPOS = [
  { label: 'Resumen', icon: 'resumen', pages: ['dashboard'] },
  { label: 'Clientes', icon: 'socios', pages: ['socios', 'asistencias'] },
  { label: 'Inscripciones', icon: 'membresias', pages: ['membresias', 'planes'] },
  { label: 'Ventas', icon: 'ordenes', pages: ['productos', 'pedidos', 'deudas'] },
  { label: 'Mi cuenta', icon: 'usuario', pages: ['gimnasio'] },
]

function iniciales(user) {
  return ((user.nombres?.trim()[0] ?? '') + (user.apellidos?.trim()[0] ?? '')).toUpperCase()
}

export default function App() {
  const [session, setSession] = useState(getSession())
  // crear: abre la sección con su formulario de alta (o con datos ya elegidos, p. ej. { socioId }). visita: obliga a montarla de nuevo
  const [{ page, crear, visita }, setNav] = useState({ page: 'dashboard', crear: false, visita: 0 })

  function navigate(next, conFormulario = false) {
    setNav((nav) => ({ page: next, crear: conFormulario, visita: nav.visita + 1 }))
    window.scrollTo(0, 0)
  }

  const [confirmarSalida, setConfirmarSalida] = useState(false)

  function login(data) {
    setSession(data)
    navigate('dashboard')
  }

  function logout() {
    setConfirmarSalida(false)
    cerrarSesion()
    setSession(null)
  }

  if (!session) {
    return <Login onLogin={login} />
  }

  const isAdmin = session.user.rol === 'ADMIN'
  const grupo = GRUPOS.find((g) => g.pages.includes(page))
  const CurrentPage = isAdmin ? ADMIN_PAGES[page].component : MiCuenta

  return (
    <div className="layout">
      <header className="header">
        <div className="header__brand">
          <img className="header__logo" src="/gymcrm.png" alt="GymCRM" />
          <span className="header__gym">{session.gimnasio.nombre}</span>
        </div>

        <div className="header__user">
          <button className="header__logout" onClick={() => setConfirmarSalida(true)} title="Salir" aria-label="Salir">
            <Icon name="salir" size={16} />
          </button>
        </div>
      </header>

      {confirmarSalida && (
        <Modal title="¿Seguro que quieres salir?" onClose={() => setConfirmarSalida(false)}>
          <p className="card__text">Se cerrará tu sesión en este y en tus demás dispositivos.</p>
          <div className="form__actions">
            <button className="button button--primary" type="button" onClick={logout}>Sí, salir</button>
            <button className="button button--ghost" type="button" onClick={() => setConfirmarSalida(false)}>Cancelar</button>
          </div>
        </Modal>
      )}

      <div className="layout__body">
        {isAdmin && (
          <aside className="sidebar">
            <p className="sidebar__section">Workspace</p>
            <nav className="sidebar__nav">
              {Object.entries(ADMIN_PAGES).map(([key, item]) => (
                <button
                  key={key}
                  className={'sidebar__item' + (page === key ? ' sidebar__item--active' : '')}
                  onClick={() => navigate(key)}
                  title={item.label}
                  aria-label={item.label}
                >
                  <Icon name={item.icon} size={17} />
                  <span className="sidebar__label">{item.label}</span>
                </button>
              ))}
            </nav>
          </aside>
        )}

        {isAdmin && (
          <nav className="bottombar" aria-label="Menú principal">
            {GRUPOS.map((g) => (
              <button
                key={g.label}
                className={'bottombar__item' + (g === grupo ? ' bottombar__item--active' : '')}
                onClick={() => navigate(g.pages[0])}
              >
                <Icon name={g.icon} size={22} />
                {g.label}
              </button>
            ))}
          </nav>
        )}

        <main className={'layout__content' + (isAdmin ? ' layout__content--with-nav' : '')}>
          {isAdmin && grupo?.pages.length > 1 && (
            <nav className="tabs subnav" aria-label={grupo.label}>
              {grupo.pages.map((key) => (
                <button
                  key={key}
                  className={'tabs__item' + (page === key ? ' tabs__item--active' : '')}
                  onClick={() => navigate(key)}
                >
                  {ADMIN_PAGES[key].label}
                </button>
              ))}
            </nav>
          )}
          <CurrentPage key={visita} crear={crear} onNavigate={navigate} onSessionChange={() => setSession(getSession())} />
        </main>
      </div>
    </div>
  )
}
