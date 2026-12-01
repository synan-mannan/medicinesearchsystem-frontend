import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { currentUser, readStoredSession, storeSession } from '../api/auth'
import { setUnauthorizedHandler } from '../api/http'
import type { AuthSession, CurrentUser, Role } from '../api/types'
import { realtimeClient } from '../realtime/socket'

export function homePath(role: Role) {
  return role === 'PHARMACY' ? '/pharmacy' : '/customer'
}

interface AuthContextValue {
  user: CurrentUser | null
  ready: boolean
  establish: (session: AuthSession) => Promise<void>
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<CurrentUser | null>(null)
  const [ready, setReady] = useState(false)

  async function establish(session: AuthSession) {
    await storeSession(session)
    const profile = await currentUser()
    setUser(profile)
    realtimeClient.connect()
  }

  async function signOut() {
    realtimeClient.disconnect()
    await storeSession(null)
    setUser(null)
  }

  useEffect(() => {
    setUnauthorizedHandler(() => {
      void signOut()
    })
    readStoredSession()
      .then(async (existing) => {
        if (!existing) return
        await storeSession(existing)
        const profile = await currentUser()
        setUser(profile)
        realtimeClient.connect()
      })
      .catch(() => {
        void signOut()
      })
      .finally(() => setReady(true))
    return () => setUnauthorizedHandler(null)
  }, [])

  const value = useMemo(() => ({ user, ready, establish, signOut }), [user, ready])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const value = useContext(AuthContext)
  if (!value) throw new Error('AuthProvider is missing.')
  return value
}
