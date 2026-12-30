'use client'
import { useEffect, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { AlertTriangle, Calendar, ClipboardList, FileText, LineChart, MessageCircle, Pencil, Plus, Stethoscope, Video } from 'lucide-react'
import { errorMessage } from '@/lib/api/client'
import { addChild, archiveChild, childLabel, listMyAppointments, updateChild, type ApiChild } from '@/lib/api/parent-api'
import { ageLabel, fmtDay, fmtTime, type ApiAppointment } from '@/lib/api/schedule-api'
import { ApiPatientShell, ChildAvatar } from '@/components/patient/api-patient-shell'
import { ChildFields, childBody, draftFromChild, EMPTY_CHILD, type ChildDraft } from '@/components/patient/api-child-fields'

const STATUS_LABEL: Record<string, { text: string; cls: string }> = {
  confirmed: { text: 'Booked', cls: 'bg-primary/15 text-primary' },
  needs_reschedule: { text: 'Please reschedule', cls: 'bg-amber-500/15 text-amber-600' },
  completed: { text: 'Completed', cls: 'bg-muted text-muted-foreground' },
  cancelled: { text: 'Cancelled', cls: 'bg-muted text-muted-foreground' },
  no_show: { text: 'Missed', cls: 'bg-muted text-muted-foreground' },
  held: { text: 'Not confirmed', cls: 'bg-muted text-muted-foreground' },
}

function useChildAppointments(child: ApiChild | null) {
  const [items, setItems] = useState<ApiAppointment[] | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    if (!child) {
      setItems([])
      return
    }
    setItems(null) // never show the previous child's data while loading
    listMyAppointments(child.id)
      .then(setItems)
      .catch((e) => setError(errorMessage(e)))
  }, [child])
  return { items, error }
}

