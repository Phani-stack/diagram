import { create } from 'zustand'
import { api, getToken, setToken, type AuthUser } from '../lib/api'

interface AuthState {
  token: string | null
  user: AuthUser | null
  loading: boolean
  error: string | null
  init: () => Promise<void>
  login: (email: string, password: string) => Promise<void>
  register: (email: string, password: string) => Promise<void>
  loginWithOtp: (email: string, code: string, password?: string) => Promise<void>
  logout: () => void
}

export const useAuthStore = create<AuthState>((set) => ({
  token: getToken(),
  user: null,
  loading: true,
  error: null,
  init: async () => {
    const token = getToken()
    if (!token) {
      set({ loading: false, token: null, user: null })
      return
    }
    try {
      const user = await api.me()
      set({ token, user, loading: false, error: null })
    } catch {
      setToken(null)
      set({ token: null, user: null, loading: false })
    }
  },
  login: async (email, password) => {
    set({ error: null })
    const { access_token } = await api.login(email, password)
    setToken(access_token)
    const user = await api.me()
    set({ token: access_token, user })
  },
  register: async (email, password) => {
    set({ error: null })
    const { access_token } = await api.register(email, password)
    setToken(access_token)
    const user = await api.me()
    set({ token: access_token, user })
  },
  loginWithOtp: async (email, code, password) => {
    set({ error: null })
    const { access_token } = await api.verifyOtp(email, code, password)
    setToken(access_token)
    const user = await api.me()
    set({ token: access_token, user })
  },
  logout: () => {
    setToken(null)
    set({ token: null, user: null })
  },
}))
