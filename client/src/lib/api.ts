const API_URL =
  (import.meta.env.VITE_API_URL as string | undefined) ??
  (import.meta.env.PROD ? '' : 'http://localhost:8000')

export interface ProviderInfo {
  id: string
  label: string
  models: string[]
}

export interface SettingsOut {
  provider: string
  model: string
  has_api_key: boolean
  api_key_masked: string
}

export interface ProviderConfigOut {
  id: number
  provider: string
  model: string
  has_api_key: boolean
  api_key_masked: string
  active: boolean
}

export interface ModelInfo {
  id: string
  label: string
}

export interface AuthUser {
  id: number
  email: string
}

export interface ChatMessage {
  role: 'user' | 'assistant'
  content: string
}

const TOKEN_KEY = 'auth_token'

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY)
}

export function setToken(token: string | null): void {
  if (token) localStorage.setItem(TOKEN_KEY, token)
  else localStorage.removeItem(TOKEN_KEY)
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken()
  let res: Response
  try {
    res = await fetch(`${API_URL}${path}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(options.headers ?? {}),
      },
    })
  } catch {
    throw new Error(
      `Cannot reach the server at ${API_URL}. Make sure the backend is deployed and VITE_API_URL is set.`
    )
  }
  if (!res.ok) {
    let detail = `Request failed (${res.status})`
    try {
      const body = await res.json()
      const d = body?.detail
      if (typeof d === 'string') detail = d
      else if (Array.isArray(d)) detail = d.map((e: { msg?: string }) => e?.msg ?? 'Invalid input').join(', ')
      else if (d) detail = JSON.stringify(d)
    } catch {
      /* ignore */
    }
    throw new Error(detail)
  }
  return res.json() as Promise<T>
}

export const api = {
  register: (email: string, password: string) =>
    request<{ access_token: string }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  login: (email: string, password: string) =>
    request<{ access_token: string }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  me: () => request<AuthUser>('/auth/me'),
  providers: () => request<ProviderInfo[]>('/providers'),
  getSettings: () => request<SettingsOut>('/settings'),
  updateSettings: (provider: string, model: string, apiKey?: string) =>
    request<SettingsOut>('/settings', {
      method: 'PUT',
      body: JSON.stringify({ provider, model, api_key: apiKey ?? null }),
    }),
  providerModels: (provider: string) => request<ModelInfo[]>(`/providers/${provider}/models`),
  listConfigs: () => request<ProviderConfigOut[]>('/configs'),
  addConfig: (provider: string, model: string, apiKey?: string) =>
    request<ProviderConfigOut>('/configs', {
      method: 'POST',
      body: JSON.stringify({ provider, model, api_key: apiKey ?? null }),
    }),
  updateConfig: (id: number, provider: string, model: string, apiKey?: string) =>
    request<ProviderConfigOut>(`/configs/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ provider, model, api_key: apiKey ?? null }),
    }),
  deleteConfig: (id: number) =>
    request<{ ok: boolean }>(`/configs/${id}`, { method: 'DELETE' }),
  activateConfig: (id: number) =>
    request<SettingsOut>(`/configs/${id}/activate`, { method: 'POST' }),
  generate: (prompt: string, history: ChatMessage[], canvasSummary: string) =>
    request<{ result: unknown }>('/ai/generate', {
      method: 'POST',
      body: JSON.stringify({ prompt, history, canvas_summary: canvasSummary }),
    }),
  getWorkspace: () => request<{ data: Record<string, unknown> }>('/workspace'),
  saveWorkspace: (data: Record<string, unknown>) =>
    request<{ data: Record<string, unknown> }>('/workspace', {
      method: 'PUT',
      body: JSON.stringify({ data }),
    }),
  shareCreate: (data: Record<string, unknown>, pageId?: string, expiresInMinutes?: number) =>
    request<{ id: number; token: string; url: string; page_id: string }>('/shares', {
      method: 'POST',
      body: JSON.stringify({
        data,
        page_id: pageId ?? '',
        expires_in_minutes: expiresInMinutes ?? null,
      }),
    }),
  shareGet: (token: string) =>
    request<{ data: Record<string, unknown> }>(`/shares/${token}`, {
      method: 'GET',
    }),
  shareList: () =>
    request<{ id: number; token: string; url: string; page_id: string }[]>('/shares'),
  shareDelete: (shareId: number) =>
    request<{ ok: boolean }>(`/shares/${shareId}`, { method: 'DELETE' }),
}