function AppointmentCard({ a }: { a: ApiAppointment }) {
  const s = STATUS_LABEL[a.status] ?? STATUS_LABEL.held
  return (
    <li className="rounded-2xl border border-border bg-card p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-semibold text-foreground">{a.doctor.name}</p>
          <p className="text-sm text-muted-foreground">{a.subspeciality_name}</p>
          <p className="mt-1 text-sm text-foreground">
            {fmtDay(a.starts_at)} · {fmtTime(a.starts_at)} · {a.slot_minutes} min
          </p>
          {a.payment_provider === 'bypass' && <p className="mt-1 text-[11px] text-muted-foreground">Test booking (no payment taken)</p>}
        </div>
        <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs ${s.cls}`}>{s.text}</span>
      </div>
      {a.prescription_issued && (
        <Link href={`/patient/prescription/${a.id}`} className="mt-3 inline-flex h-9 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground">
          <FileText className="h-4 w-4" /> View prescription
        </Link>
      )}
      {a.status === 'needs_reschedule' && (
        <p className="mt-3 flex items-start gap-2 rounded-lg bg-amber-500/10 p-2.5 text-xs text-foreground">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />
          {a.flag_reason === 'public_holiday'
            ? 'This date became a public holiday.'
            : 'The doctor is not available that day.'}{' '}
          Rescheduling and refunds open soon; our team will contact you.
        </p>
      )}
      {(a.status === 'confirmed' || a.status === 'needs_reschedule') && new Date(a.ends_at).getTime() >= Date.now() && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {new Date(a.starts_at).getTime() > Date.now() && (
            <Link
              href={`/patient/pre-consult/${a.id}`}
              className={`inline-flex h-9 items-center gap-2 rounded-lg px-4 text-sm font-medium ${
                a.preconsult_submitted ? 'border border-border text-foreground' : 'bg-primary text-primary-foreground'
              }`}
            >
              <ClipboardList className="h-4 w-4" /> {a.preconsult_submitted ? 'Edit pre-consult form' : 'Fill pre-consult form'}
            </Link>
          )}
          {a.status === 'confirmed' &&
            (a.can_join ? (
              <Link href={`/patient/consult-room/${a.id}`} className="inline-flex h-9 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground">
                <Video className="h-4 w-4" /> Join call
              </Link>
            ) : (
              <span className="inline-flex h-9 items-center gap-2 rounded-lg border border-border px-4 text-sm font-medium text-muted-foreground">
                <Video className="h-4 w-4" />
                {`Join opens ${a.join_opens_at ? `${fmtDay(a.join_opens_at)}, ${fmtTime(a.join_opens_at)}` : '10 min before'}`}
              </span>
            ))}
          {a.status === 'confirmed' && a.demo_join && !a.can_join && (
            <Link href={`/patient/consult-room/${a.id}`} className="text-xs text-primary underline">
              Join now (demo)
            </Link>
          )}
        </div>
      )}
    </li>
  )
}

function NoChild() {
  return (
    <div className="rounded-2xl border border-border bg-card p-6 text-center">
      <p className="text-foreground">Add your child to get started.</p>
      <Link href="/patient/children/new" className="mt-3 inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-5 text-sm font-medium text-primary-foreground">
        <Plus className="h-4 w-4" /> Add a child
      </Link>
    </div>
  )
}

function Soon({ icon, label }: { icon: ReactNode; label: string }) {
  return (
    <div className="flex items-center gap-2 rounded-xl bg-muted/30 p-3 text-sm text-muted-foreground">
      {icon} {label}
    </div>
  )
}

// --- home -------------------------------------------------------------------------------------

function Home({ child, index, parentName }: { child: ApiChild | null; index: number; parentName: string }) {
  const { items, error } = useChildAppointments(child)
  if (!child) return <NoChild />
  const now = Date.now()
  const upcoming = (items ?? []).filter((a) => ['confirmed', 'needs_reschedule'].includes(a.status) && new Date(a.ends_at).getTime() >= now)
  const allergies = child.profile_extras.allergies ?? []
  return (
    <>
      <p className="text-sm text-muted-foreground">Hello, {parentName.split(' ')[0]}</p>
      <section className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-6 sm:flex-row sm:items-center">
        <ChildAvatar child={child} index={index} size={64} />
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-bold text-foreground">{childLabel(child)}&apos;s hub</h1>
          <p className="text-sm text-muted-foreground">
            {child.full_name} · {ageLabel(child.date_of_birth)}
            {child.profile_extras.blood_group ? ` · ${child.profile_extras.blood_group}` : ''}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">Allergies: {allergies.length ? allergies.join(', ') : 'none recorded'}</p>
        </div>
        <div className="flex gap-2">
          <Link href={`/patient/children/${child.id}`} className="flex h-10 items-center gap-2 rounded-lg border border-border px-4 text-sm text-foreground">
            <Pencil className="h-4 w-4" /> Edit
          </Link>
          <Link href="/doctors" className="flex h-10 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground">
            <Stethoscope className="h-4 w-4" /> Book
          </Link>
        </div>
      </section>

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-foreground">Upcoming consultations</h2>
          <Link href="/patient/consultations" className="text-sm text-primary hover:underline">
            See all
          </Link>
        </div>
        {error && <p className="text-sm text-destructive">{error}</p>}
        {items === null && !error && <p className="text-sm text-muted-foreground">Loading...</p>}
        {items && upcoming.length === 0 && (
          <p className="rounded-2xl border border-border bg-card p-4 text-sm text-muted-foreground">
            No upcoming consultations for {childLabel(child)}.{' '}
            <Link href="/doctors" className="text-primary hover:underline">
              Find a doctor
            </Link>
          </p>
        )}
        <ul className="space-y-3">
          {upcoming.slice(0, 3).map((a) => (
            <AppointmentCard key={a.id} a={a} />
          ))}
        </ul>
      </section>

      {(items ?? []).some((a) => a.status === 'completed') && (
        <section>
          <h2 className="mb-3 text-lg font-semibold text-foreground">Recent consultations</h2>
          <ul className="space-y-3">
            {(items ?? [])
              .filter((a) => a.status === 'completed')
              .reverse()
              .slice(0, 3)
              .map((a) => (
                <AppointmentCard key={a.id} a={a} />
              ))}
          </ul>
        </section>
      )}

      <section className="rounded-2xl border border-dashed border-border p-6">
        <h2 className="font-semibold text-foreground">Coming soon</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <Soon icon={<LineChart className="h-4 w-4" />} label="Growth chart" />
          <Soon icon={<MessageCircle className="h-4 w-4" />} label="Messages" />
        </div>
      </section>
    </>
  )
}

export function ApiPatientHome() {
  return (
    <ApiPatientShell>
      {({ parent, activeChild }) => (
        <Home
          key={activeChild?.id ?? 'none'}
          child={activeChild}
          index={Math.max(0, parent.children.findIndex((c) => c.id === activeChild?.id))}
          parentName={parent.full_name}
        />
      )}
    </ApiPatientShell>
  )
}

// --- consultations (active child only) --------------------------------------------------------

function Consultations({ child }: { child: ApiChild | null }) {
  const { items, error } = useChildAppointments(child)
  if (!child) return <NoChild />
  const now = Date.now()
  const visible = (items ?? []).filter((a) => a.status !== 'held')
  const upcoming = visible.filter((a) => new Date(a.ends_at).getTime() >= now && ['confirmed', 'needs_reschedule'].includes(a.status))
  const past = visible.filter((a) => !upcoming.includes(a)).reverse()
  // History: consultations that happened (completed or missed). Cancelled ones are listed apart.
  const history = past.filter((a) => a.status === 'completed' || a.status === 'no_show')
  const cancelled = past.filter((a) => a.status === 'cancelled' || a.status === 'needs_reschedule')
  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-foreground">{childLabel(child)}&apos;s consultations</h1>
        <Link href="/doctors" className="flex h-10 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground">
          <Calendar className="h-4 w-4" /> Book
        </Link>
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}
      {items === null && !error && <p className="text-sm text-muted-foreground">Loading...</p>}
      <section>
        <h2 className="mb-3 font-semibold text-foreground">Upcoming</h2>
        {items && upcoming.length === 0 && <p className="text-sm text-muted-foreground">Nothing booked.</p>}
        <ul className="space-y-3">
          {upcoming.map((a) => (
            <AppointmentCard key={a.id} a={a} />
          ))}
        </ul>
      </section>
      <section>
        <h2 className="mb-3 font-semibold text-foreground">History</h2>
        {items && history.length === 0 && <p className="text-sm text-muted-foreground">No completed consultations yet.</p>}
        <ul className="space-y-3">
          {history.map((a) => (
            <AppointmentCard key={a.id} a={a} />
          ))}
        </ul>
      </section>
      {cancelled.length > 0 && (
        <section>
          <h2 className="mb-3 font-semibold text-foreground">Cancelled</h2>
          <ul className="space-y-3">
            {cancelled.map((a) => (
              <AppointmentCard key={a.id} a={a} />
            ))}
          </ul>
        </section>
      )}
    </>
  )
}

export function ApiPatientConsultations() {
  return <ApiPatientShell>{({ activeChild }) => <Consultations key={activeChild?.id ?? 'none'} child={activeChild} />}</ApiPatientShell>
}

// --- add / edit child -------------------------------------------------------------------------

function ChildEditor({ existing, onDone, setActive }: { existing: ApiChild | null; onDone: () => void; setActive: (id: string) => void }) {
  const router = useRouter()
  const [draft, setDraft] = useState<ChildDraft>(existing ? draftFromChild(existing) : EMPTY_CHILD)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const save = async () => {
    const r = childBody(draft)
    if ('error' in r) return setError(r.error)
    setBusy(true)
    setError('')
    try {
      const saved = existing ? await updateChild(existing.id, r.body) : await addChild(r.body)
      setActive(saved.id)
      onDone()
      router.push('/patient/home')
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  const remove = async () => {
    if (!existing) return
    if (!window.confirm(`Remove ${childLabel(existing)} from your account? Their past consultations are kept.`)) return
    setBusy(true)
    try {
      await archiveChild(existing.id)
      onDone()
      router.push('/patient/home')
    } catch (e) {
      setError(errorMessage(e))
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <h1 className="text-2xl font-bold text-foreground">{existing ? `Edit ${childLabel(existing)}` : 'Add a child'}</h1>
      <section className="rounded-2xl border border-border bg-card p-6">
        <ChildFields value={draft} onChange={setDraft} />
      </section>
      {error && <p className="text-sm text-destructive">{error}</p>}
      <div className="flex flex-wrap gap-3">
        <button onClick={save} disabled={busy} className="h-11 flex-1 rounded-lg bg-primary font-medium text-primary-foreground disabled:opacity-50">
          {busy ? 'Saving...' : existing ? 'Save changes' : 'Add child'}
        </button>
        <button onClick={() => router.back()} className="h-11 rounded-lg border border-border px-5 text-sm text-foreground">
          Cancel
        </button>
      </div>
      {existing && (
        <button onClick={remove} disabled={busy} className="text-sm text-destructive hover:underline">
          Remove this child
        </button>
      )}
    </div>
  )
}

export function ApiChildEditorPage({ childId }: { childId?: string }) {
  return (
    <ApiPatientShell>
      {({ parent, reload, setActiveChild }) => {
        const existing = childId ? parent.children.find((c) => c.id === childId) ?? null : null
        if (childId && !existing) return <p className="text-muted-foreground">Child not found.</p>
        return <ChildEditor existing={existing} onDone={() => void reload()} setActive={setActiveChild} />
      }}
    </ApiPatientShell>
  )
}

export function ApiPatientComingSoon({ title }: { title: string }) {
  return (
    <ApiPatientShell>
      {() => (
        <div className="rounded-2xl border border-dashed border-border p-8 text-center">
          <h1 className="text-xl font-semibold text-foreground">{title}</h1>
          <p className="mt-2 text-sm text-muted-foreground">This opens soon.</p>
          <Link href="/patient/home" className="mt-4 inline-block text-sm text-primary hover:underline">
            Back to home
          </Link>
        </div>
      )}
    </ApiPatientShell>
  )
}
