// Set VITE_API_URL in client/.env (local) or Vercel project env (production).
// Example production value: https://knowledgedock-api.up.railway.app
export const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000'

export async function request(path, options = {}) {
  const res = await fetch(`${API_BASE_URL}${path}`, options)
  const isJson = res.headers.get('content-type')?.includes('application/json')
  const body = isJson ? await res.json() : null

  if (!res.ok) {
    throw new Error(body?.error || `Request failed with status ${res.status}`)
  }

  return body
}
