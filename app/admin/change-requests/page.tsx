'use client'
import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { AdminGate } from '@/components/admin/admin-gate'
import { errorMessage } from '@/lib/api/client'
import { changeLines } from '@/lib/api/change-request-format'
import { getReference, type ApiReference } from '@/lib/api/doctor-api'
import {
  decideChange,
  listChangeRequests,
  type AdminChangeRequestItem,
  type ChangeRequestStatus,
} from '@/lib/api/admin-api'

const TABS: { status: ChangeRequestStatus; label: string }[] = [
  { status: 'pending', label: 'Waiting for review' },
  { status: 'approved', label: 'Approved' },
  { status: 'rejected', label: 'Rejected' },
  { status: 'cancelled', label: 'Withdrawn or replaced' },
]

const fmt = (iso: string) =>
  new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })

function RequestCard({
  r,
  names,
  onDone,
}: {
  r: AdminChangeRequestItem
  names: Record<string, string>
  onDone: () => void
}) {
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const act = async (decision: 'approve' | 'reject') => {
    if (decision === 'reject' && !note.trim()) {
      setError('Add a note for the doctor explaining why.')
      return
    }
    setBusy(true)
    setError('')
    try {
      await decideChange(r.id, decision, note)
      onDone()
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <li className="space-y-3 p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <Link href={`/admin/doctors/${r.doctor_id}`} className="font-medium text-foreground hover:underline">
            {r.doctor_name}
          </Link>
          {r.doctor_email && <span className="ml-2 text-sm text-muted-foreground">{r.doctor_email}</span>}
        </div>
        <span className="text-xs text-muted-foreground">Sent {fmt(r.created_at)}</span>
      </div>
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-xs text-muted-foreground">
            <th className="w-40 pb-1 font-normal">Field</th>
            <th className="pb-1 font-normal">Current</th>
            <th className="pb-1 font-normal">Requested</th>
          </tr>
        </thead>
        <tbody>
          {changeLines(r.requested_changes, r.previous_values, names).map((l) => (
            <tr key={l.field} className="border-t border-border align-top">
              <td className="py-1.5 text-muted-foreground">{l.label}</td>
              <td className="py-1.5 text-muted-foreground">{l.from}</td>
              <td className="py-1.5 font-medium text-foreground">{l.to}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {r.reason && (
        <p className="rounded-lg bg-muted/40 p-3 text-sm text-foreground">
          <span className="font-medium">Doctor&apos;s reason: </span>
          {r.reason}
        </p>
      )}
      {r.status === 'pending' ? (
        <div className="space-y-2">
          <p className="text-xs text-muted-foreground">
            Check the change against the doctor&apos;s documents before approving. Approval updates the live profile at once.
          </p>
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={1000}
            placeholder="Note to the doctor (required to reject)"
            className="h-10 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
          />
          <div className="flex gap-2">
            <button
              onClick={() => act('approve')}
              disabled={busy}
              className="h-9 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground disabled:opacity-50"
            >
              Approve change
            </button>
            <button
              onClick={() => act('reject')}
              disabled={busy}
              className="h-9 rounded-lg border border-destructive/50 px-4 text-sm text-destructive hover:bg-destructive/10 disabled:opacity-50"
            >
              Reject
            </button>
          </div>
          {error && <p className="text-sm text-destructive">{error}</p>}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">
          {r.reviewed_at ? `Decided ${fmt(r.reviewed_at)}.` : ''} {r.review_note ? `Note: ${r.review_note}` : ''}
        </p>
      )}
    </li>
  )
}

function Requests() {
  const [status, setStatus] = useState<ChangeRequestStatus>('pending')
  const [items, setItems] = useState<AdminChangeRequestItem[] | null>(null)
  const [ref, setRef] = useState<ApiReference | null>(null)
  const [error, setError] = useState('')

  const load = useCallback(() => {
    setItems(null)
    setError('')
    listChangeRequests(status)
      .then(setItems)
      .catch((e) => setError(errorMessage(e)))
  }, [status])

  useEffect(() => {
    load()
  }, [load])
  useEffect(() => {
    getReference().then(setRef).catch(() => undefined)
  }, [])

  const names: Record<string, string> = ref
    ? Object.fromEntries([
        ...ref.subspecialities.map((s) => [s.slug, s.name]),
        ...ref.councils.map((c) => [c.code, c.name]),
      ])
    : {}

  return (
    <div>
      <h1 className="text-2xl font-bold text-foreground">Profile change requests</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Approved doctors asking to change verified details: name, subspeciality, hospital, college, experience or
        registration.
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button
            key={t.status}
            onClick={() => setStatus(t.status)}
            className={`rounded-full border px-3 py-1.5 text-sm ${
              status === t.status ? 'border-primary bg-primary/10 text-foreground' : 'border-border text-muted-foreground'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div className="mt-5 overflow-hidden rounded-xl border border-border bg-card">
        {error && <p className="p-4 text-sm text-destructive">{error}</p>}
        {!error && items === null && <p className="p-4 text-sm text-muted-foreground">Loading...</p>}
        {items?.length === 0 && <p className="p-4 text-sm text-muted-foreground">Nothing here.</p>}
        <ul className="divide-y divide-border">
          {items?.map((r) => (
            <RequestCard key={r.id} r={r} names={names} onDone={load} />
          ))}
        </ul>
      </div>
    </div>
  )
}

export default function AdminChangeRequestsPage() {
  return (
    <AdminGate>
      <Requests />
    </AdminGate>
  )
}
