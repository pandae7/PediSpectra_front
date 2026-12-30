'use client'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { ArrowLeft, CheckCircle2, FileUp, Paperclip, Trash2 } from 'lucide-react'
import { errorMessage } from '@/lib/api/client'
import {
  getAppointment,
  getPreconsult,
  removePatientFile,
  savePreconsult,
  uploadPatientFile,
  type ApiChild,
  type ApiPreconsult,
  type PreconsultAnswers,
} from '@/lib/api/parent-api'
import { fmtDay, fmtTime, type ApiAppointment } from '@/lib/api/schedule-api'
import { ApiPatientShell } from '@/components/patient/api-patient-shell'

const inputCls =
  'w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 disabled:opacity-60'

function Field({ label, required, children }: { label: string; required?: boolean; children: ReactNode }) {
  return (
    <div>
      <label className="mb-1.5 block text-sm font-medium text-foreground">
        {label} {required && <span className="text-destructive">*</span>}
      </label>
      {children}
    </div>
  )
}

type FormText = { chief: string; duration: string; medicines: string; allergies: string; vaccination: string; notes: string; weight: string; height: string }

function Form({ appointmentId, kids: childrenList }: { appointmentId: string; kids: ApiChild[] }) {
  const [appt, setAppt] = useState<ApiAppointment | null>(null)
  const [data, setData] = useState<ApiPreconsult | null>(null)
  const [f, setF] = useState<FormText>({ chief: '', duration: '', medicines: '', allergies: '', vaccination: '', notes: '', weight: '', height: '' })
  const [fileType, setFileType] = useState('')
  const [busy, setBusy] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)

  const load = useCallback(async () => {
    try {
      const [a, p] = await Promise.all([getAppointment(appointmentId), getPreconsult(appointmentId)])
      setAppt(a)
      setData(p)
      if (!fileType && p.document_types[0]) setFileType(p.document_types[0].code)
      return { a, p }
    } catch (e) {
      setError(errorMessage(e))
      return null
    }
  }, [appointmentId, fileType])

  useEffect(() => {
    void load().then((r) => {
      if (!r) return
      const ans = r.p.form?.answers ?? {}
      const child = childrenList.find((c) => c.id === r.a.child.id)
      setF({
        chief: r.p.form?.chief_complaint ?? '',
        duration: ans.duration ?? '',
        medicines: ans.current_medicines ?? '',
        allergies: ans.allergies ?? (child?.profile_extras.allergies ?? []).join(', '),
        vaccination: ans.vaccination_status ?? '',
        notes: ans.other_notes ?? '',
        weight: ans.weight_kg !== undefined ? String(ans.weight_kg) : '',
        height: ans.height_cm !== undefined ? String(ans.height_cm) : '',
      })
    })
    // Load once per appointment.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [appointmentId])

  const set = (k: keyof FormText) => (e: { target: { value: string } }) => {
    setF((x) => ({ ...x, [k]: e.target.value }))
    setSaved(false)
  }

  const save = async () => {
    if (f.chief.trim().length < 3) return setError('Describe the main concern.')
    const answers: PreconsultAnswers = {
      duration: f.duration.trim() || undefined,
      current_medicines: f.medicines.trim() || undefined,
      allergies: f.allergies.trim() || undefined,
      vaccination_status: f.vaccination.trim() || undefined,
      other_notes: f.notes.trim() || undefined,
    }
    if (f.weight.trim()) {
      const w = Number(f.weight)
      if (!Number.isFinite(w) || w < 0.5 || w > 200) return setError('Weight must be between 0.5 and 200 kg.')
      answers.weight_kg = w
    }
    if (f.height.trim()) {
      const h = Number(f.height)
      if (!Number.isFinite(h) || h < 20 || h > 220) return setError('Height must be between 20 and 220 cm.')
      answers.height_cm = h
    }
    setBusy(true)
    setError('')
    try {
      setData(await savePreconsult(appointmentId, f.chief.trim(), answers))
      setSaved(true)
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  const upload = async (file: File | undefined) => {
    if (!file || !fileType) return
    setUploading(true)
    setError('')
    try {
      await uploadPatientFile(appointmentId, fileType, file)
      await load()
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setUploading(false)
      if (fileInput.current) fileInput.current.value = ''
    }
  }

  const remove = async (id: string) => {
    setError('')
    try {
      await removePatientFile(appointmentId, id)
      await load()
    } catch (e) {
      setError(errorMessage(e))
    }
  }

  if (!data || !appt) {
    return error ? <p className="text-destructive">{error}</p> : <p className="text-sm text-muted-foreground">Loading...</p>
  }
  const locked = !data.editable
  const chosenType = data.document_types.find((t) => t.code === fileType)

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <Link href="/patient/consultations" className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> Back to consultations
      </Link>
      <div>
        <h1 className="text-2xl font-bold text-foreground">Pre-consult form</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          For {appt.child.nickname || appt.child.full_name} with {appt.doctor.name} on {fmtDay(appt.starts_at)}, {fmtTime(appt.starts_at)}.
          The doctor reads this before the call.
        </p>
        {locked && (
          <p className="mt-2 rounded-lg bg-amber-500/10 p-3 text-sm text-foreground">
            {appt.status === 'completed'
              ? 'This consultation is complete, so the form is read-only.'
              : `The consultation started at ${fmtTime(appt.starts_at)} on ${fmtDay(appt.starts_at)}, so the form is read-only.`}
          </p>
        )}
        {!locked && data.form && (
          <p className="mt-2 flex items-center gap-2 rounded-lg bg-primary/10 p-3 text-sm text-foreground">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-primary" />
            Sent to the doctor. You can keep changing it until the consultation starts.
          </p>
        )}
      </div>

      <section className="space-y-4 rounded-2xl border border-border bg-card p-6">
        <Field label="What is the main concern?" required>
          <textarea className={inputCls} rows={3} maxLength={2000} disabled={locked} value={f.chief} onChange={set('chief')} placeholder="e.g. Fever and cough for 3 days, not eating well" />
        </Field>
        <Field label="Since when?">
          <input className={inputCls} maxLength={200} disabled={locked} value={f.duration} onChange={set('duration')} placeholder="e.g. 3 days" />
        </Field>
        <Field label="Medicines already given">
          <textarea className={inputCls} rows={2} maxLength={1000} disabled={locked} value={f.medicines} onChange={set('medicines')} placeholder="e.g. Paracetamol 250 mg twice a day" />
        </Field>
        <Field label="Allergies">
          <input className={inputCls} maxLength={500} disabled={locked} value={f.allergies} onChange={set('allergies')} placeholder="e.g. Penicillin, or none known" />
        </Field>
        <Field label="Vaccinations">
          <textarea className={inputCls} rows={2} maxLength={1000} disabled={locked} value={f.vaccination} onChange={set('vaccination')} placeholder="e.g. Up to date as per IAP schedule" />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Weight (kg)">
            <input className={inputCls} inputMode="decimal" disabled={locked} value={f.weight} onChange={set('weight')} />
          </Field>
          <Field label="Height (cm)">
            <input className={inputCls} inputMode="decimal" disabled={locked} value={f.height} onChange={set('height')} />
          </Field>
        </div>
        <Field label="Anything else the doctor should know?">
          <textarea className={inputCls} rows={3} maxLength={2000} disabled={locked} value={f.notes} onChange={set('notes')} />
        </Field>
        {!locked && (
          <div className="flex items-center gap-3">
            <button onClick={save} disabled={busy} className="h-11 rounded-lg bg-primary px-6 font-medium text-primary-foreground disabled:opacity-50">
              {busy ? 'Saving...' : data.form ? 'Save changes' : 'Send to doctor'}
            </button>
            {saved && (
              <span className="flex items-center gap-1 text-sm text-primary">
                <CheckCircle2 className="h-4 w-4" /> Saved
              </span>
            )}
          </div>
        )}
      </section>

      <section className="space-y-4 rounded-2xl border border-border bg-card p-6">
        <div>
          <h2 className="font-semibold text-foreground">Reports and photos</h2>
          <p className="text-sm text-muted-foreground">
            Earlier prescriptions, lab reports, or photos of a rash. Each file is sent to the doctor as soon as you add it. Up to {data.max_files} files; only you and this doctor can see them.
          </p>
        </div>
        <ul className="space-y-2">
          {data.documents.map((d) => (
            <li key={d.id} className="flex items-center justify-between gap-3 rounded-lg border border-border px-3 py-2 text-sm">
              <span className="flex min-w-0 items-center gap-2">
                <Paperclip className="h-4 w-4 shrink-0 text-muted-foreground" />
                <span className="truncate text-foreground">{d.label}</span>
                {d.view_url ? (
                  <a href={d.view_url} target="_blank" rel="noreferrer" className="truncate text-primary hover:underline">
                    {d.original_filename}
                  </a>
                ) : (
                  <span className="truncate text-muted-foreground">{d.original_filename}</span>
                )}
              </span>
              {!locked && (
                <button onClick={() => remove(d.id)} aria-label="Remove file" className="p-1 text-muted-foreground hover:text-destructive">
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </li>
          ))}
          {data.documents.length === 0 && <li className="text-sm text-muted-foreground">No files yet.</li>}
        </ul>
        {!locked && data.documents.length < data.max_files && (
          <div className="flex flex-wrap items-center gap-2">
            <select value={fileType} onChange={(e) => setFileType(e.target.value)} className="h-10 rounded-lg border border-border bg-background px-2 text-sm text-foreground">
              {data.document_types.map((t) => (
                <option key={t.code} value={t.code}>
                  {t.label}
                </option>
              ))}
            </select>
            <button
              onClick={() => fileInput.current?.click()}
              disabled={uploading}
              className="flex h-10 items-center gap-2 rounded-lg border border-border px-4 text-sm text-foreground disabled:opacity-50"
            >
              <FileUp className="h-4 w-4" /> {uploading ? 'Uploading...' : 'Add a file'}
            </button>
            <input
              ref={fileInput}
              type="file"
              className="sr-only"
              accept={chosenType?.allowed_content_types.join(',')}
              onChange={(e) => void upload(e.target.files?.[0])}
            />
            {chosenType && <span className="text-xs text-muted-foreground">Up to {Math.round(chosenType.max_size_bytes / (1024 * 1024))} MB</span>}
          </div>
        )}
      </section>
      {error && <p className="text-sm text-destructive">{error}</p>}
    </div>
  )
}

export function ApiPreconsultPage({ appointmentId }: { appointmentId: string }) {
  return <ApiPatientShell>{({ parent }) => <Form appointmentId={appointmentId} kids={parent.children} />}</ApiPatientShell>
}
