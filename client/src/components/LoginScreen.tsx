import { useState } from 'react'
import { ArrowLeft, Loader2, Sparkles } from 'lucide-react'
import { useAuthStore } from '../store/useAuthStore'
import { api } from '../lib/api'

type Step = 'email' | 'code' | 'password'

export default function LoginScreen() {
  const login = useAuthStore((s) => s.login)
  const loginWithOtp = useAuthStore((s) => s.loginWithOtp)

  const [step, setStep] = useState<Step>('email')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [devCode, setDevCode] = useState<string | null>(null)
  const [registering, setRegistering] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const go = (s: Step) => {
    setStep(s)
    setError(null)
  }

  const sendCode = async (e: React.FormEvent) => {
    e.preventDefault()
    if (busy) return
    const em = email.trim()
    if (!em.includes('@')) {
      setError('Enter a valid email address.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      const res = await api.requestOtp(em)
      setDevCode(res.dev_code ?? null)
      setCode('')
      setRegistering(false)
      setStep('code')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send code')
    } finally {
      setBusy(false)
    }
  }

  const verifyCode = async (e: React.FormEvent) => {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    setError(null)
    try {
      await loginWithOtp(email.trim(), code.trim(), registering ? password : undefined)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid code')
    } finally {
      setBusy(false)
    }
  }

  const passwordSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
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
      if (isRegister) {
        const res = await api.requestOtp(em)
        setDevCode(res.dev_code ?? null)
        setCode('')
        setRegistering(true)
        setStep('code')
      } else {
        await login(em, password)
      }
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

        {/* STEP 1: email */}
        {step === 'email' && (
          <form onSubmit={sendCode} className="space-y-4">
            <div>
              <h2 className="text-lg font-semibold text-[#1b1b1f]">Sign in</h2>
              <p className="text-sm text-gray-500 mt-0.5">We'll email you a 6-digit code.</p>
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
            {error && <ErrorBox message={error} />}
            <button
              type="submit"
              disabled={busy}
              className="w-full h-11 rounded-xl bg-[#6965db] text-white text-sm font-semibold hover:bg-[#5a56c7] disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {busy && <Loader2 size={16} className="animate-spin" />}
              Continue
            </button>
            <button
              type="button"
              onClick={() => go('password')}
              className="w-full text-sm text-gray-500 hover:text-[#4a47b1]"
            >
              Use a password instead
            </button>
          </form>
        )}

        {/* STEP 2: code */}
        {step === 'code' && (
          <form onSubmit={verifyCode} className="space-y-4">
            <div>
              <h2 className="text-lg font-semibold text-[#1b1b1f]">
                {registering ? 'Verify your email' : 'Check your email'}
              </h2>
              <p className="text-sm text-gray-500 mt-0.5">
                Enter the code sent to <span className="font-medium text-[#1b1b1f]">{email}</span>
              </p>
            </div>

            {devCode && (
              <div className="rounded-xl bg-[#f1f0ff] border border-[#e0dfff] px-4 py-3 text-center">
                <div className="text-[11px] uppercase tracking-wide text-[#6b6b8f] mb-1">
                  Your code (dev)
                </div>
                <div className="text-2xl font-bold tracking-[0.35em] text-[#4a47b1]">{devCode}</div>
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">6-digit code</label>
              <input
                inputMode="numeric"
                autoFocus
                maxLength={6}
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                placeholder="000000"
                className="w-full h-12 px-3.5 rounded-xl border border-gray-300 text-center text-xl tracking-[0.4em] outline-none focus:border-[#6965db] focus:ring-2 focus:ring-[#6965db]/20"
              />
            </div>
            {error && <ErrorBox message={error} />}
            <button
              type="submit"
              disabled={busy || code.length < 6}
              className="w-full h-11 rounded-xl bg-[#6965db] text-white text-sm font-semibold hover:bg-[#5a56c7] disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {busy && <Loader2 size={16} className="animate-spin" />}
              {registering ? 'Verify & create account' : 'Verify & sign in'}
            </button>
            <button
              type="button"
              onClick={() => {
                setDevCode(null)
                setCode('')
                setRegistering(false)
                go('email')
              }}
              className="w-full text-sm text-gray-500 hover:text-[#4a47b1] flex items-center justify-center gap-1.5"
            >
              <ArrowLeft size={14} /> Back
            </button>
          </form>
        )}

        {/* PASSWORD */}
        {step === 'password' && (
          <form onSubmit={passwordSubmit} className="space-y-4">
            <div>
              <h2 className="text-lg font-semibold text-[#1b1b1f]">Sign in with password</h2>
              <p className="text-sm text-gray-500 mt-0.5">Enter your email and password.</p>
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
            {error && <ErrorBox message={error} />}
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
            <button
              type="button"
              onClick={() => go('email')}
              className="w-full text-sm text-gray-500 hover:text-[#4a47b1]"
            >
              Use an email code instead
            </button>
          </form>
        )}
      </div>
    </div>
  )
}

function ErrorBox({ message }: { message: string }) {
  return (
    <div className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-xl px-3.5 py-2.5">
      {message}
    </div>
  )
}
