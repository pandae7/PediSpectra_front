'use client'
import { useEffect, useState, type ReactNode } from 'react'
import { getDoctorPreconsult, type ApiPreconsult } from '@/lib/api/parent-api'
import Link from 'next/link'
import {
  AlertTriangle,
  Bell,
  Calendar,
  CheckCircle2,
  Clock,
  History,
  ShieldCheck,
  UserRound,
  Users,
  Video,
  Wallet,
} from 'lucide-react'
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
import {
  ageLabel,
  fmtDay,
  fmtTime,
  getMyAppointments,
  getMyAvailability,
  todayIST,
  type ApiAppointment,
  type ApiDoctorAppointments,
} from '@/lib/api/schedule-api'

const WEEKDAY_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

function namesFrom(ref: ApiReference | null): Record<string, string> {
  if (!ref) return {}
  return Object.fromEntries([
    ...ref.subspecialities.map((s) => [s.slug, s.name]),
    ...ref.councils.map((c) => [c.code, c.name]),
  ])
}

/** "Mon–Sat", "Mon, Wed, Fri" or "Not set" from the weekdays that have hours. */
function daysSummary(weekdays: number[]): string {
  const days = [...new Set(weekdays)].sort((a, b) => a - b)
  if (days.length === 0) return 'Not set'
  const consecutive = days.every((d, i) => i === 0 || d === days[i - 1] + 1)
  if (consecutive && days.length > 2) return `${WEEKDAY_SHORT[days[0] - 1]}–${WEEKDAY_SHORT[days[days.length - 1] - 1]}`
  return days.map((d) => WEEKDAY_SHORT[d - 1]).join(', ')
}

function Stat({ icon, value, label, href }: { icon: ReactNode; value: number; label: string; href?: string }) {
  const cls = `flex items-center gap-4 rounded-2xl border border-border bg-card p-5 ${href ? 'hover:border-primary/50' : ''}`
  const body = (
    <>
      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-muted text-primary">{icon}</div>
      <div>
        <p className="text-2xl font-bold text-foreground">{value}</p>
        <p className="text-sm text-muted-foreground">{label}</p>
      </div>
    </>
  )
  return href ? (
    <Link href={href} className={cls}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  )
}

function Action({ href, icon, label, badge }: { href?: string; icon: ReactNode; label: string; badge?: ReactNode }) {
  const body = (
    <>
      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-muted text-primary">{icon}</div>
      <span className="flex-1 font-semibold text-foreground">{label}</span>
      {badge}
    </>
  )
  const cls = 'flex items-center gap-3 rounded-2xl border border-border bg-card p-4'
  return href ? (
    <Link href={href} className={`${cls} hover:border-primary/50`}>
      {body}
    </Link>
  ) : (
    <div className={`${cls} opacity-80`}>{body}</div>
  )
}

const pill = (text: string, tone: 'teal' | 'grey' | 'amber') => (
  <span
    className={`rounded-full px-2.5 py-0.5 text-xs ${
      tone === 'teal' ? 'bg-primary/15 text-primary' : tone === 'amber' ? 'bg-amber-500/15 text-amber-600' : 'bg-muted text-muted-foreground'
    }`}
  >
    {text}
  </span>
)

const ANSWER_LABELS: Record<string, string> = {
  duration: 'Since',
  current_medicines: 'Medicines given',
  allergies: 'Allergies',
  vaccination_status: 'Vaccinations',
  other_notes: 'Other notes',
  weight_kg: 'Weight (kg)',
  height_cm: 'Height (cm)',
}

