'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { AlertTriangle, ChevronRight } from 'lucide-react'
import { AdminGate } from '@/components/admin/admin-gate'
import { errorMessage } from '@/lib/api/client'
import { listApplications, type AdminQueueItem } from '@/lib/api/admin-api'
import type { VerificationStatus } from '@/lib/api/doctor-api'

const TABS: { status: VerificationStatus; label: string }[] = [
  { status: 'pending_review', label: 'Waiting for review' },
  { status: 'changes_requested', label: 'Changes requested' },
  { status: 'approved', label: 'Approved' },
  { status: 'rejected', label: 'Not approved' },
  { status: 'suspended', label: 'Paused' },
]

function Queue() {
  const [status, setStatus] = useState<VerificationStatus>('pending_review')
  const [items, setItems] = useState<AdminQueueItem[] | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    setItems(null)
    setError('')
    listApplications(status)
      .then(setItems)
      .catch((e) => setError(errorMessage(e)))
  }, [status])

  return (
    <div>
      <h1 className="text-2xl font-bold text-foreground">Doctor applications</h1>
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
          {items?.map((d) => (
            <li key={d.id}>
              <Link href={`/admin/doctors/${d.id}`} className="flex items-center gap-4 px-4 py-3 hover:bg-muted/30">
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-foreground">{d.full_name}</p>
                  <p className="truncate text-sm text-muted-foreground">
                    {[d.primary_subspeciality, d.registration, d.email].filter(Boolean).join(' · ')}
                  </p>
                </div>
                {d.possible_duplicate && (
                  <span className="flex shrink-0 items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-xs text-amber-600">
                    <AlertTriangle className="h-3 w-3" /> Possible duplicate
                  </span>
                )}
                {d.submitted_at && (
                  <span className="hidden shrink-0 text-xs text-muted-foreground sm:inline">
                    {new Date(d.submitted_at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}
                  </span>
                )}
                <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

export default function AdminDoctorsPage() {
  return (
    <AdminGate>
      <Queue />
    </AdminGate>
  )
}
