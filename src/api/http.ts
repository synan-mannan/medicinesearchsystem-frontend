import { Platform } from 'react-native'

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

let authToken: string | null = null
let onUnauthorized: (() => void) | null = null

export function setAuthToken(token: string | null) {
  authToken = token
}

export function getAuthToken() {
  return authToken
}

export function setUnauthorizedHandler(handler: (() => void) | null) {
  onUnauthorized = handler
}

export function apiOrigin() {
  const configured = process.env.EXPO_PUBLIC_API_BASE_URL?.trim()
  if (configured) return configured.replace(/\/+$/, '')
  return Platform.OS === 'android' ? 'http://10.0.2.2:8080' : 'http://localhost:8080'
}

export function webSocketUrl() {
  const url = new URL(apiOrigin())
  const protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'
  return `${protocol}//${url.host}/ws`
}

export async function apiRequest<T>(
  path: string,
  options: {
    method?: string
    body?: unknown
    params?: Record<string, string | number | undefined | null>
    signal?: AbortSignal
  } = {},
): Promise<T> {
  const url = new URL(`${apiOrigin()}${path}`)
  for (const [key, value] of Object.entries(options.params ?? {})) {
    if (value !== undefined && value !== null && value !== '') url.searchParams.set(key, String(value))
  }
  const headers: Record<string, string> = { Accept: 'application/json' }
  if (options.body !== undefined) headers['Content-Type'] = 'application/json'
  if (authToken) headers.Authorization = `Bearer ${authToken}`

  let response: Response
  try {
    response = await fetch(url, {
      method: options.method ?? 'GET',
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: options.signal,
    })
  } catch {
    throw new ApiError('The phone could not reach the server. Check EXPO_PUBLIC_API_BASE_URL.')
  }

  if (response.status === 401) {
    onUnauthorized?.()
    throw new ApiError('Sign in again to continue.', 401)
  }
  if (!response.ok) throw new ApiError(await readError(response), response.status)
  if (response.status === 204) return undefined as T
  const text = await response.text()
  if (!text) return undefined as T
  return JSON.parse(text) as T
}

async function readError(response: Response) {
  try {
    const body = (await response.json()) as { error?: string; details?: Record<string, string> }
    if (body.details && Object.keys(body.details).length > 0) return Object.values(body.details).join(' ')
    if (body.error) return body.error
  } catch {
    /* not json */
  }
  return `The request failed (${response.status}).`
}
