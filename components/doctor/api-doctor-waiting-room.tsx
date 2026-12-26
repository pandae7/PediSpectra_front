'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { AlertCircle, Bell, CheckCircle2, Clock, LogOut, ShieldCheck, Stethoscope, XCircle } from 'lucide-react'
import { ApiError, errorMessage } from '@/lib/api/client'
import {
  getDoctorMe,
  getNotifications,
  getReference,
  logout,
  markNotificationRead,
  type ApiDoctorMe,
  type ApiNotification,
  type ApiReference,
} from '@/lib/api/doctor-api'

const STATUS: Record<string, { label: string; icon: typeof Clock; cls: string }> = {
  unverified: { label: 'Upload your documents', icon: AlertCircle, cls: 'text-amber-500' },
  pending_review: { label: 'Under review', icon: Clock, cls: 'text-primary' },
  changes_requested: { label: 'Changes requested', icon: AlertCircle, cls: 'text-amber-500' },
  approved: { label: 'Approved', icon: ShieldCheck, cls: 'text-primary' },
  rejected: { label: 'Not approved', icon: XCircle, cls: 'text-destructive' },
  suspended: { label: 'Paused', icon: XCircle, cls: 'text-destructive' },
}

const EDITABLE = ['unverified', 'changes_requested', 'rejected']
const REFRESH_MS = 60_000

/** Wait room against the backend: status, submitted documents and alerts. Uploads live on /doctor/onboarding/documents. */
export function ApiDoctorWaitingRoom() {
  const router = useRouter()
  const [me, setMe] = useState<ApiDoctorMe | null>(null)
  const [ref, setRef] = useState<ApiReference | null>(null)
  const [alerts, setAlerts] = useState<ApiNotification[]>([])
  const [error, setError] = useState('')
  const refLoaded = useRef(false)

  const load = useCallback(async () => {
    try {
      const [d, n] = await Promise.all([getDoctorMe(), getNotifications()])
      if (d.verification_status === 'unverified') {
        router.replace('/doctor/onboarding/documents') // not submitted yet
        return
      }
      setMe(d)
      setAlerts(n)
      setError('')
      if (!refLoaded.current) {
        setRef(await getReference())
        refLoaded.current = true
      }
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) {
        router.replace('/login/doctor')
        return
      }
      if (e instanceof ApiError && e.code === 'doctor_profile_missing') {
        router.replace('/doctor/onboarding')
        return
      }
      setError(errorMessage(e))
    }
  }, [router])

  // Check again every minute and whenever the doctor comes back to the tab, so an approval shows up
  // without a manual reload.
  useEffect(() => {
    void load()
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void load()
    }, REFRESH_MS)
    const onVisible = () => {
      if (document.visibilityState === 'visible') void load()
    }
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('focus', onVisible)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('focus', onVisible)
    }
  }, [load])

  const signOut = async () => {
    await logout().catch(() => undefined)
    router.push('/')
  }

  if (!me || !ref) {
    return (
      <div className="flex min-h-screen items-center justify-center px-4">
        {error ? <p className="text-destructive">{error}</p> : (
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        )}
      </div>
    )
  }

  const s = STATUS[me.verification_status] ?? STATUS.unverified
  const Icon = s.icon
  const editable = EDITABLE.includes(me.verification_status)
  const unread = alerts.filter((a) => !a.read_at).length

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary">
              <Stethoscope className="h-5 w-5 text-primary-foreground" />
            </div>
            <span className="text-lg font-bold text-foreground">
              One Roof <span className="text-primary">Pediatrics</span>
            </span>
          </div>
          <button onClick={signOut} className="flex h-9 items-center gap-2 rounded-lg border border-border px-3 text-sm text-muted-foreground hover:text-foreground">
            <LogOut className="h-4 w-4" /> <span className="hidden sm:inline">Logout</span>
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Welcome, {me.full_name}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{me.email}</p>
        </div>

        <div className="grid gap-6 lg:grid-cols-5">
          <section className="space-y-4 rounded-2xl border border-border bg-card p-6 lg:col-span-3">
            <h2 className={`flex items-center gap-2 font-semibold ${s.cls}`}>
              <Icon className="h-5 w-5" /> {s.label}
            </h2>
            {me.verification_status === 'pending_review' && (
              <p className="text-sm text-muted-foreground">Reviews usually take 1 to 2 working days. We will alert you here.</p>
            )}
            {me.verification_status === 'approved' && (
              <>
                <p className="text-sm text-muted-foreground">Your profile is live and parents can find you in search.</p>
                <button
                  onClick={() => router.push('/doctor/dashboard')}
                  className="h-11 w-full rounded-lg bg-primary font-medium text-primary-foreground hover:opacity-90"
                >
                  Go to dashboard
                </button>
              </>
            )}

            {editable && (
              /* changes_requested / rejected: the note is in the alerts; uploads happen on the documents page */
              <button
                onClick={() => router.push('/doctor/onboarding/documents')}
                className="h-11 w-full rounded-lg bg-primary font-medium text-primary-foreground hover:opacity-90"
              >
                Update documents
              </button>
            )}

            {/* Read-only summary of what was sent */}
            <div className="border-t border-border pt-4">
                <p className="mb-2 text-sm font-medium text-foreground">Documents you submitted</p>
                <ul className="space-y-1.5">
                  {me.documents.map((d) => (
                    <li key={d.id} className="flex items-center gap-2 text-sm">
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-primary" />
                      <span className="text-foreground">
                        {ref.doctor_document_types.find((t) => t.code === d.document_type)?.label ?? d.document_type}
                      </span>
                      <span className="truncate text-muted-foreground">({d.original_filename})</span>
                    </li>
                  ))}
                </ul>
              </div>
            {error && <p className="text-sm text-destructive">{error}</p>}
          </section>

          <section className="rounded-2xl border border-border bg-card p-6 lg:col-span-2">
            <h2 className="mb-4 flex items-center gap-2 font-semibold text-foreground">
              <Bell className="h-5 w-5 text-primary" /> Alerts
              {unread > 0 && <span className="rounded-full bg-primary px-2 py-0.5 text-xs text-primary-foreground">{unread}</span>}
            </h2>
            <ul className="space-y-3">
              {alerts.map((a) => (
                <li
                  key={a.id}
                  onClick={() => {
                    if (!a.read_at) void markNotificationRead(a.id).then(load)
                  }}
                  className="cursor-pointer rounded-xl border border-border p-4"
                >
                  <div className="flex items-start gap-2">
                    {a.severity === 'success' ? <CheckCircle2 className="mt-0.5 h-4 w-4 text-primary" /> : <Bell className="mt-0.5 h-4 w-4 text-muted-foreground" />}
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-foreground">
                        {a.title}
                        {!a.read_at && <span className="ml-2 inline-block h-2 w-2 rounded-full bg-primary align-middle" />}
                      </p>
                      <p className="mt-1 text-sm text-muted-foreground">{a.body}</p>
                      <p className="mt-1 text-[11px] text-muted-foreground">{new Date(a.created_at).toLocaleString('en-IN')}</p>
                    </div>
                  </div>
                </li>
              ))}
              {alerts.length === 0 && <li className="text-sm text-muted-foreground">No alerts yet.</li>}
            </ul>
          </section>
        </div>
      </main>
    </div>
  )
}
