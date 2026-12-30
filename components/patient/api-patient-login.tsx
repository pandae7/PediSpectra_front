'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowLeft, Heart, Mail } from 'lucide-react'
import { ApiError, errorMessage } from '@/lib/api/client'
import { requestOtp } from '@/lib/api/doctor-api'
import { getParentMe, verifyParentOtp } from '@/lib/api/parent-api'

const inputCls =
  'h-11 w-full rounded-lg border border-border bg-background px-3 text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20'

/** Only same-site paths are followed after login. */
function safeNext(): string {
  try {
    const next = new URLSearchParams(window.location.search).get('next')
    if (next && next.startsWith('/') && !next.startsWith('//')) return next
  } catch {}
  return '/patient/home'
}

/** Parent sign-in with an email code. New emails go on to sign-up (invite-only for now). */
export function ApiPatientLogin() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [next, setNext] = useState('/patient/home')
  useEffect(() => setNext(safeNext()), [])

  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())

  const send = async () => {
    setBusy(true)
    setError('')
    try {
      await requestOtp(email.trim())
      setSent(true)
      setCode('')
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  const verify = async () => {
    setBusy(true)
    setError('')
    try {
      const { user } = await verifyParentOtp(email.trim(), code)
      if (user.role !== 'parent') {
        setError('This email is registered for a doctor or admin account. Use a different email for a parent account.')
        return
      }
      try {
        await getParentMe()
        router.push(next)
      } catch (e) {
        if (e instanceof ApiError && e.code === 'parent_profile_missing') router.push('/patient/signup')
        else throw e
      }
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="w-full max-w-md">
        <button onClick={() => router.push('/')} className="mb-6 flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> Back to home
        </button>
        <div className="rounded-2xl border border-border bg-card p-8">
          <div className="mb-6 flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/15 text-primary">
              <Heart className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-foreground">Parent sign in</h1>
              <p className="text-sm text-muted-foreground">We will email you a 6-digit code.</p>
            </div>
          </div>
          <label className="mb-1.5 block text-sm font-medium text-foreground">Email</label>
          <input
            className={inputCls}
            type="email"
            autoComplete="email"
            value={email}
            disabled={sent}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
          />
          {!sent ? (
            <button
              onClick={send}
              disabled={busy || !emailOk}
              className="mt-5 flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-primary font-medium text-primary-foreground disabled:opacity-50"
            >
              <Mail className="h-4 w-4" /> {busy ? 'Sending...' : 'Email me a code'}
            </button>
          ) : (
            <div className="mt-5 space-y-3">
              <p className="text-sm text-muted-foreground">Enter the code we sent to {email.trim()}. It is valid for 5 minutes.</p>
              <input
                className={`${inputCls} tracking-widest`}
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                placeholder="123456"
              />
              <button onClick={verify} disabled={busy || code.length !== 6} className="h-11 w-full rounded-lg bg-primary font-medium text-primary-foreground disabled:opacity-50">
                {busy ? 'Checking...' : 'Continue'}
              </button>
              <button onClick={() => setSent(false)} className="w-full text-center text-xs text-muted-foreground hover:text-foreground">
                Use a different email or send a new code
              </button>
            </div>
          )}
          {error && <p className="mt-4 text-sm text-destructive">{error}</p>}
        </div>
      </div>
    </div>
  )
}
