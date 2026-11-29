const TOKEN_KEY = 'butik.token'

export class ApiError extends Error {
  status: number
  code: string
  fields?: Record<string, string>
  reference?: string
  constructor(status: number, code: string, message: string, fields?: Record<string, string>, reference?: string) {
    super(message)
    this.status = status
    this.code = code
    this.fields = fields
    this.reference = reference
  }
}

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (t: string) => localStorage.setItem(TOKEN_KEY, t),
  clear: () => localStorage.removeItem(TOKEN_KEY),
}

type Query = Record<string, string | number | boolean | null | undefined>

function qs(params?: Query) {
  if (!params) return ''
  const s = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== '') s.set(k, String(v))
  const str = s.toString()
  return str ? `?${str}` : ''
}

async function request<T>(method: string, path: string, body?: unknown, params?: Query): Promise<T> {
  const token = tokenStore.get()
  let res: Response
  try {
    res = await fetch(`/api/v1${path}${qs(params)}`, {
      method,
      headers: {
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    })
  } catch {
    throw new ApiError(0, 'NETWORK', 'Sunucuya ulaşılamıyor. Bağlantınızı kontrol edin.')
  }
  if (res.status === 401 && token) {
    tokenStore.clear()
    window.dispatchEvent(new Event('butik:logout'))
  }
  if (!res.ok) {
    let data: { code?: string; message?: string; fields?: Record<string, string>; reference?: string } = {}
    try { data = await res.json() } catch { /* boş gövde */ }
    const fallback = res.status === 403
      ? 'Bu işlemi gerçekleştirmek için yetkiniz bulunmuyor.'
      : res.status === 401 ? 'Oturumunuz sona erdi. Lütfen tekrar giriş yapın.'
      : 'İşlem şu anda tamamlanamadı. Lütfen tekrar deneyin.'
    throw new ApiError(res.status, data.code ?? 'ERROR', data.message ?? fallback, data.fields, data.reference)
  }
  if (res.status === 204) return undefined as T
  const text = await res.text()
  return (text ? JSON.parse(text) : undefined) as T
}

export const api = {
  get: <T>(path: string, params?: Query) => request<T>('GET', path, undefined, params),
  post: <T>(path: string, body?: unknown) => request<T>('POST', path, body ?? {}),
  put: <T>(path: string, body?: unknown) => request<T>('PUT', path, body ?? {}),
  patch: <T>(path: string, body?: unknown) => request<T>('PATCH', path, body ?? {}),
}
