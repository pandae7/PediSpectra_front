'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { FileText } from 'lucide-react'
import { ApiDoctorShell } from '@/components/doctor/api-doctor-shell'
import { PreconsultPanel } from '@/components/doctor/api-doctor-dashboard'
import { errorMessage } from '@/lib/api/client'
import { ageLabel, fmtDay, fmtTime, getMyAppointments, type ApiAppointment } from '@/lib/api/schedule-api'

function Row({ a }: { a: ApiAppointment }) {
  const [open, setOpen] = useState(false)
  const name = a.child.nickname ? `${a.child.full_name} (${a.child.nickname})` : a.child.full_name
  return (
    <li>
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
        <div className="min-w-0">
          <p className="font-semibold text-foreground">
            {name}, {ageLabel(a.child.date_of_birth)}
          </p>
          <p className="text-sm text-muted-foreground">
            Parent: {a.parent.name} · {a.subspeciality_name} · {fmtDay(a.starts_at)}, {fmtTime(a.starts_at)}
          </p>
          <button onClick={() => setOpen((o) => !o)} className="mt-1 text-xs text-primary hover:underline">
            {open ? 'Hide pre-consult form' : 'Pre-consult form'}
          </button>
        </div>
        <div className="flex flex-wrap gap-2">
          {a.prescription_issued ? (
            <Link href={`/doctor/prescription/${a.id}`} className="inline-flex h-9 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground">
              <FileText className="h-4 w-4" /> Prescription
            </Link>
          ) : (
            <span className="inline-flex h-9 items-center rounded-lg border border-border px-4 text-sm text-muted-foreground">No prescription</span>
          )}
          <Link href={`/doctor/post-consult/${a.id}`} className="inline-flex h-9 items-center rounded-lg border border-border px-4 text-sm text-foreground">
            {a.prescription_issued ? 'Correct' : 'Write'}
          </Link>
        </div>
      </div>
      {open && <PreconsultPanel id={a.id} />}
    </li>
  )
}

function History() {
  const [items, setItems] = useState<ApiAppointment[] | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    getMyAppointments()
      .then((r) => setItems(r.items.filter((a) => a.status === 'completed' || a.status === 'no_show').reverse()))
      .catch((e) => setError(errorMessage(e)))
  }, [])
  return (
    <>
      <div>
        <h1 className="text-2xl font-bold text-foreground">Patient history</h1>
        <p className="mt-1 text-sm text-muted-foreground">Completed consultations, newest first. A consultation is completed when you issue its prescription.</p>
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}
      <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
        {items === null && !error && <li className="px-5 py-4 text-sm text-muted-foreground">Loading...</li>}
        {items?.length === 0 && <li className="px-5 py-4 text-sm text-muted-foreground">No completed consultations yet.</li>}
        {items?.map((a) => (
          <Row key={a.id} a={a} />
        ))}
      </ul>
    </>
  )
}

export function ApiDoctorHistory() {
  return <ApiDoctorShell>{() => <History />}</ApiDoctorShell>
}
