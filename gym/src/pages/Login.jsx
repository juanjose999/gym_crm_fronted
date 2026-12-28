import { useState } from 'react'
import { api, saveSession } from '../api.js'
import Icon from '../components/Icon.jsx'

// Formas de entrar:
//  - admin:  correo + contraseña      -> POST /auth/login
//  - socio:  correo + código recibido -> POST /auth/socio/codigo y /auth/socio/acceso
//  - signup: nuevo gimnasio + admin   -> POST /auth/signup
// Y para recuperar la contraseña del admin:
//  - recuperar: correo, luego código  -> POST /auth/password/recuperar y /restablecer
const EMPTY_FORM = {
  email: '',
  password: '',
  codigo: '',
  nombreGimnasio: '',
  nombres: '',
  apellidos: '',
  telefono: '',
}

const YEAR = new Date().getFullYear()

const MODES = {
  admin: {
    tab: 'Administrador',
    title: 'Bienvenido de nuevo',
    subtitle: 'Ingresa a tu panel para gestionar tu gimnasio.',
    submit: 'Iniciar sesión',
  },
  socio: {
    tab: 'Cliente',
    title: 'Acceso de clientes',
    subtitle: 'Te enviaremos un código a tu correo para entrar.',
    submit: 'Enviar código',
  },
  signup: {
    tab: 'Registrar gimnasio',
    title: 'Crea tu cuenta',
    subtitle: 'Registra tu gimnasio y empieza en minutos.',
    submit: 'Crear cuenta',
  },
  // Sin pestaña: se abre desde "¿Olvidaste tu contraseña?"
  recuperar: {
    title: 'Recupera tu contraseña',
    subtitle: 'Te enviaremos un código al correo de tu cuenta de administrador.',
    submit: 'Enviar código',
  },
}

