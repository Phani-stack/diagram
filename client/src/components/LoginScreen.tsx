import { useState } from 'react'
import { Loader2 } from 'lucide-react'
import { useAuthStore } from '../store/useAuthStore'
import SketchBackground from './SketchBackground'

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
      <SketchBackground />

      <div className="relative w-[400px] max-w-[92vw] p-8 bg-white/95 backdrop-blur rounded-3xl shadow-[0_0_0_1px_rgba(0,0,0,0.04),0_24px_70px_rgba(60,50,150,0.22)] fade-up">
        <div className="flex items-center gap-3 mb-7">
          <svg
            width="42"
            height="42"
            viewBox="0 0 42 42"
            fill="none"
            stroke="#6965db"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <rect x="4" y="6" width="15" height="11" rx="2.5" />
            <rect x="23" y="25" width="15" height="11" rx="2.5" />
            <path d="M 19 11.5 C 26 11.5, 23 30.5, 23 30.5" />
            <circle cx="19" cy="11.5" r="1.6" fill="#6965db" />
            <circle cx="23" cy="30.5" r="1.6" fill="#6965db" />
          </svg>
          <div>
            <div className="text-xl font-semibold text-[#1b1b1f] leading-tight">Diagram</div>
            <div className="text-xs text-gray-500">Sketch · connect · create</div>
          </div>
        </div>

        <form onSubmit={submit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Email</label>
            <input
              type="email"
              required
              autoFocus
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full h-11 px-3.5 rounded-xl border border-gray-300 text-sm outline-none transition focus:border-[#6965db] focus:ring-2 focus:ring-[#6965db]/20"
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
              className="w-full h-11 px-3.5 rounded-xl border border-gray-300 text-sm outline-none transition focus:border-[#6965db] focus:ring-2 focus:ring-[#6965db]/20"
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
            className="w-full h-11 rounded-xl bg-[#6965db] text-white text-sm font-semibold hover:bg-[#5a56c7] disabled:opacity-50 flex items-center justify-center gap-2 transition"
          >
            {busy && <Loader2 size={16} className="animate-spin" />}
            Sign in
          </button>
          <button
            type="submit"
            value="register"
            disabled={busy}
            className="w-full h-10 rounded-xl border border-gray-300 text-sm font-medium text-[#1b1b1f] hover:bg-[#f7f7fa] transition"
          >
            Create an account
          </button>
        </form>

        <div className="mt-6 flex items-center gap-2 text-[11px] text-gray-400">
          <span className="h-px flex-1 bg-gray-200" />
          <span>Your diagrams, your account</span>
          <span className="h-px flex-1 bg-gray-200" />
        </div>
      </div>
    </div>
  )
}
