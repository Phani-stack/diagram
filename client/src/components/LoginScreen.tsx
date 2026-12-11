import { useState } from 'react'
import { Loader2, Sparkles } from 'lucide-react'
import { useAuthStore } from '../store/useAuthStore'

export default function LoginScreen() {
  const login = useAuthStore((s) => s.login)
  const register = useAuthStore((s) => s.register)

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (busy) return
    const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null
    const isRegister = submitter?.value === 'register'
    const em = email.trim()
    if (!em.includes('@')) {
      setError('Enter a valid email address.')
      return
    }
    if (isRegister && password.length < 6) {
      setError('Password must be at least 6 characters.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      if (isRegister) await register(em, password)
      else await login(em, password)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="relative w-full h-full overflow-hidden bg-gradient-to-br from-[#eef2ff] via-[#f8f7ff] to-[#ecfdf5] flex items-center justify-center">
      <div className="pointer-events-none absolute inset-0 opacity-60">
        <div className="absolute -top-24 -left-24 w-72 h-72 rounded-full bg-[#a5d8ff]/40 blur-2xl" />
        <div className="absolute -bottom-32 -right-16 w-96 h-96 rounded-full bg-[#b2f2bb]/40 blur-2xl" />
      </div>

      <div className="relative w-[380px] max-w-[92vw] p-8 bg-white rounded-2xl shadow-[0_0_0_1px_rgba(0,0,0,0.04),0_20px_60px_rgba(60,50,150,0.18)]">
        <div className="flex items-center gap-2.5 mb-6">
          <div className="w-10 h-10 rounded-xl bg-[#6965db] text-white flex items-center justify-center">
            <Sparkles size={20} />
          </div>
          <span className="text-xl font-semibold text-[#1b1b1f]">Diagram</span>
        </div>

        <form onSubmit={submit} className="space-y-4">
          <div>
            <h2 className="text-lg font-semibold text-[#1b1b1f]">Welcome</h2>
            <p className="text-sm text-gray-500 mt-0.5">Sign in or create an account.</p>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Email</label>
            <input
              type="email"
              required
              autoFocus
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full h-11 px-3.5 rounded-xl border border-gray-300 text-sm outline-none focus:border-[#6965db] focus:ring-2 focus:ring-[#6965db]/20"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Password</label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 6 characters"
              className="w-full h-11 px-3.5 rounded-xl border border-gray-300 text-sm outline-none focus:border-[#6965db] focus:ring-2 focus:ring-[#6965db]/20"
            />
          </div>

          {error && (
            <div className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-xl px-3.5 py-2.5">
              {error}
            </div>
          )}

          <button
            type="submit"
            value="login"
            disabled={busy}
            className="w-full h-11 rounded-xl bg-[#6965db] text-white text-sm font-semibold hover:bg-[#5a56c7] disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {busy && <Loader2 size={16} className="animate-spin" />}
            Sign in
          </button>
          <button
            type="submit"
            value="register"
            disabled={busy}
            className="w-full h-10 rounded-xl border border-gray-300 text-sm font-medium text-[#1b1b1f] hover:bg-[#f7f7fa]"
          >
            Create an account
          </button>
        </form>
      </div>
    </div>
  )
}
