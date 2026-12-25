'use client'
import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { ArrowLeft, ExternalLink, FileText } from 'lucide-react'
import { AdminGate } from '@/components/admin/admin-gate'
import { errorMessage } from '@/lib/api/client'
import { decide, getApplication, type AdminDecision, type AdminDoctorDetail } from '@/lib/api/admin-api'

const STATUS_LABEL: Record<string, string> = {
  unverified: 'Not submitted',
  pending_review: 'Waiting for review',
  changes_requested: 'Changes requested',
  approved: 'Approved',
  rejected: 'Not approved',
  suspended: 'Paused',
}

const ACTIONS: Record<string, { decision: AdminDecision; label: string; style: string; needsNote?: boolean }[]> = {
  pending_review: [
    { decision: 'approve', label: 'Approve', style: 'bg-primary text-primary-foreground' },
    { decision: 'request_changes', label: 'Request changes', style: 'border border-border text-foreground', needsNote: true },
    { decision: 'reject', label: 'Reject', style: 'border border-destructive/50 text-destructive', needsNote: true },
  ],
  approved: [{ decision: 'suspend', label: 'Pause profile', style: 'border border-destructive/50 text-destructive', needsNote: true }],
  suspended: [{ decision: 'reinstate', label: 'Reinstate', style: 'bg-primary text-primary-foreground' }],
}

function Row({ label, value }: { label: string; value: string | number | null | undefined }) {
  return (
    <div className="flex justify-between gap-4 py-1.5 text-sm">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right text-foreground">{value || '-'}</dd>
    </div>
  )
}

function Detail() {
  const params = useParams()
  const id = params.id as string
  const [d, setD] = useState<AdminDoctorDetail | null>(null)
  const [error, setError] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState('')

  const load = useCallback(() => {
    getApplication(id)
      .then(setD)
      .catch((e) => setError(errorMessage(e)))
  }, [id])

  useEffect(load, [load])

  const act = async (a: { decision: AdminDecision; label: string; needsNote?: boolean }) => {
    if (a.needsNote && !note.trim()) {
      setError('Add a note for the doctor explaining why.')
      return
    }
    setBusy(true)
    setError('')
    try {
      const r = await decide(id, a.decision, note)
      setDone(`Done: ${STATUS_LABEL[r.verification_status] ?? r.verification_status}. The doctor has been notified.`)
      setNote('')
      load()
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  if (!d) return <p className="text-sm text-muted-foreground">{error || 'Loading...'}</p>
  const actions = ACTIONS[d.verification_status] ?? []
  const docLabel = (code: string) => code.replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase())

  return (
    <div className="space-y-6">
      <Link href="/admin/doctors" className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> Back to applications
      </Link>
      <div>
        <h1 className="text-2xl font-bold text-foreground">{d.full_name}</h1>
        <p className="text-sm text-muted-foreground">{STATUS_LABEL[d.verification_status] ?? d.verification_status}</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-border bg-card p-5">
          <h2 className="mb-2 font-semibold text-foreground">Details</h2>
          <dl>
            <Row label="Email" value={d.email} />
            <Row label="Phone" value={d.phone} />
            <Row label="Subspeciality" value={d.subspecialities.map((s) => s.name + (s.is_primary ? ' (primary)' : '')).join(', ')} />
            <Row label="Experience" value={`${d.years_experience} years`} />
            <Row label="PG college" value={d.pg_college} />
            <Row label="Hospital" value={d.working_hospital} />
            <Row label="City" value={d.city} />
            <Row label="Languages" value={d.languages.join(', ')} />
          </dl>
          <h3 className="mb-1 mt-4 text-sm font-semibold text-foreground">Medical registration</h3>
          {d.registrations.map((r) => (
            <p key={r.id} className="text-sm text-foreground">
              {r.council_name}: <span className="font-medium">{r.registration_number}</span> ({r.registration_year})
            </p>
          ))}
          <p className="mt-1 text-xs text-muted-foreground">Check this number against the council&apos;s public register.</p>
        </section>

        <section className="rounded-xl border border-border bg-card p-5">
          <h2 className="mb-2 font-semibold text-foreground">Documents</h2>
          {d.documents.length === 0 && <p className="text-sm text-muted-foreground">No documents uploaded.</p>}
          <ul className="space-y-2">
            {d.documents.map((doc) => (
              <li key={doc.id} className="flex items-center justify-between gap-3 rounded-lg border border-border px-3 py-2">
                <span className="flex min-w-0 items-center gap-2 text-sm">
                  <FileText className="h-4 w-4 shrink-0 text-primary" />
                  <span className="text-foreground">{docLabel(doc.document_type)}</span>
                  <span className="truncate text-muted-foreground">({doc.original_filename})</span>
                </span>
                {doc.view_url && (
                  <a href={doc.view_url} target="_blank" rel="noopener noreferrer" className="flex shrink-0 items-center gap-1 text-sm text-primary hover:underline">
                    Open <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-muted-foreground">
            Links work for about 10 minutes.{' '}
            <button onClick={load} className="text-primary hover:underline">Refresh links</button>
          </p>
        </section>
      </div>

      {actions.length > 0 && (
        <section className="rounded-xl border border-border bg-card p-5">
          <h2 className="mb-2 font-semibold text-foreground">Decision</h2>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={1000}
            rows={3}
            placeholder="Note for the doctor (required for changes, rejection or pausing). Example: The government ID is blurry, please upload a clearer copy."
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
          />
          <div className="mt-3 flex flex-wrap gap-2">
            {actions.map((a) => (
              <button key={a.decision} disabled={busy} onClick={() => act(a)} className={`h-10 rounded-lg px-4 text-sm font-medium disabled:opacity-50 ${a.style}`}>
                {a.label}
              </button>
            ))}
          </div>
        </section>
      )}
      {done && <p className="text-sm text-primary">{done}</p>}
      {error && <p className="text-sm text-destructive">{error}</p>}

      <section className="rounded-xl border border-border bg-card p-5">
        <h2 className="mb-2 font-semibold text-foreground">History</h2>
        <ul className="space-y-1 text-sm">
          {d.history.map((h, i) => (
            <li key={i} className="text-muted-foreground">
              {new Date(h.at).toLocaleString('en-IN')}: {STATUS_LABEL[h.from_status ?? ''] ?? 'Start'} → {' '}
              <span className="text-foreground">{STATUS_LABEL[h.to_status] ?? h.to_status}</span>
              {h.note ? ` · "${h.note}"` : ''}
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}

export default function AdminDoctorDetailPage() {
  return (
    <AdminGate>
      <Detail />
    </AdminGate>
  )
}
