import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { api, tokenStore } from './api'
import type { Me, Session } from './types'

type AuthState = {
  user: Me | null
  loading: boolean
  login: (email: string, password: string) => Promise<Me>
  register: (body: Record<string, string>) => Promise<Me>
  logout: () => void
  refresh: () => Promise<void>
  can: (...perms: string[]) => boolean
}

const AuthContext = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Me | null>(null)
  const [loading, setLoading] = useState(!!tokenStore.get())
  const qc = useQueryClient()

  useEffect(() => {
    if (!tokenStore.get()) return
    api.get<Me>('/auth/me').then(setUser).catch(() => tokenStore.clear()).finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    const onLogout = () => { setUser(null); qc.clear() }
    window.addEventListener('butik:logout', onLogout)
    return () => window.removeEventListener('butik:logout', onLogout)
  }, [qc])

  const accept = useCallback((s: Session) => { tokenStore.set(s.token); setUser(s.user); return s.user }, [])

  const value = useMemo<AuthState>(() => ({
    user,
    loading,
    login: async (email, password) => accept(await api.post<Session>('/auth/login', { email, password })),
    register: async (body) => accept(await api.post<Session>('/auth/register', body)),
    logout: () => { tokenStore.clear(); setUser(null); qc.clear() },
    refresh: async () => { accept(await api.post<Session>('/auth/refresh')) },
    can: (...perms) => !!user && perms.some((p) => user.permissions.includes(p)),
  }), [user, loading, accept, qc])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('AuthProvider eksik')
  return ctx
}
