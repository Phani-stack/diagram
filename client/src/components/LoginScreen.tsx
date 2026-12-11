import { useState } from 'react'
import { ArrowLeft, KeyRound, Loader2, Mail, Sparkles } from 'lucide-react'
import { useAuthStore } from '../store/useAuthStore'
import { api } from '../lib/api'

type Mode = 'otp' | 'password'

export default function LoginScreen() {
  const login = useAuthStore((s) => s.login)
  const loginWithOtp = useAuthStore((s) => s.loginWithOtp)

  const [mode, setMode] = useState<Mode>('otp')
  const [otpStep, setOtpStep] = useState<'email' | 'code'>('email')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [devCode, setDevCode] = useState<string | null>(null)
  const [registering, setRegistering] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const resetError = () => setError(null)

  const sendCode = async (e: React.FormEvent) => {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    resetError()
    try {
      const res = await api.requestOtp(email.trim())
      setDevCode(res.dev_code ?? null)
      setOtpStep('code')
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
    resetError()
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
      setError('Please enter a valid email address.')
      return
    }
    if (isRegister && password.length < 6) {
      setError('Password must be at least 6 characters.')
      return
    }
    setBusy(true)
    resetError()
    try {
      if (isRegister) {
        // Registration requires email verification: send a code, then verify.
        const res = await api.requestOtp(em)
        setDevCode(res.dev_code ?? null)
        setRegistering(true)
        setMode('otp')
        setOtpStep('code')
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
        <div className="absolute top-1/3 right-1/4 w-40 h-40 rounded-full bg-[#ffec99]/40 blur-2xl" />
        <svg className="absolute inset-0 w-full h-full" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <pattern id="grid" width="32" height="32" patternUnits="userSpaceOnUse">
              <path d="M 32 0 L 0 0 0 32" fill="none" stroke="#6965db" strokeOpacity="0.06" strokeWidth="1" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#grid)" />
        </svg>
      </div>

      <div className="relative w-[400px] max-w-[92vw] p-7 bg-white/90 backdrop-blur rounded-2xl shadow-[0_0_0_1px_rgba(0,0,0,0.04),0_20px_60px_rgba(60,50,150,0.18)]">
        <div className="flex items-center gap-2.5 mb-1">
          <div className="w-9 h-9 rounded-xl bg-[#6965db] text-white flex items-center justify-center">
            <Sparkles size={18} />
          </div>
          <h1 className="text-xl font-semibold text-[#1b1b1f] tracking-tight">Diagram</h1>
        </div>
        <p className="text-sm text-gray-500 mb-5">
          {mode === 'otp'
            ? otpStep === 'email'
              ? 'Sign in with a one-time email code.'
              : `Enter the 6-digit code sent to ${email}.`
            : 'Sign in with your password.'}
        </p>

        {/* Mode tabs */}
        <div className="flex p-1 mb-5 bg-[#f2f2f5] rounded-xl">
          <button
            onClick={() => {
              setMode('otp')
              setOtpStep('email')
              setRegistering(false)
              resetError()
            }}
            className={`flex-1 h-8 rounded-lg text-sm font-medium transition ${
              mode === 'otp' ? 'bg-white text-[#1b1b1f] shadow-sm' : 'text-gray-500'
            }`}
          >
            Email code
          </button>
          <button
            onClick={() => {
              setMode('password')
              setRegistering(false)
              resetError()
            }}
            className={`flex-1 h-8 rounded-lg text-sm font-medium transition ${
              mode === 'password' ? 'bg-white text-[#1b1b1f] shadow-sm' : 'text-gray-500'
            }`}
          >
            Password
          </button>
        </div>

        {mode === 'otp' && otpStep === 'email' && (
          <form onSubmit={sendCode} className="space-y-3.5">
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1.5">Email</label>
              <div className="flex items-center gap-2 h-11 px-3.5 rounded-xl border border-gray-200 bg-white focus-within:border-[#6965db] focus-within:ring-2 focus-within:ring-[#6965db]/15">
                <Mail size={16} className="text-gray-400 shrink-0" />
                <input
                  type="email"
                  required
                  autoFocus
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="flex-1 min-w-0 bg-transparent text-sm outline-none"
                />
              </div>
            </div>
            {error && <ErrorBox message={error} />}
            <button
              type="submit"
              disabled={busy}
              className="w-full h-11 rounded-xl bg-[#6965db] text-white text-sm font-medium hover:bg-[#5a56c7] disabled:opacity-50 flex items-center justify-center gap-2 transition"
            >
              {busy && <Loader2 size={16} className="animate-spin" />}
              Send code
            </button>
          </form>
        )}

        {mode === 'otp' && otpStep === 'code' && (
          <form onSubmit={verifyCode} className="space-y-3.5">
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1.5">Code</label>
              <div className="flex items-center gap-2 h-11 px-3.5 rounded-xl border border-gray-200 bg-white focus-within:border-[#6965db] focus-within:ring-2 focus-within:ring-[#6965db]/15">
                <KeyRound size={16} className="text-gray-400 shrink-0" />
                <input
                  inputMode="numeric"
                  autoFocus
                  maxLength={6}
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                  placeholder="123456"
                  className="flex-1 min-w-0 bg-transparent text-lg tracking-[0.4em] outline-none"
                />
              </div>
            </div>
            {devCode && (
              <div className="text-xs text-[#4a47b1] bg-[#f1f0ff] border border-[#e0dfff] rounded-xl px-3.5 py-2.5">
                Dev code: <span className="font-semibold tracking-widest">{devCode}</span>
              </div>
            )}
            {error && <ErrorBox message={error} />}
            <button
              type="submit"
              disabled={busy || code.length < 6}
              className="w-full h-11 rounded-xl bg-[#6965db] text-white text-sm font-medium hover:bg-[#5a56c7] disabled:opacity-50 flex items-center justify-center gap-2 transition"
            >
              {busy && <Loader2 size={16} className="animate-spin" />}
              Verify & sign in
            </button>
            <button
              type="button"
              onClick={() => {
                setOtpStep('email')
                setCode('')
                setDevCode(null)
                setRegistering(false)
                resetError()
              }}
              className="w-full h-9 rounded-xl text-sm text-gray-500 hover:bg-[#f2f2f5] flex items-center justify-center gap-1.5"
            >
              <ArrowLeft size={14} /> Use a different email
            </button>
          </form>
        )}

        {mode === 'password' && (
          <form onSubmit={passwordSubmit} className="space-y-3.5">
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1.5">Email</label>
              <input
                type="email"
                required
                autoFocus
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full h-11 px-3.5 rounded-xl border border-gray-200 bg-white text-sm outline-none transition focus:border-[#6965db] focus:ring-2 focus:ring-[#6965db]/15"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1.5">Password</label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
                className="w-full h-11 px-3.5 rounded-xl border border-gray-200 bg-white text-sm outline-none transition focus:border-[#6965db] focus:ring-2 focus:ring-[#6965db]/15"
              />
            </div>
            {error && <ErrorBox message={error} />}
            <button
              type="submit"
              value="login"
              disabled={busy}
              className="w-full h-11 rounded-xl bg-[#6965db] text-white text-sm font-medium hover:bg-[#5a56c7] disabled:opacity-50 flex items-center justify-center gap-2 transition"
            >
              {busy && <Loader2 size={16} className="animate-spin" />}
              Sign in
            </button>
            <button
              type="submit"
              value="register"
              disabled={busy}
              className="w-full h-9 rounded-xl text-sm text-[#4a47b1] font-medium hover:bg-[#f1f0ff]"
            >
              Create an account
            </button>
          </form>
        )}
      </div>
    </div>
  )
}

function ErrorBox({ message }: { message: string }) {
  return (
    <div className="text-xs text-red-600 bg-red-50 border border-red-100 rounded-xl px-3.5 py-2.5">
      {message}
    </div>
  )
}
