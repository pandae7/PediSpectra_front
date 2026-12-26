'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Bell, Calendar, CheckCircle2, Circle, Clock, ShieldCheck, UserRound, Wallet } from 'lucide-react'
import { ApiDoctorShell } from '@/components/doctor/api-doctor-shell'
import { changeLines } from '@/lib/api/change-request-format'
import {
  getNotifications,
  getReference,
  markNotificationRead,
  type ApiDoctorMe,
  type ApiNotification,
  type ApiReference,
} from '@/lib/api/doctor-api'

function namesFrom(ref: ApiReference | null): Record<string, string> {
  if (!ref) return {}
  return Object.fromEntries([
    ...ref.subspecialities.map((s) => [s.slug, s.name]),
    ...ref.councils.map((c) => [c.code, c.name]),
  ])
}

function Dashboard({ me }: { me: ApiDoctorMe }) {
  const [alerts, setAlerts] = useState<ApiNotification[]>([])
  const [ref, setRef] = useState<ApiReference | null>(null)

  const loadAlerts = () => getNotifications().then(setAlerts).catch(() => undefined)
  useEffect(() => {
    void loadAlerts()
    getReference().then(setRef).catch(() => undefined)
  }, [])

  const extras = me.profile_extras ?? {}
  const checklist = [
    { label: 'Profile photo', done: !!me.photo_url },
    { label: 'About you (bio)', done: !!me.bio?.trim() },
    { label: 'Tagline', done: typeof extras.tagline === 'string' && !!extras.tagline },
    {
      label: 'What you do, in plain words',
      done: typeof extras.plain_language_description === 'string' && !!extras.plain_language_description,
    },
  ]
  const remaining = checklist.filter((c) => !c.done).length
  const pending = me.pending_change_request
  const primary = me.subspecialities.find((s) => s.is_primary) ?? me.subspecialities[0]
  const unread = alerts.filter((a) => !a.read_at).length

  return (
    <>
      <section className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-6 sm:flex-row sm:items-center">
        {me.photo_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={me.photo_url} alt={me.full_name} className="h-20 w-20 rounded-full object-cover" />
        ) : (
          <div className="flex h-20 w-20 items-center justify-center rounded-full bg-muted">
            <UserRound className="h-9 w-9 text-muted-foreground" />
          </div>
        )}
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-bold text-foreground">{me.full_name}</h1>
          <p className="text-sm text-muted-foreground">
            {[primary?.name, me.working_hospital, me.city].filter(Boolean).join(' · ')}
          </p>
          <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary">
            <ShieldCheck className="h-3.5 w-3.5" /> Verified. Parents can find you in search.
          </p>
        </div>
        <Link
          href={`/doctors/${me.id}`}
          className="shrink-0 rounded-lg border border-border px-4 py-2 text-sm text-foreground hover:bg-muted/40"
        >
          See your public profile
        </Link>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="space-y-4 rounded-2xl border border-border bg-card p-6">
          <h2 className="font-semibold text-foreground">
            {remaining === 0 ? 'Your profile is complete' : 'Complete your profile'}
          </h2>
          <p className="text-sm text-muted-foreground">
            Parents choose a doctor from this profile. These parts go live as soon as you save them.
          </p>
          <ul className="space-y-2">
            {checklist.map((c) => (
              <li key={c.label} className="flex items-center gap-2 text-sm">
                {c.done ? (
                  <CheckCircle2 className="h-4 w-4 text-primary" />
                ) : (
                  <Circle className="h-4 w-4 text-muted-foreground/60" />
                )}
                <span className={c.done ? 'text-foreground' : 'text-muted-foreground'}>{c.label}</span>
              </li>
            ))}
          </ul>
          <Link
            href="/doctor/profile"
            className="inline-flex h-10 items-center rounded-lg bg-primary px-5 text-sm font-medium text-primary-foreground hover:opacity-90"
          >
            Edit my profile
          </Link>

          {pending && (
            <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4">
              <p className="flex items-center gap-2 text-sm font-semibold text-foreground">
                <Clock className="h-4 w-4 text-amber-500" /> Change waiting for review
              </p>
              <ul className="mt-2 space-y-1 text-sm text-muted-foreground">
                {changeLines(pending.requested_changes, pending.previous_values, namesFrom(ref)).map((l) => (
                  <li key={l.field}>
                    <span className="text-foreground">{l.label}:</span> {l.to}
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-xs text-muted-foreground">Your current details stay live until our team approves.</p>
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-border bg-card p-6">
          <h2 className="mb-4 flex items-center gap-2 font-semibold text-foreground">
            <Bell className="h-5 w-5 text-primary" /> Alerts
            {unread > 0 && (
              <span className="rounded-full bg-primary px-2 py-0.5 text-xs text-primary-foreground">{unread}</span>
            )}
          </h2>
          <ul className="max-h-96 space-y-3 overflow-y-auto">
            {alerts.map((a) => (
              <li
                key={a.id}
                onClick={() => {
                  if (!a.read_at) void markNotificationRead(a.id).then(loadAlerts)
                }}
                className="cursor-pointer rounded-xl border border-border p-4"
              >
                <p className="text-sm font-semibold text-foreground">
                  {a.title}
                  {!a.read_at && <span className="ml-2 inline-block h-2 w-2 rounded-full bg-primary align-middle" />}
                </p>
                <p className="mt-1 text-sm text-muted-foreground">{a.body}</p>
                <p className="mt-1 text-[11px] text-muted-foreground">{new Date(a.created_at).toLocaleString('en-IN')}</p>
              </li>
            ))}
            {alerts.length === 0 && <li className="text-sm text-muted-foreground">No alerts yet.</li>}
          </ul>
        </section>
      </div>

      <section className="rounded-2xl border border-dashed border-border p-6">
        <h2 className="font-semibold text-foreground">Coming soon</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Bookings are not open yet. These open here when they are.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {[
            { icon: Calendar, label: 'Consultations' },
            { icon: Clock, label: 'Availability' },
            { icon: Wallet, label: 'Earnings' },
          ].map(({ icon: Icon, label }) => (
            <div key={label} className="flex items-center gap-2 rounded-xl bg-muted/30 p-3 text-sm text-muted-foreground">
              <Icon className="h-4 w-4" /> {label}
            </div>
          ))}
        </div>
      </section>
    </>
  )
}

export function ApiDoctorDashboard() {
  return <ApiDoctorShell>{({ me }) => <Dashboard me={me} />}</ApiDoctorShell>
}
