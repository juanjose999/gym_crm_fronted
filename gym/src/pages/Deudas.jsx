import { useEffect, useState } from 'react'
import { api, METODOS_PAGO, formatMoney, formatDateTime } from '../api.js'
import EstadoBadge from '../components/EstadoBadge.jsx'
import Modal from '../components/Modal.jsx'

// Deudas por productos: /deudas y sus abonos: /deudas/{id}/pagos
// Se crean solas al registrar un pedido con productos en DEUDA
const EMPTY_PAGO = { monto: '', metodoPago: '', referencia: '' }

const FILTROS = {
  pendientes: { label: 'Pendientes', path: '/deudas?pendientes=true', vacio: 'No hay deudas pendientes.' },
  pagadas: { label: 'Pagadas', path: '/deudas?pendientes=false', vacio: 'No hay deudas pagadas.' },
}

function estado(deuda) {
  if (deuda.pagada) return 'PAGADO'
  return deuda.totalPagado > 0 ? 'PAGO_PARCIAL' : 'DEUDA'
}

export default function Deudas() {
  const [filtro, setFiltro] = useState('pendientes')
  const [deudas, setDeudas] = useState([])
  const [recarga, setRecarga] = useState(0)
  const [detalle, setDetalle] = useState(null)
  const [pago, setPago] = useState(EMPTY_PAGO)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let vigente = true // ignora la respuesta si ya se cambió de filtro
    api(FILTROS[filtro].path)
      .then((data) => vigente && setDeudas(data))
      .catch((err) => vigente && setError(err.message))
    return () => { vigente = false }
  }, [filtro, recarga])

  function changeFiltro(next) {
    setDeudas([])
    setError('')
    setFiltro(next)
  }

  function openDetalle(deuda) {
    setPago(EMPTY_PAGO)
    setError('')
    setDetalle(deuda)
  }

  function closeDetalle() {
    setError('')
    setDetalle(null)
  }

  function handleChange(e) {
    setPago({ ...pago, [e.target.name]: e.target.value })
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setSaving(true)
    try {
      setDetalle(await api(`/deudas/${detalle.id}/pagos`, 'POST', {
        monto: Number(pago.monto),
        metodoPago: pago.metodoPago,
        referencia: pago.referencia || null,
      }))
      setPago(EMPTY_PAGO)
      setRecarga((n) => n + 1)
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="page">
      <div className="page__header">
        <h2 className="page__title">Deudas</h2>
      </div>
      {error && !detalle && <p className="alert alert--error">{error}</p>}

      <div className="tabs">
        {Object.entries(FILTROS).map(([key, f]) => (
          <button key={key} type="button" aria-pressed={filtro === key}
            className={'tabs__item' + (filtro === key ? ' tabs__item--active' : '')} onClick={() => changeFiltro(key)}>
            {f.label}
          </button>
        ))}
      </div>

      <table className="table">
        <thead>
          <tr>
            <th className="table__head">Pedido</th>
            <th className="table__head">Cliente</th>
            <th className="table__head">Fecha</th>
            <th className="table__head">Estado</th>
            <th className="table__head">Total</th>
            <th className="table__head">Pagado</th>
            <th className="table__head">Saldo</th>
            <th className="table__head"></th>
          </tr>
        </thead>
        <tbody>
          {deudas.map((d) => (
            <tr key={d.id} className="table__row">
              <td className="table__cell">{d.ordenId ? `#${d.ordenId}` : '-'}</td>
              <td className="table__cell">{d.socioNombre}</td>
              <td className="table__cell">{formatDateTime(d.fecha)}</td>
              <td className="table__cell"><EstadoBadge estado={estado(d)} /></td>
              <td className="table__cell">{formatMoney(d.total)}</td>
              <td className="table__cell">{formatMoney(d.totalPagado)}</td>
              <td className="table__cell">{formatMoney(d.saldoPendiente)}</td>
              <td className="table__cell table__cell--actions">
                <button className="button button--small" onClick={() => openDetalle(d)}>{d.pagada ? 'Ver' : 'Abonar'}</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {deudas.length === 0 && !error && <p className="page__empty">{FILTROS[filtro].vacio}</p>}

      {detalle && (
        <Modal title={`Deuda de ${detalle.socioNombre}`} onClose={closeDetalle} wide>
          {error && <p className="alert alert--error">{error}</p>}
          <p className="card__text">
            Estado: <EstadoBadge estado={estado(detalle)} /> · Pagado: {formatMoney(detalle.totalPagado)} · Saldo: {formatMoney(detalle.saldoPendiente)}
          </p>
          <div>
            {detalle.detalles.map((it, i) => (
              <div key={i} className="table__item">{it.cantidad} x {it.productoNombre} ({formatMoney(it.subtotal)})</div>
            ))}
          </div>

          <table className="table">
            <thead>
              <tr>
                <th className="table__head">Fecha</th>
                <th className="table__head">Monto</th>
                <th className="table__head">Método</th>
                <th className="table__head">Referencia</th>
              </tr>
            </thead>
            <tbody>
              {detalle.pagos.map((p) => (
                <tr key={p.id} className="table__row">
                  <td className="table__cell">{formatDateTime(p.fechaPago)}</td>
                  <td className="table__cell">{formatMoney(p.monto)}</td>
                  <td className="table__cell">{p.metodoPago}</td>
                  <td className="table__cell">{p.referencia ?? '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {detalle.pagos.length === 0 && <p className="page__empty">Sin abonos todavía.</p>}

          {!detalle.pagada && (
            <form className="form" onSubmit={handleSubmit}>
              <label className="form__field">
                <span className="form__label">Monto</span>
                <input className="form__input" type="number" min="0.01" max={detalle.saldoPendiente} step="0.01" name="monto" value={pago.monto} onChange={handleChange} required />
              </label>
              <label className="form__field">
                <span className="form__label">Método de pago</span>
                <select className="form__input" name="metodoPago" value={pago.metodoPago} onChange={handleChange} required>
                  <option value="">Seleccionar...</option>
                  {METODOS_PAGO.map((m) => <option key={m} value={m}>{m}</option>)}
                </select>
              </label>
              <label className="form__field">
                <span className="form__label">Referencia (opcional)</span>
                <input className="form__input" name="referencia" value={pago.referencia} onChange={handleChange} maxLength={255} />
              </label>
              <div className="form__actions">
                <button className="button button--primary" type="submit" disabled={saving}>{saving ? 'Registrando...' : 'Registrar abono'}</button>
                <button className="button button--ghost" type="button" onClick={closeDetalle}>Cerrar</button>
              </div>
            </form>
          )}
        </Modal>
      )}
    </section>
  )
}
