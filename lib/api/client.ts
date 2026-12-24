/**
 * Minimal client for the PediSpectra backend.
 *
 * Switch: NEXT_PUBLIC_DATA_SOURCE=api turns it on (default "mock" keeps the localStorage demo).
 * NEXT_PUBLIC_API_BASE_URL is the backend URL, e.g. https://pedispectra-api-xxxx.ondigitalocean.app
 * Both are read at build time, so Vercel needs a redeploy after changing them.
 *
 * Auth: the backend sets an httpOnly cookie, but browsers often drop cookies between a vercel.app
 * site and an ondigitalocean.app API. Until both share one domain, the login token is also kept in
 * localStorage and sent as "Authorization: Bearer". That is weaker against script injection than a
 * cookie, so move to the shared-domain cookie before real patient data is handled.
 */

export const DATA_SOURCE = process.env.NEXT_PUBLIC_DATA_SOURCE === 'api' ? 'api' : 'mock'
export const API_BASE_URL = (process.env.NEXT_PUBLIC_API_BASE_URL ?? '').replace(/\/+$/, '')

export function isApiMode(): boolean {
  return DATA_SOURCE === 'api' && API_BASE_URL.length > 0
}

const TOKEN_KEY = 'orp-api-token'

export function getToken(): string | null {
  if (typeof window === 'undefined') return null
  try {
    return localStorage.getItem(TOKEN_KEY)
  } catch {
    return null
  }
}

export function setToken(token: string | null) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token)
    else localStorage.removeItem(TOKEN_KEY)
  } catch {}
}

export class ApiError extends Error {
  status: number
  code: string
  details?: unknown

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message)
    this.status = status
    this.code = code
    this.details = details
  }
}

type FetchOptions = {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE'
  body?: unknown
  query?: Record<string, string | number | undefined | null>
}

export async function apiFetch<T>(path: string, opts: FetchOptions = {}): Promise<T> {
  const url = new URL(API_BASE_URL + path)
  for (const [k, v] of Object.entries(opts.query ?? {})) {
    if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, String(v))
  }
  const headers: Record<string, string> = {}
  if (opts.body !== undefined) headers['Content-Type'] = 'application/json'
  const token = getToken()
  if (token) headers['Authorization'] = `Bearer ${token}`

  let res: Response
  try {
    res = await fetch(url.toString(), {
      method: opts.method ?? 'GET',
      headers,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
      credentials: 'include',
    })
  } catch {
    throw new ApiError(0, 'network_error', 'Could not reach the server. Check your connection and try again.')
  }

  if (res.status === 204) return undefined as T
  let data: unknown = null
  try {
    data = await res.json()
  } catch {
    data = null
  }
  if (!res.ok) {
    const err = (data as { error?: { code?: string; message?: string; details?: unknown } } | null)?.error
    if (res.status === 401) setToken(null)
    throw new ApiError(
      res.status,
      err?.code ?? 'http_error',
      err?.message ?? 'Something went wrong. Please try again.',
      err?.details,
    )
  }
  return data as T
}

/** Upload a file straight to storage with the signed link the backend returned. */
export async function uploadToSignedUrl(url: string, file: File, headers: Record<string, string>) {
  let res: Response
  try {
    res = await fetch(url, { method: 'PUT', headers, body: file })
  } catch {
    throw new ApiError(0, 'upload_failed', 'The upload did not go through. Please try again.')
  }
  if (!res.ok) throw new ApiError(res.status, 'upload_failed', 'The upload did not go through. Please try again.')
}

export function errorMessage(e: unknown): string {
  return e instanceof Error ? e.message : 'Something went wrong. Please try again.'
}
