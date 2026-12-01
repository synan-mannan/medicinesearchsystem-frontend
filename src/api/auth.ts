import * as SecureStore from 'expo-secure-store'
import { Platform } from 'react-native'
import { apiRequest, setAuthToken } from './http'
import type { AuthSession, CurrentUser } from './types'

const STORAGE_KEY = 'medicine-search.session'

function getStoredValue() {
  if (Platform.OS === 'web') {
    return Promise.resolve(localStorage.getItem(STORAGE_KEY))
  }
  return SecureStore.getItemAsync(STORAGE_KEY)
}

async function setStoredValue(value: string) {
  if (Platform.OS === 'web') {
    localStorage.setItem(STORAGE_KEY, value)
    return
  }
  await SecureStore.setItemAsync(STORAGE_KEY, value)
}

async function deleteStoredValue() {
  if (Platform.OS === 'web') {
    localStorage.removeItem(STORAGE_KEY)
    return
  }
  await SecureStore.deleteItemAsync(STORAGE_KEY)
}

export async function readStoredSession(): Promise<AuthSession | null> {
  const raw = await getStoredValue()
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw) as AuthSession
    return parsed.accessToken ? parsed : null
  } catch {
    return null
  }
}

export async function storeSession(session: AuthSession | null) {
  if (!session) {
    setAuthToken(null)
    await deleteStoredValue()
    return
  }
  setAuthToken(session.accessToken)
  await setStoredValue(JSON.stringify(session))
}

export function login(email: string, password: string) {
  return apiRequest<AuthSession>('/api/auth/login', { method: 'POST', body: { email, password } })
}

export function registerCustomer(body: {
  name: string
  email: string
  password: string
  phone: string
  latitude: number
  longitude: number
}) {
  return apiRequest<AuthSession>('/api/auth/register/customer', { method: 'POST', body })
}

export function registerPharmacy(body: {
  name: string
  email: string
  password: string
  phone: string
  address: string
  city: string
  state: string
  pincode: string
  latitude: number
  longitude: number
}) {
  return apiRequest<AuthSession>('/api/auth/register/pharmacy', { method: 'POST', body })
}

export function currentUser() {
  return apiRequest<CurrentUser>('/api/auth/me')
}
