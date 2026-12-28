import { useEffect, useState } from 'react'
import { api, getSession, updateSession } from '../api.js'
import Modal from '../components/Modal.jsx'

// Cuenta del administrador y su gimnasio: /gimnasio, /gimnasio/admins y PUT /auth/password
const EMPTY_ADMIN = { nombres: '', apellidos: '', telefono: '', email: '', password: '' }
const EMPTY_PASSWORD = { passwordActual: '', passwordNueva: '' }

export default function Gimnasio({ onSessionChange }) {
  const { user } = getSession() ?? { user: {} }
  const [guardado, setGuardado] = useState(getSession()?.gimnasio.nombre ?? '')
  const [editado, setEditado] = useState(null) // null: sin cambios, se muestra el guardado
  const nombre = editado ?? guardado
  const [admins, setAdmins] = useState([])
  const [admin, setAdmin] = useState(EMPTY_ADMIN)
  const [formOpen, setFormOpen] = useState(false)
  const [password, setPassword] = useState(EMPTY_PASSWORD)
  const [error, setError] = useState('')
  const [aviso, setAviso] = useState('')

  useEffect(() => {
    api('/gimnasio').then((g) => setGuardado(g.nombre)).catch((err) => setError(err.message))
    api('/gimnasio/admins').then(setAdmins).catch((err) => setError(err.message))
  }, [])

  // Ejecuta una acción mostrando su error o su aviso de éxito
  async function ejecutar(e, accion, exito) {
    e.preventDefault()
    setError('')
    setAviso('')
    try {
      await accion()
      setAviso(exito)
    } catch (err) {
      setError(err.message)
    }
  }

  function guardarNombre(e) {
    ejecutar(e, async () => {
      const gimnasio = await api('/gimnasio', 'PUT', { nombre })
      setGuardado(gimnasio.nombre)
      setEditado(null)
      updateSession({ gimnasio: { id: gimnasio.id, nombre: gimnasio.nombre } })
      onSessionChange()
    }, 'Nombre actualizado.')
  }

  function agregarAdmin(e) {
    ejecutar(e, async () => {
      await api('/gimnasio/admins', 'POST', { ...admin, telefono: admin.telefono || null })
      closeForm()
      setAdmins(await api('/gimnasio/admins'))
    }, 'Administrador agregado.')
  }

  function cambiarPassword(e) {
    ejecutar(e, async () => {
      // Devuelve tokens nuevos: los anteriores dejan de servir
      updateSession(await api('/auth/password', 'PUT', password))
      setPassword(EMPTY_PASSWORD)
    }, 'Contraseña actualizada. Se cerraron tus otras sesiones.')
  }

  function openForm() {
    setAdmin(EMPTY_ADMIN)
    setError('')
    setAviso('')
    setFormOpen(true)
  }

  function closeForm() {
    setError('')
    setAdmin(EMPTY_ADMIN)
    setFormOpen(false)
  }

  const changeAdmin = (e) => setAdmin({ ...admin, [e.target.name]: e.target.value })
  const changePassword = (e) => setPassword({ ...password, [e.target.name]: e.target.value })

  return (
    <section className="page">
      <h2 className="page__title">Mi cuenta</h2>
      {error && !formOpen && <p className="alert alert--error" role="alert">{error}</p>}
      {aviso && <p className="alert alert--info" role="status">{aviso}</p>}

      <div className="card">
        <h3 className="card__title">Mis datos</h3>
        <dl className="datos">
          <div><dt>Nombre</dt><dd>{user.nombres} {user.apellidos}</dd></div>
          <div><dt>Correo</dt><dd>{user.email}</dd></div>
          <div><dt>Teléfono</dt><dd>{user.telefono || '-'}</dd></div>
        </dl>
      </div>

      <div className="card">
        <div className="card__header"><h3 className="card__title">Datos del gimnasio</h3></div>
        <form className="form" onSubmit={guardarNombre}>
          <label className="form__field">
            <span className="form__label">Nombre</span>
            <input className="form__input" value={nombre} onChange={(e) => setEditado(e.target.value)} maxLength={100} required />
          </label>
          <div className="form__actions">
            <button className="button button--primary" type="submit">Guardar nombre</button>
          </div>
        </form>
      </div>

      <div className="page__header">
        <h2 className="page__title">Administradores</h2>
        <button className="button button--primary" onClick={openForm}>+ Agregar administrador</button>
      </div>
      <table className="table">
        <thead>
          <tr>
            <th className="table__head">Nombre</th>
            <th className="table__head">Correo</th>
            <th className="table__head">Teléfono</th>
          </tr>
        </thead>
        <tbody>
          {admins.map((a) => (
            <tr key={a.id} className="table__row">
              <td className="table__cell">{a.nombres} {a.apellidos}</td>
              <td className="table__cell">{a.email}</td>
              <td className="table__cell">{a.telefono ?? '-'}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="card">
        <div className="card__header"><h3 className="card__title">Cambiar mi contraseña</h3></div>
        <form className="form" onSubmit={cambiarPassword}>
          <label className="form__field">
            <span className="form__label">Contraseña actual</span>
            <input className="form__input" type="password" name="passwordActual" value={password.passwordActual} onChange={changePassword} autoComplete="current-password" required />
          </label>
          <label className="form__field">
            <span className="form__label">Contraseña nueva</span>
            <input className="form__input" type="password" name="passwordNueva" value={password.passwordNueva} onChange={changePassword} autoComplete="new-password" minLength={6} maxLength={72} placeholder="Mínimo 6 caracteres" required />
          </label>
          <div className="form__actions">
            <button className="button button--primary" type="submit">Cambiar contraseña</button>
          </div>
        </form>
      </div>

      {formOpen && (
        <Modal title="Nuevo administrador" onClose={closeForm}>
          <form className="form" onSubmit={agregarAdmin}>
            {error && <p className="alert alert--error">{error}</p>}
            <label className="form__field">
              <span className="form__label">Nombres</span>
              <input className="form__input" name="nombres" value={admin.nombres} onChange={changeAdmin} maxLength={100} required />
            </label>
            <label className="form__field">
              <span className="form__label">Apellidos</span>
              <input className="form__input" name="apellidos" value={admin.apellidos} onChange={changeAdmin} maxLength={100} required />
            </label>
            <label className="form__field">
              <span className="form__label">Teléfono (opcional)</span>
              <input className="form__input" type="tel" name="telefono" value={admin.telefono} onChange={changeAdmin} />
            </label>
            <label className="form__field">
              <span className="form__label">Correo</span>
              <input className="form__input" type="email" name="email" value={admin.email} onChange={changeAdmin} autoComplete="off" required />
            </label>
            <label className="form__field">
              <span className="form__label">Contraseña inicial</span>
              <input className="form__input" type="password" name="password" value={admin.password} onChange={changeAdmin} autoComplete="new-password" minLength={6} maxLength={72} required />
            </label>
            <div className="form__actions">
              <button className="button button--primary" type="submit">Agregar</button>
              <button className="button button--ghost" type="button" onClick={closeForm}>Cancelar</button>
            </div>
          </form>
        </Modal>
      )}
    </section>
  )
}
