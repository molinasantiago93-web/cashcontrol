const BASE = process.env.NEXT_PUBLIC_BACKEND_URL ?? 'http://localhost:3001'

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }))
    throw new Error(err.error ?? res.statusText)
  }
  return res.json()
}

/** Agrega ?org=xxx al path si no tiene ya query params */
function withOrg(path: string, org: string): string {
  const sep = path.includes('?') ? '&' : '?'
  return `${path}${sep}org=${org}`
}

export const api = {
  get: <T>(path: string, org?: string, signal?: AbortSignal) =>
    request<T>(org ? withOrg(path, org) : path, { signal }),
  post: <T>(path: string, body: unknown, org?: string) =>
    request<T>(org ? withOrg(path, org) : path, { method: 'POST', body: JSON.stringify(body) }),
  put: <T>(path: string, body: unknown, org?: string) =>
    request<T>(org ? withOrg(path, org) : path, { method: 'PUT', body: JSON.stringify(body) }),
  delete: <T>(path: string, org?: string) =>
    request<T>(org ? withOrg(path, org) : path, { method: 'DELETE' }),
}
