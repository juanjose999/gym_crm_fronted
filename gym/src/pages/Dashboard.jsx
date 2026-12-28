import { useEffect, useState } from 'react'
import { api, getSession, updateSession, formatMoney } from '../api.js'
import Icon from '../components/Icon.jsx'

// Resumen del gimnasio: GET /dashboard cada vez que se abre.
// Mientras llega, se muestra el último guardado en sesión (login / signup).
const METRICAS = [
  { key: 'ingresosDelMes', label: 'Ingresos del mes', icon: 'dinero' },
  { key: 'sociosActivos', label: 'Clientes activos', icon: 'socios' },
  { key: 'ventasHoy', label: 'Ventas hoy', icon: 'ordenes' },
  { key: 'membresiasVigentes', label: 'Inscripciones vigentes', icon: 'membresias' },
]

// Accesos directos: con crear, abren la sección con su formulario de alta
const ACCIONES = [
  { page: 'asistencias', label: 'Crear asistencia', icon: 'asistencias', crear: true },
  { page: 'socios', label: 'Crear cliente', icon: 'socios', crear: true },
  { page: 'planes', label: 'Crear plan', icon: 'planes', crear: true },
  { page: 'membresias', label: 'Crear inscripción', icon: 'membresias', crear: true },
  { page: 'productos', label: 'Productos', icon: 'productos' },
  { page: 'pedidos', label: 'Nueva venta', icon: 'ordenes', crear: true },
]

function saludo(ahora) {
  const hora = ahora.getHours()
  if (hora < 12) return 'Buenos días'
  if (hora < 19) return 'Buenas tardes'
  return 'Buenas noches'
}

function capitalizar(texto = '') {
  const palabra = texto.trim().split(' ')[0] ?? ''
  return palabra.charAt(0).toUpperCase() + palabra.slice(1).toLowerCase()
}

// Verde si sube, rojo si baja, gris si no cambia
function tendencia(cambio = '') {
  if (cambio.startsWith('-')) return 'dashboard__trend--down'
  if (cambio.startsWith('+') && cambio !== '+0%') return 'dashboard__trend--up'
  return ''
}

export default function Dashboard({ onNavigate }) {
  const session = getSession()
  const [data, setData] = useState(session?.dashboardResponse)
  const [error, setError] = useState('')

  useEffect(() => {
    api('/dashboard')
      .then((res) => {
        const dashboard = res?.dashboardResponse ?? res
        setData(dashboard)
        setError('')
        updateSession({ dashboardResponse: dashboard })
      })
      .catch((err) => setError(err.message))
  }, [])

  const [ahora] = useState(() => new Date())
  const hoy = ahora.toLocaleDateString('es-CL', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

  const header = (
    <div className="dashboard__header">
      <div>
        <p className="dashboard__breadcrumb">
          Workspace <span>›</span> <strong>Resumen</strong>
        </p>
        <h2 className="dashboard__title">{saludo(ahora)}, {capitalizar(session?.user.nombres)}</h2>
        <p className="dashboard__subtitle">Aquí tienes el pulso de <strong>{session?.gimnasio?.nombre ?? 'tu gimnasio'}</strong> hoy, {hoy}.</p>
      </div>
      <div className="dashboard__actions">
        {ACCIONES.map((a) => (
          <button key={a.page} className="button dashboard__cta" onClick={() => onNavigate(a.page, a.crear)}>
            <Icon name={a.icon} size={16} /> {a.label}
          </button>
        ))}
      </div>
    </div>
  )

  if (!data) {
    return (
      <section className="page dashboard">
        {header}
        {error && <p className="alert alert--error">{error}</p>}
        <p className="page__empty">{error ? 'No hay indicadores disponibles.' : 'Cargando indicadores...'}</p>
      </section>
    )
  }

  const { metricasSuperiores, rendimientoIngresosYVentas, membresiasActivasDistribucion } = data

  const dias = rendimientoIngresosYVentas?.graficoDias ?? []
  const maxIngreso = Math.max(...dias.map((d) => Number(d.ingresos) || 0), 0)

  const planes = membresiasActivasDistribucion?.planes ?? []
  const totalSocios = planes.reduce((sum, p) => sum + p.cantidadSocios, 0)

  return (
    <section className="page dashboard">
      {header}
      {error && <p className="alert alert--error">{error}</p>}

      {/* ---------- métricas superiores ---------- */}
      <div className="dashboard__metrics">
        {METRICAS.map(({ key, label, icon }) => {
          const m = metricasSuperiores?.[key]
          if (!m) return null
          return (
            <div key={key} className="card metric">
              <div className="metric__top">
                <span className="metric__label">{label}</span>
                <span className="metric__icon"><Icon name={icon} size={20} /></span>
              </div>
              <p className="metric__value">{m.valor}</p>
              <div className="metric__footer">
                <span className={'dashboard__trend ' + tendencia(m.cambioPorcentaje)}>{m.cambioPorcentaje}</span>
                <span className="metric__detail">{m.comparativa ?? m.detalle}</span>
              </div>
            </div>
          )
        })}
      </div>

      <div className="dashboard__grid">
        {/* ---------- gráfico de ingresos ---------- */}
        <div className="card">
          <div className="dashboard__card-head">
            <div>
              <h3 className="dashboard__card-title">Ingresos y ventas</h3>
              <p className="dashboard__card-subtitle">Rendimiento de los {rendimientoIngresosYVentas?.periodo?.toLowerCase()}</p>
            </div>
            <span className="dashboard__pill">{rendimientoIngresosYVentas?.periodo}</span>
          </div>

          <div className="chart">
            {dias.map((d) => {
              const ingresos = Number(d.ingresos) || 0
              const alto = maxIngreso ? Math.max((ingresos / maxIngreso) * 100, 4) : 4
              return (
                <div key={d.dia} className={'chart__col' + (d.activo ? ' chart__col--active' : '')}>
                  <div className="chart__track" title={formatMoney(ingresos)}>
                    <div className="chart__bar" style={{ height: alto + '%' }} />
                  </div>
                  <span className="chart__label">{d.dia}</span>
                </div>
              )
            })}
          </div>

          <div className="chart__legend">
            <span className="chart__dot" /> Ingresos
            <span className="chart__total-label">Total semana</span>
            <strong>{rendimientoIngresosYVentas?.totalSemana}</strong>
          </div>
        </div>

        {/* ---------- distribución por plan ---------- */}
        <div className="card">
          <div className="dashboard__card-head">
            <div>
              <h3 className="dashboard__card-title">Inscripciones activas</h3>
              <p className="dashboard__card-subtitle">Distribución actual por plan</p>
            </div>
            <span className="metric__icon"><Icon name="membresias" size={16} /></span>
          </div>

          <ul className="distribution">
            {planes.map((p) => (
              <li key={p.nombre} className="distribution__item">
                <div className="distribution__row">
                  <span className="distribution__name">{p.nombre}</span>
                  <span className="distribution__count">{p.cantidadSocios} {p.cantidadSocios === 1 ? 'cliente' : 'clientes'}</span>
                </div>
                <div className="distribution__track">
                  <div className="distribution__bar" style={{ width: (totalSocios ? (p.cantidadSocios / totalSocios) * 100 : 0) + '%' }} />
                </div>
              </li>
            ))}
          </ul>
          {planes.length === 0 && <p className="page__empty">Sin planes activos.</p>}

          <button className="dashboard__link" onClick={() => onNavigate('membresias')}>
            Gestionar inscripciones <Icon name="flecha" size={12} />
          </button>
        </div>
      </div>
    </section>
  )
}
