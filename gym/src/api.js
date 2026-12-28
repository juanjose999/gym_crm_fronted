// Todas las llamadas a la API pasan por aquí.
// La API siempre responde { success, message, data }; devolvemos solo "data".

// URL de la API desde la variable de entorno VITE_API_URL (p. ej. en Vercel).
// Sin ella se usa "/api", que en desarrollo el proxy de Vite manda a localhost:8080.
const BASE_URL = (import.meta.env.VITE_API_URL || '/api').replace(/\/+$/, '')

// ---------- Sesión (se guarda en localStorage) ----------

export function getSession() {
  const session = JSON.parse(localStorage.getItem('session'))
  // Sin tokens o usuario está dañada: se trata como si no hubiera sesión
  return session?.tokens && session?.user ? session : null
}

export function saveSession(session) {
  localStorage.setItem('session', JSON.stringify(session))
}

// Mezcla una respuesta de la API (tokens, user, gimnasio) con la sesión actual.
// refresh y cambio de contraseña traen dashboardResponse en null: conservamos el que había.
export function updateSession(data) {
  const actual = getSession()
  if (!actual) return // se cerró sesión mientras llegaba la respuesta: no hay que revivirla
  saveSession({ ...actual, ...data, dashboardResponse: data.dashboardResponse ?? actual.dashboardResponse })
}

export function clearSession() {
  localStorage.removeItem('session')
}

// ---------- Petición genérica ----------

export async function api(path, method = 'GET', body = null, retry = true) {
  const session = getSession()

  const headers = { 'Content-Type': 'application/json' }
  if (session) {
    headers.Authorization = `Bearer ${session.tokens.accessToken}`
  }

  const res = await fetch(BASE_URL + path, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  })

  // El access token dura 15 min: si caducó, pedimos uno nuevo y repetimos una vez
  if (res.status === 401 && session && retry) {
    const ok = await refreshTokens(session.tokens.refreshToken)
    if (ok) return api(path, method, body, false)

    // Si ya se salió mientras tanto, no recargamos: el usuario está en el login
    if (getSession()) {
      clearSession()
      window.location.reload()
    }
    throw new Error('Tu sesión terminó, ingresa nuevamente')
  }

  // DELETE responde 204 sin cuerpo
  if (res.status === 204) return null

  const json = await res.json().catch(() => null)
  if (!res.ok) {
    throw new Error(json?.message || `Error ${res.status}`)
  }
  return json.data
}

// Devuelve los datos nuevos, o null si el refresh token ya no sirve
async function pedirTokens(refreshToken) {
  const res = await fetch(BASE_URL + '/auth/refresh', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken }),
  })
  return res.ok ? (await res.json()).data : null
}

async function refreshTokens(refreshToken) {
  const data = await pedirTokens(refreshToken)
  if (data) updateSession(data)
  return Boolean(data)
}

// Sale de inmediato en este equipo y luego invalida los tokens en la API.
// Sin conexión no se pueden invalidar, pero igual se sale.
export async function logout() {
  const session = getSession()
  clearSession()
  if (!session) return

  const revocar = (token) =>
    fetch(BASE_URL + '/auth/logout', { method: 'POST', headers: { Authorization: `Bearer ${token}` } })
  try {
    const res = await revocar(session.tokens.accessToken)
    if (res.status === 401) { // access token caducado
      const data = await pedirTokens(session.tokens.refreshToken)
      if (data) await revocar(data.tokens.accessToken)
    }
  } catch {
    // sin conexión
  }
}

// ---------- Constantes ----------

export const METODOS_PAGO = ['Efectivo', 'Nequi', 'Especie']

// ---------- Utilidades de formato ----------

export function formatMoney(value) {
  return '$' + Number(value ?? 0).toLocaleString('es-CL')
}

export function formatDateTime(value) {
  return value ? new Date(value).toLocaleString('es-CL') : '-'
}
