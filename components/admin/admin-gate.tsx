'use client'
import { useEffect, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { LogOut, Mail, ShieldCheck } from 'lucide-react'
import { errorMessage, isApiMode } from '@/lib/api/client'
import { getMe, logout, requestOtp, type ApiMe } from '@/lib/api/doctor-api'
import { verifyAdminOtp } from '@/lib/api/admin-api'

const inputCls =
  'h-11 w-full rounded-lg border border-border bg-background px-3 text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20'

/** Shows the admin pages only to a signed-in admin; otherwise an admin email-code sign-in. */
export function AdminGate({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<ApiMe | null | undefined>(undefined)
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!isApiMode()) return
    getMe()
      .then(setMe)
      .catch(() => setMe(null)) // not signed in (or session ended): show the sign-in form
  }, [])

  if (!isApiMode()) {
    return (
      <div className="flex min-h-screen items-center justify-center px-4 text-center text-muted-foreground">
        The admin review pages need the backend. Set NEXT_PUBLIC_DATA_SOURCE=api.
      </div>
    )
  }
  if (me === undefined) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    )
  }

  const signOut = async () => {
    await logout().catch(() => undefined)
    setMe(null)
    setSent(false)
    setCode('')
  }

  if (me && me.role === 'admin') {
    return (
      <div className="min-h-screen bg-background">
        <header className="border-b border-border">
          <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
            <Link href="/admin/doctors" className="flex items-center gap-2 font-bold text-foreground">
              <ShieldCheck className="h-5 w-5 text-primary" /> One Roof Pediatrics · Reviewer
            </Link>
            <div className="flex items-center gap-3 text-sm text-muted-foreground">
              <nav className="flex items-center gap-1">
                <Link href="/admin/doctors" className="rounded-lg px-3 py-2 hover:text-foreground">
                  Applications
                </Link>
                <Link href="/admin/change-requests" className="rounded-lg px-3 py-2 hover:text-foreground">
                  Change requests
                </Link>
                <Link href="/admin/holidays" className="rounded-lg px-3 py-2 hover:text-foreground">
                  Holidays
                </Link>
              </nav>
              <span className="hidden lg:inline">{me.email}</span>
              <button onClick={signOut} className="flex h-9 items-center gap-2 rounded-lg border border-border px-3 hover:text-foreground">
                <LogOut className="h-4 w-4" /> Sign out
              </button>
            </div>
          </div>
        </header>
        <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">{children}</main>
      </div>
    )
  }

  const send = async () => {
    setBusy(true)
    setError('')
    try {
      await requestOtp(email.trim())
      setSent(true)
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
      const { user } = await verifyAdminOtp(email.trim(), code)
      setMe(user)
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="w-full max-w-md rounded-2xl border border-border bg-card p-8">
        <h1 className="flex items-center gap-2 text-xl font-bold text-foreground">
          <ShieldCheck className="h-5 w-5 text-primary" /> Reviewer sign in
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">For the One Roof Pediatrics verification team.</p>
        {me && me.role !== 'admin' && (
          <p className="mt-4 rounded-lg bg-muted/40 p-3 text-sm text-foreground">
            You are signed in as a {me.role} account ({me.email}). Signing in here replaces that session in this browser.
          </p>
        )}
        <label className="mb-1.5 mt-5 block text-sm font-medium text-foreground">Admin email</label>
        <input className={inputCls} type="email" value={email} disabled={sent} onChange={(e) => setEmail(e.target.value)} placeholder="admin@oneroofpediatrics.com" />
        {!sent ? (
          <button
            onClick={send}
            disabled={busy || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())}
            className="mt-5 flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-primary font-medium text-primary-foreground disabled:opacity-50"
          >
            <Mail className="h-4 w-4" /> {busy ? 'Sending...' : 'Email me a code'}
          </button>
        ) : (
          <div className="mt-5 space-y-3">
            <input className={inputCls + ' tracking-widest'} inputMode="numeric" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} placeholder="123456" />
            <button onClick={verify} disabled={busy || code.length !== 6} className="h-11 w-full rounded-lg bg-primary font-medium text-primary-foreground disabled:opacity-50">
              {busy ? 'Checking...' : 'Sign in'}
            </button>
            <button onClick={() => setSent(false)} className="w-full text-center text-xs text-muted-foreground hover:text-foreground">
              Use a different email or send a new code
            </button>
          </div>
        )}
        {error && <p className="mt-4 text-sm text-destructive">{error}</p>}
      </div>
    </div>
  )
}