export function PreconsultPanel({ id }: { id: string }) {
  const [data, setData] = useState<ApiPreconsult | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    getDoctorPreconsult(id)
      .then(setData)
      .catch((e) => setError(e instanceof Error ? e.message : 'Could not load the form.'))
  }, [id])
  if (error) return <p className="px-5 pb-4 text-sm text-destructive">{error}</p>
  if (!data) return <p className="px-5 pb-4 text-sm text-muted-foreground">Loading...</p>
  return (
    <div className="space-y-2 px-5 pb-4 text-sm">
      {data.form ? (
        <>
          <p className="text-foreground">
            <span className="font-medium">Main concern: </span>
            {data.form.chief_complaint}
          </p>
          {Object.entries(data.form.answers).map(([k, v]) => (
            <p key={k} className="text-muted-foreground">
              <span className="text-foreground">{ANSWER_LABELS[k] ?? k}: </span>
              {String(v)}
            </p>
          ))}
        </>
      ) : (
        <p className="text-muted-foreground">The parent has not filled the form yet.</p>
      )}
      {data.documents.length > 0 && (
        <ul className="space-y-1 pt-1">
          {data.documents.map((d) => (
            <li key={d.id}>
              {d.view_url ? (
                <a href={d.view_url} target="_blank" rel="noreferrer" className="text-primary hover:underline">
                  {d.label}: {d.original_filename}
                </a>
              ) : (
                <span className="text-muted-foreground">
                  {d.label}: {d.original_filename}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function ConsultationRow({ a }: { a: ApiAppointment }) {
  const [open, setOpen] = useState(false)
  const isToday = new Date(a.starts_at).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }) === todayIST()
  const name = a.child.nickname ? `${a.child.full_name.split(' ')[0]} (${a.child.nickname})` : a.child.full_name
  return (
    <li>
    <div className="flex items-center justify-between gap-3 px-5 py-4">
      <div className="min-w-0">
        <p className="font-semibold text-foreground">
          {name}, {ageLabel(a.child.date_of_birth)}
        </p>
        <p className="truncate text-sm text-muted-foreground">
          Parent: {a.parent.name} · {a.subspeciality_name}
          {a.status === 'needs_reschedule' && <span className="ml-2 text-amber-600">· waiting for parent to reschedule</span>}
        </p>
        <button onClick={() => setOpen((o) => !o)} className="mt-1 text-xs text-primary hover:underline">
          {open ? 'Hide pre-consult form' : a.preconsult_submitted ? 'View pre-consult form' : 'Pre-consult form (not filled yet)'}
        </button>
        <Link href={`/doctor/post-consult/${a.id}`} className="ml-3 mt-1 text-xs text-primary hover:underline">
          {a.prescription_issued ? 'Prescription issued' : 'Write prescription'}
        </Link>
      </div>
      <div className="shrink-0 text-right">
        <p className="font-semibold text-foreground">{isToday ? 'Today' : fmtDay(a.starts_at)}</p>
        <p className="text-sm text-muted-foreground">
          {fmtTime(a.starts_at)} · {a.slot_minutes} min
        </p>
        {a.status === 'confirmed' && a.can_join && (
          <Link href={`/doctor/consult-room/${a.id}`} className="mt-1.5 inline-flex h-8 items-center gap-1.5 rounded-lg bg-primary px-3 text-sm font-medium text-primary-foreground">
            <Video className="h-4 w-4" /> Join call
          </Link>
        )}
        {a.status === 'confirmed' && a.demo_join && !a.can_join && (
          <Link href={`/doctor/consult-room/${a.id}`} className="mt-1.5 block text-xs text-primary underline">
            Join now (demo)
          </Link>
        )}
      </div>
    </div>
    {open && <PreconsultPanel id={a.id} />}
    </li>
  )
}

function Dashboard({ me }: { me: ApiDoctorMe }) {
  const [alerts, setAlerts] = useState<ApiNotification[]>([])
  const [ref, setRef] = useState<ApiReference | null>(null)
  const [appts, setAppts] = useState<ApiDoctorAppointments | null>(null)
  const [weekdays, setWeekdays] = useState<number[] | null>(null)

  const loadAlerts = () => getNotifications().then(setAlerts).catch(() => undefined)
  useEffect(() => {
    void loadAlerts()
    getReference().then(setRef).catch(() => undefined)
    getMyAppointments().then(setAppts).catch(() => undefined)
    getMyAvailability()
      .then((a) => setWeekdays(a.windows.map((w) => w.weekday)))
      .catch(() => setWeekdays([]))
  }, [])

  const extras = me.profile_extras ?? {}
  const profileLeft = [
    !!me.photo_url,
    !!me.bio?.trim(),
    typeof extras.tagline === 'string' && !!extras.tagline,
    typeof extras.plain_language_description === 'string' && !!extras.plain_language_description,
  ].filter((done) => !done).length
  const pending = me.pending_change_request
  const primary = me.subspecialities.find((s) => s.is_primary) ?? me.subspecialities[0]
  const unread = alerts.filter((a) => !a.read_at).length
  const now = Date.now()
  const next = (appts?.items ?? [])
    .filter((a) => (a.status === 'confirmed' || a.status === 'needs_reschedule') && new Date(a.ends_at).getTime() >= now)
    .slice(0, 5)

  return (
    <>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex items-center gap-4">
          {me.photo_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={me.photo_url} alt={me.full_name} className="h-16 w-16 rounded-full object-cover" />
          ) : (
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-muted">
              <UserRound className="h-8 w-8 text-muted-foreground" />
            </div>
          )}
          <div>
            <h1 className="text-2xl font-bold text-foreground sm:text-3xl">Hello, {me.full_name}</h1>
            <p className="text-sm text-muted-foreground">{[primary?.name, me.working_hospital, me.city].filter(Boolean).join(' · ')}</p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 self-start rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary sm:self-auto">
          <ShieldCheck className="h-3.5 w-3.5" /> Verified · visible to parents
        </span>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Stat icon={<Calendar className="h-5 w-5" />} value={appts?.upcoming ?? 0} label="Upcoming" />
        <Stat icon={<Users className="h-5 w-5" />} value={appts?.total ?? 0} label="Total consultations" href="/doctor/history" />
        <Stat icon={<Video className="h-5 w-5" />} value={appts?.completed ?? 0} label="Completed" href="/doctor/history" />
      </div>

      {(appts?.needs_reschedule ?? 0) > 0 && (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4">
          <div>
            <p className="flex items-center gap-2 font-semibold text-foreground">
              <AlertTriangle className="h-4 w-4 text-amber-500" />
              {appts?.needs_reschedule === 1 ? '1 booking needs' : `${appts?.needs_reschedule} bookings need`} rescheduling
            </p>
            <p className="text-sm text-muted-foreground">They fall on a day off or a public holiday. The parents have been asked to pick a new time.</p>
          </div>
        </div>
      )}

      {weekdays !== null && weekdays.length === 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-primary/40 bg-primary/10 p-4">
          <p className="text-sm text-foreground">Set your weekly hours so parents can book you.</p>
          <Link href="/doctor/availability" className="h-9 rounded-lg bg-primary px-4 text-sm font-medium leading-9 text-primary-foreground">
            Set availability
          </Link>
        </div>
      )}

      <section>
        <h2 className="mb-3 text-lg font-semibold text-foreground">Quick actions</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Action href="#next" icon={<Calendar className="h-5 w-5" />} label="Upcoming" badge={pill(String(appts?.upcoming ?? 0), 'teal')} />
          <Action href="/doctor/availability" icon={<Clock className="h-5 w-5" />} label="Availability" badge={pill(daysSummary(weekdays ?? []), 'grey')} />
          <Action href="/doctor/history" icon={<History className="h-5 w-5" />} label="Patient history" badge={pill(String(appts?.completed ?? 0), 'teal')} />
          <Action icon={<Wallet className="h-5 w-5" />} label="Earnings" badge={pill('Coming soon', 'grey')} />
          <Action
            href="/doctor/profile"
            icon={<UserRound className="h-5 w-5" />}
            label="My profile"
            badge={profileLeft > 0 ? pill(`${profileLeft} to finish`, 'amber') : pill('Complete', 'teal')}
          />
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-5">
        <section id="next" className="lg:col-span-3">
          <h2 className="mb-3 text-lg font-semibold text-foreground">Next consultations</h2>
          <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
            {next.map((a) => (
              <ConsultationRow key={a.id} a={a} />
            ))}
            {appts && next.length === 0 && <li className="px-5 py-4 text-sm text-muted-foreground">No upcoming consultations yet.</li>}
            {!appts && <li className="px-5 py-4 text-sm text-muted-foreground">Loading...</li>}
          </ul>
        </section>

        <section className="lg:col-span-2">
          <h2 className="mb-3 flex items-center gap-2 text-lg font-semibold text-foreground">
            <Bell className="h-5 w-5 text-primary" /> Alerts
            {unread > 0 && <span className="rounded-full bg-primary px-2 py-0.5 text-xs text-primary-foreground">{unread}</span>}
          </h2>
          <div className="rounded-2xl border border-border bg-card p-4">
            {pending && (
              <div className="mb-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3">
                <p className="flex items-center gap-2 text-sm font-semibold text-foreground">
                  <Clock className="h-4 w-4 text-amber-500" /> Profile change waiting for review
                </p>
                <ul className="mt-1 text-xs text-muted-foreground">
                  {changeLines(pending.requested_changes, pending.previous_values, namesFrom(ref)).map((l) => (
                    <li key={l.field}>
                      {l.label}: {l.to}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <ul className="max-h-96 space-y-3 overflow-y-auto">
              {alerts.map((a) => (
                <li
                  key={a.id}
                  onClick={() => {
                    if (!a.read_at) void markNotificationRead(a.id).then(loadAlerts)
                  }}
                  className="cursor-pointer"
                >
                  <p className="flex items-center gap-2 text-sm font-semibold text-foreground">
                    {a.severity === 'success' && <CheckCircle2 className="h-4 w-4 text-primary" />}
                    {a.title}
                    {!a.read_at && <span className="inline-block h-2 w-2 rounded-full bg-primary" />}
                  </p>
                  <p className="text-xs text-muted-foreground">{a.body}</p>
                  <p className="text-[11px] text-muted-foreground">{new Date(a.created_at).toLocaleString('en-IN')}</p>
                </li>
              ))}
              {alerts.length === 0 && <li className="text-sm text-muted-foreground">No alerts yet.</li>}
            </ul>
          </div>
        </section>
      </div>
    </>
  )
}

export function ApiDoctorDashboard() {
  return <ApiDoctorShell>{({ me }) => <Dashboard me={me} />}</ApiDoctorShell>
}
