import { useEffect, useState } from 'react'
import { api, formatDateTime } from '../api.js'
import Modal from '../components/Modal.jsx'

// Asistencias: /asistencias (registrar entrada y listar)
const EMPTY_FORM = { email: '', fechaEntrada: '', tipoAcceso: '' }
const PASE_DIARIO = 'Pase diario'

// Fecha local en formato AAAA-MM-DD, comparable con las de la API
const hoy = () => new Date().toLocaleDateString('sv')

export default function Asistencias({ crear, onNavigate }) {
  const [asistencias, setAsistencias] = useState([])
  const [socios, setSocios] = useState([])
  const [planes, setPlanes] = useState([])
  const [inscripciones, setInscripciones] = useState(null) // null: aún no llegan
  const [form, setForm] = useState(EMPTY_FORM)
  const [formOpen, setFormOpen] = useState(Boolean(crear))
  const [error, setError] = useState('')

  async function load() {
    try {
      setAsistencias(await api('/asistencias'))
    } catch (err) {
      setError(err.message)
    }
  }

  useEffect(() => {
    load()
    // Clientes y planes para los <select> del formulario
    api('/socios').then(setSocios).catch((err) => setError(err.message))
    api('/membresias').then(setInscripciones).catch((err) => setError(err.message))
    api('/planes').then(setPlanes).catch((err) => setError(err.message))
  }, [])

  const cliente = socios.find((s) => s.email === form.email)
  const fecha = form.fechaEntrada.slice(0, 10) || hoy()
  const vigente = inscripciones?.find((m) => m.usuario.email === form.email && m.fechaInicio <= fecha && fecha <= m.fechaFin)
  // Mientras no se elija otro, se propone el plan de su inscripción
  const tipoAcceso = form.tipoAcceso || (vigente?.plan.nombre ?? '')
  const sinInscripcion = Boolean(cliente && inscripciones && !vigente)
  // Sin inscripción solo se puede registrar la entrada de hoy
  const soloPorHoy = sinInscripcion && !form.fechaEntrada

  function handleChange(e) {
    const { name, value } = e.target
    // Al cambiar de cliente se vuelve a proponer su plan
    setForm({ ...form, ...(name === 'email' && { tipoAcceso: '' }), [name]: value })
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    try {
      await api('/asistencias', 'POST', {
        email: form.email,
        tipoAcceso: soloPorHoy ? PASE_DIARIO : tipoAcceso,
        soloPorHoy,
        // Si va vacía, la API usa la fecha y hora actual
        fechaEntrada: form.fechaEntrada || null,
      })
      closeForm()
      load()
    } catch (err) {
      setError(err.message)
    }
  }

  function openForm() {
    setForm(EMPTY_FORM)
    setError('')
    setFormOpen(true)
  }

  function closeForm() {
    setForm(EMPTY_FORM)
    setFormOpen(false)
  }

  return (
    <section className="page">
      <div className="page__header">
        <h2 className="page__title">Asistencias</h2>
        <button className="button button--primary" onClick={openForm}>+ Registrar asistencia</button>
      </div>
      {error && !formOpen && <p className="alert alert--error">{error}</p>}

      {formOpen && (
        <Modal title="Registrar asistencia" onClose={closeForm}>
          <form className="form" onSubmit={handleSubmit}>
            {error && <p className="alert alert--error">{error}</p>}
            <label className="form__field">
              <span className="form__label">Cliente</span>
              {/* La API identifica al cliente por su correo */}
              <select className="form__input" name="email" value={form.email} onChange={handleChange} required>
                <option value="">Selecciona...</option>
                {socios.map((s) => (
                  <option key={s.id} value={s.email}>{s.nombres} {s.apellidos}</option>
                ))}
              </select>
            </label>
            {sinInscripcion && (
              <p className="alert alert--warning" role="status">
                {soloPorHoy
                  ? `${cliente.nombres} no tiene una inscripción vigente. Puedes registrar su entrada solo por hoy o crearle una inscripción.`
                  : `${cliente.nombres} no tenía una inscripción vigente en esa fecha. Quita la fecha para registrar la entrada de hoy.`}
              </p>
            )}
            {!sinInscripcion && (
            <label className="form__field">
              <span className="form__label">Tipo de acceso</span>
              {/* Se envía el nombre del plan como tipo de acceso */}
              <select className="form__input" name="tipoAcceso" value={tipoAcceso} onChange={handleChange} required>
                <option value="">Selecciona...</option>
                {planes.map((p) => (
                  <option key={p.id} value={p.nombre}>{p.nombre}</option>
                ))}
              </select>
            </label>
            )}
            <label className="form__field">
              <span className="form__label">Fecha y hora (opcional)</span>
              <input className="form__input" type="datetime-local" name="fechaEntrada" value={form.fechaEntrada} onChange={handleChange} />
            </label>
            <div className="form__actions">
              <button className="button button--primary" type="submit" disabled={sinInscripcion && !soloPorHoy}>
                {soloPorHoy ? 'Registrar solo por hoy' : 'Registrar'}
              </button>
              {sinInscripcion && (
                <button className="button" type="button" onClick={() => onNavigate('membresias', { socioId: cliente.id })}>Inscribir en un plan</button>
              )}
              <button className="button button--ghost" type="button" onClick={closeForm}>Cancelar</button>
            </div>
          </form>
        </Modal>
      )}

      <table className="table">
        <thead>
          <tr>
            <th className="table__head">ID</th>
            <th className="table__head">Cliente</th>
            <th className="table__head">Correo</th>
            <th className="table__head">Entrada</th>
            <th className="table__head">Tipo de acceso</th>
          </tr>
        </thead>
        <tbody>
          {asistencias.map((a) => (
            <tr key={a.id} className="table__row">
              <td className="table__cell">{a.id}</td>
              <td className="table__cell">{a.usuarioNombre}</td>
              <td className="table__cell">{a.usuarioEmail}</td>
              <td className="table__cell">{formatDateTime(a.fechaEntrada)}</td>
              <td className="table__cell">{a.tipoAcceso}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {asistencias.length === 0 && <p className="page__empty">No hay asistencias registradas.</p>}
    </section>
  )
}