export default function Login({ onLogin }) {
  const [mode, setMode] = useState('admin')
  const [form, setForm] = useState(EMPTY_FORM)
  const [codigoEnviado, setCodigoEnviado] = useState(false) // segundo paso de cliente y recuperar
  const [error, setError] = useState('')
  const [aviso, setAviso] = useState('')
  const [loading, setLoading] = useState(false)
  const [verPassword, setVerPassword] = useState(false)

  const texts = MODES[mode]
  const usaCodigo = mode === 'socio' || mode === 'recuperar'
  const pidePassword = mode === 'admin' || mode === 'signup' || (mode === 'recuperar' && codigoEnviado)
  const passwordNueva = mode !== 'admin'
  const submitLabel = usaCodigo && codigoEnviado ? (mode === 'socio' ? 'Entrar' : 'Cambiar contraseña') : texts.submit

  function handleChange(e) {
    setForm({ ...form, [e.target.name]: e.target.value })
  }

  function changeMode(next) {
    setMode(next)
    setForm({ ...form, password: '', codigo: '' })
    setCodigoEnviado(false)
    setVerPassword(false)
    setError('')
    setAviso('')
  }

  async function enviarCodigo() {
    await api(mode === 'socio' ? '/auth/socio/codigo' : '/auth/password/recuperar', 'POST', { email: form.email })
    setForm({ ...form, codigo: '' })
    setCodigoEnviado(true)
    // La API responde igual exista o no el correo
    setAviso('Si el correo está registrado, recibirás un código de 6 dígitos. Vence en 10 minutos.')
  }

  async function reenviarCodigo() {
    setError('')
    setAviso('')
    setLoading(true)
    try {
      await enviarCodigo()
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setAviso('')
    setLoading(true)
    try {
      if (usaCodigo && !codigoEnviado) {
        await enviarCodigo()
        return
      }
      if (mode === 'recuperar') {
        await api('/auth/password/restablecer', 'POST', { email: form.email, codigo: form.codigo, passwordNueva: form.password })
        changeMode('admin')
        setAviso('Contraseña actualizada. Ya puedes iniciar sesión.')
        return
      }

      let data
      if (mode === 'admin') {
        data = await api('/auth/login', 'POST', { email: form.email, password: form.password })
      } else if (mode === 'socio') {
        data = await api('/auth/socio/acceso', 'POST', { email: form.email, codigo: form.codigo })
      } else {
        data = await api('/auth/signup', 'POST', { ...form, telefono: form.telefono || null })
      }
      saveSession(data)
      onLogin(data)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="auth">
      <div className="auth__panel">
        <div className="auth__brand">
          <img className="header__logo" src="/gymcrm.png" alt="GymCRM" />
        </div>

        <div className="card auth__card">
          <h1 className="auth__title">{texts.title}</h1>
          <p className="auth__subtitle">{texts.subtitle}</p>

          <div className="tabs" role="tablist">
            {Object.entries(MODES).filter(([, m]) => m.tab).map(([key, m]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={mode === key}
                className={'tabs__item' + (mode === key ? ' tabs__item--active' : '')}
                onClick={() => changeMode(key)}
              >
                {m.tab}
              </button>
            ))}
          </div>

          {error && <p className="alert alert--error" role="alert">{error}</p>}
          {aviso && <p className="alert alert--info" role="status">{aviso}</p>}

          <form className="form" onSubmit={handleSubmit}>
            {mode === 'signup' && (
              <>
                <label className="form__field">
                  <span className="form__label">Nombre del gimnasio</span>
                  <input className="form__input" name="nombreGimnasio" value={form.nombreGimnasio} onChange={handleChange} placeholder="Ej. Arboledas Fitness" required />
                </label>
                <div className="auth__row">
                  <label className="form__field">
                    <span className="form__label">Nombres</span>
                    <input className="form__input" name="nombres" value={form.nombres} onChange={handleChange} autoComplete="given-name" required />
                  </label>
                  <label className="form__field">
                    <span className="form__label">Apellidos</span>
                    <input className="form__input" name="apellidos" value={form.apellidos} onChange={handleChange} autoComplete="family-name" required />
                  </label>
                </div>
                <label className="form__field">
                  <span className="form__label">Teléfono (opcional)</span>
                  <input className="form__input" type="tel" name="telefono" value={form.telefono} onChange={handleChange} autoComplete="tel" />
                </label>
              </>
            )}

            <label className="form__field">
              <span className="form__label">Correo</span>
              <input className="form__input" type="email" name="email" value={form.email} onChange={handleChange} placeholder="tu@correo.com" autoComplete="email" required readOnly={usaCodigo && codigoEnviado} />
            </label>

            {usaCodigo && codigoEnviado && (
              <label className="form__field">
                <span className="form__label">Código</span>
                <input
                  className="form__input auth__code"
                  name="codigo"
                  value={form.codigo}
                  onChange={handleChange}
                  placeholder="000000"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  title="6 dígitos"
                  autoFocus
                  required
                />
              </label>
            )}

            {pidePassword && (
              <div className="form__field">
                <label className="form__label" htmlFor="password">{mode === 'recuperar' ? 'Contraseña nueva' : 'Contraseña'}</label>
                <div className="auth__password">
                  <input
                    id="password"
                    className="form__input"
                    type={verPassword ? 'text' : 'password'}
                    name="password"
                    value={form.password}
                    onChange={handleChange}
                    placeholder={passwordNueva ? 'Mínimo 6 caracteres' : '••••••••'}
                    autoComplete={passwordNueva ? 'new-password' : 'current-password'}
                    required
                    minLength={passwordNueva ? 6 : undefined}
                    maxLength={passwordNueva ? 72 : undefined}
                  />
                  <button
                    className="auth__eye"
                    type="button"
                    onClick={() => setVerPassword(!verPassword)}
                    aria-label={verPassword ? 'Ocultar contraseña' : 'Ver contraseña'}
                    title={verPassword ? 'Ocultar contraseña' : 'Ver contraseña'}
                  >
                    <Icon name={verPassword ? 'ocultar' : 'ver'} />
                  </button>
                </div>
              </div>
            )}

            <button className="button button--primary auth__submit" type="submit" disabled={loading}>
              {loading ? 'Procesando...' : submitLabel}
            </button>

            {usaCodigo && codigoEnviado && (
              <div className="auth__links">
                <button className="auth__link" type="button" onClick={reenviarCodigo} disabled={loading}>Reenviar código</button>
                <button className="auth__link" type="button" onClick={() => changeMode(mode)} disabled={loading}>Usar otro correo</button>
              </div>
            )}
            {mode === 'admin' && (
              <div className="auth__links">
                <button className="auth__link" type="button" onClick={() => changeMode('recuperar')}>¿Olvidaste tu contraseña?</button>
              </div>
            )}
            {mode === 'recuperar' && !codigoEnviado && (
              <div className="auth__links">
                <button className="auth__link" type="button" onClick={() => changeMode('admin')}>Volver a iniciar sesión</button>
              </div>
            )}
          </form>
        </div>

        <p className="auth__footer">© {YEAR} GymCRM · Gestión para gimnasios</p>
      </div>
    </div>
  )
}
