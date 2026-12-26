'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowLeft, Mail, Stethoscope } from 'lucide-react'
import { errorMessage } from '@/lib/api/client'
import { requestOtp, verifyOtp } from '@/lib/api/doctor-api'

const inputCls =
  'h-11 w-full rounded-lg border border-border bg-background px-3 text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20'

/** Doctor sign-in with a real email code (backend mode). New emails become doctor accounts. */
export function ApiDoctorLogin() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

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
      const { user } = await verifyOtp(email.trim(), code)
      if (user.role !== 'doctor') {
        setError('This email is not a doctor account.')
        return
      }
      if (!user.has_doctor_profile) router.push('/doctor/onboarding')
      else if (user.verification_status === 'unverified') router.push('/doctor/onboarding/documents')
      else if (user.verification_status === 'approved') router.push('/doctor/dashboard')
      else router.push('/doctor/waiting-room')
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="w-full max-w-md">
        <button
          onClick={() => router.push('/')}
          className="mb-6 flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to home
        </button>
        <div className="rounded-2xl border border-border bg-card p-8">
          <div className="mb-6 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary">
              <Stethoscope className="h-5 w-5 text-primary-foreground" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-foreground">Doctor sign in</h1>
              <p className="text-sm text-muted-foreground">New doctors can register with the same email code</p>
            </div>
          </div>

          <label className="mb-1.5 block text-sm font-medium text-foreground">Email address</label>
          <input
            type="email"
            value={email}
            disabled={sent}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="priya@hospital.com"
            className={inputCls}
          />

          {!sent ? (
            <button
              onClick={send}
              disabled={!emailOk || busy}
              className="mt-5 flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-primary font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              <Mail className="h-4 w-4" />
              {busy ? 'Sending...' : 'Email me a code'}
            </button>
          ) : (
            <div className="mt-5 space-y-3">
              <p className="text-sm text-foreground">Enter the 6-digit code we emailed you. It expires in 5 minutes.</p>
              <input
                inputMode="numeric"
                maxLength={6}
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                placeholder="123456"
                className={inputCls + ' tracking-widest'}
              />
              <button
                onClick={verify}
                disabled={code.length !== 6 || busy}
                className="h-11 w-full rounded-lg bg-primary font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-50"
              >
                {busy ? 'Checking...' : 'Continue'}
              </button>
              <button
                onClick={() => {
                  setSent(false)
                  setError('')
                }}
                className="w-full text-center text-xs text-muted-foreground hover:text-foreground"
              >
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
