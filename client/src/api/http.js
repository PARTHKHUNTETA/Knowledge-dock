/**
 * Normalize VITE_API_URL so a bare hostname (easy mistake on Vercel) does not
 * become a same-origin relative path like /my-api.up.railway.app/index/...
 */
function resolveApiBaseUrl(raw) {
  const value = (raw || 'http://localhost:8000').trim().replace(/\/+$/, '')
  if (!value) return 'http://localhost:8000'
  if (/^https?:\/\//i.test(value)) return value
  return `https://${value}`
}

// Set VITE_API_URL in client/.env (local) or Vercel project env (production).
// Must be an absolute URL, e.g. https://knowledge-dock-production.up.railway.app
export const API_BASE_URL = resolveApiBaseUrl(import.meta.env.VITE_API_URL)

export async function request(path, options = {}) {
  const res = await fetch(`${API_BASE_URL}${path}`, options)
  const isJson = res.headers.get('content-type')?.includes('application/json')
  const body = isJson ? await res.json() : null

  if (!res.ok) {
    throw new Error(body?.error || `Request failed with status ${res.status}`)
  }

  return body
}
