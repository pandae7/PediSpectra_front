'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowLeft, Download, Info, Plus, Trash2 } from 'lucide-react'
import { apiFetch, errorMessage } from '@/lib/api/client'
import { getDoctorPreconsult, type ApiChild } from '@/lib/api/parent-api'
import { fmtDay, fmtTime } from '@/lib/api/schedule-api'
import type { Prescription, PrescriptionMedicine } from '@/lib/prescription'
import { PrescriptionDocument, type PrescriptionHeaderInfo } from '@/components/prescription/prescription-document'

// --- API ----------------------------------------------------------------------------------------

export interface ApiMedicine {
  medicine: string
  dosage: string
  frequency: string
  duration: string
  meal: 'before' | 'after' | ''
  instructions: string
}

export interface ApiPrescription {
  id: string
  appointment_id: string
  version: number
  status: 'draft' | 'issued' | 'superseded'
  diagnosis: string
  content: {
    chief_complaint?: string
    hopi?: string
    exam_findings?: string
    general_advice?: string
    mode?: 'video' | 'audio' | 'text'
    medicines?: ApiMedicine[]
    patient?: { full_name: string; age: string; sex: string; weight_kg?: number | null; allergies: string }
    doctor?: { full_name: string; subspeciality: string; registration_number: string; council: string }
    consultation?: { starts_at: string }
  }
  issued_at: string | null
  updated_at: string
}

export interface PrescriptionBody {
  diagnosis: string
  chief_complaint: string
  hopi: string
  exam_findings: string
  general_advice: string
  mode: 'video' | 'audio' | 'text'
  medicines: ApiMedicine[]
}

const doctorBase = (id: string) => `/v1/doctors/me/appointments/${id}/prescription`

export const getDoctorPrescription = (id: string) => apiFetch<ApiPrescription | null>(doctorBase(id))
export const saveDoctorPrescription = (id: string, body: PrescriptionBody) =>
  apiFetch<ApiPrescription>(doctorBase(id), { method: 'PUT', body })
export const issueDoctorPrescription = (id: string) =>
  apiFetch<ApiPrescription>(`${doctorBase(id)}/issue`, { method: 'POST' })
export const getParentPrescription = (id: string) => apiFetch<ApiPrescription>(`/v1/appointments/${id}/prescription`)

// --- printable view (parent and doctor) ---------------------------------------------------------

function toDocument(rx: ApiPrescription): { rx: Prescription; info: PrescriptionHeaderInfo } {
  const c = rx.content
  const p = c.patient
  const d = c.doctor
  const when = c.consultation?.starts_at ?? rx.issued_at ?? rx.updated_at
  return {
    rx: {
      consultId: rx.appointment_id,
      chiefComplaint: c.chief_complaint ?? '',
      hopi: c.hopi ?? '',
      examFindings: c.exam_findings ?? '',
      assessment: rx.diagnosis,
      medicines: (c.medicines ?? []) as PrescriptionMedicine[],
      generalAdvice: c.general_advice ?? '',
      mode: c.mode ?? 'video',
      allergies: p?.allergies ?? '',
      issuedAt: rx.issued_at ?? rx.updated_at,
    },
    info: {
      childName: p?.full_name ?? '',
      regNo: rx.appointment_id.slice(0, 8).toUpperCase(),
      dob: '',
      age: p?.age ?? '',
      gender: p?.sex ? p.sex.charAt(0).toUpperCase() + p.sex.slice(1) : '',
      consultDate: when ? `${fmtDay(when)}, ${fmtTime(when)}` : '',
      weightKg: p?.weight_kg != null ? String(p.weight_kg) : '',
      heightCm: '',
      parentName: '',
      phone: '',
      address: '',
      allergies: p?.allergies ?? '',
      doctorName: d ? `${d.full_name}${d.subspeciality ? `, ${d.subspeciality}` : ''}` : '',
      councilRegNo: d ? `${d.registration_number}${d.council ? ` (${d.council})` : ''}` : '',
    },
  }
}

function pdfName(rx: ApiPrescription): string {
  const name = (rx.content.patient?.full_name ?? 'Child').split(' ')[0].replace(/[^A-Za-z0-9]/g, '')
  const day = (rx.issued_at ?? rx.updated_at).slice(0, 10)
  return `Prescription_${name || 'Child'}_${day}${rx.version > 1 ? `_v${rx.version}` : ''}`
}

/** The browser's Save as PDF uses the page title as the file name. */
function TitleWhileShown({ title }: { title: string }) {
  useEffect(() => {
    const before = document.title
    document.title = title
    return () => {
      document.title = before
    }
  }, [title])
  return null
}

export function ApiPrescriptionView({ appointmentId, role, backHref }: { appointmentId: string; role: 'parent' | 'doctor'; backHref: string }) {
  const [rx, setRx] = useState<ApiPrescription | null | undefined>(undefined)
  const [error, setError] = useState('')
  useEffect(() => {
    const load = role === 'doctor' ? getDoctorPrescription(appointmentId) : getParentPrescription(appointmentId)
    load.then(setRx).catch((e) => {
      setError(errorMessage(e))
      setRx(null)
    })
  }, [appointmentId, role])

  if (rx === undefined) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    )
  }
  if (rx === null || (role === 'parent' && rx.status !== 'issued')) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-background px-4 text-center">
        <p className="text-foreground">{error || 'The prescription has not been issued yet.'}</p>
        <Link href={backHref} className="text-sm text-primary hover:underline">
          Go back
        </Link>
      </div>
    )
  }
  const doc = toDocument(rx)
  return (
    <>
    <TitleWhileShown title={pdfName(rx)} />
    <div className="min-h-screen bg-muted/30 px-3 py-6 print:bg-white print:p-0">
      <div className="mx-auto mb-4 flex max-w-[210mm] flex-col gap-3 print:hidden">
        <div className="flex items-center justify-between gap-3">
          <Link href={backHref} className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" /> Back
          </Link>
          <button onClick={() => window.print()} className="flex h-10 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:opacity-90">
            <Download className="h-4 w-4" /> Download PDF
          </button>
        </div>
        <p className="flex items-start gap-2 rounded-lg border border-border bg-card px-3 py-2 text-xs text-muted-foreground">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
          <span>
            In the print window, choose <strong>Save as PDF</strong>. Chrome or Edge work best: Margins Default, Background graphics on.
            {rx.status === 'draft' && ' DRAFT: not yet issued to the parent.'}
            {rx.version > 1 && ` Version ${rx.version} (corrected).`}
          </span>
        </p>
      </div>
      <div className="mx-auto max-w-[210mm] shadow-lg print:shadow-none">
        <PrescriptionDocument rx={doc.rx} info={doc.info} />
      </div>
    </div>
    </>
  )
}

// --- doctor editor ------------------------------------------------------------------------------

const EMPTY_MED: ApiMedicine = { medicine: '', dosage: '', frequency: '', duration: '', meal: '', instructions: '' }
const inputCls =
  'w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20'

export function ApiPrescriptionEditor({ appointmentId, compact = false }: { appointmentId: string; compact?: boolean; kids?: ApiChild[] }) {
  const router = useRouter()
  const [form, setForm] = useState<PrescriptionBody>({
    diagnosis: '',
    chief_complaint: '',
    hopi: '',
    exam_findings: '',
    general_advice: '',
    mode: 'video',
    medicines: [{ ...EMPTY_MED }],
  })
  const [current, setCurrent] = useState<ApiPrescription | null>(null)
  const [loaded, setLoaded] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    Promise.all([getDoctorPrescription(appointmentId), getDoctorPreconsult(appointmentId).catch(() => null)])
      .then(([rx, pre]) => {
        setCurrent(rx)
        if (rx) {
          const c = rx.content
          setForm({
            diagnosis: rx.diagnosis,
            chief_complaint: c.chief_complaint ?? '',
            hopi: c.hopi ?? '',
            exam_findings: c.exam_findings ?? '',
            general_advice: c.general_advice ?? '',
            mode: c.mode ?? 'video',
            medicines: c.medicines?.length ? c.medicines : [{ ...EMPTY_MED }],
          })
        } else if (pre?.form) {
          const a = pre.form.answers
          setForm((f) => ({
            ...f,
            chief_complaint: [pre.form?.chief_complaint, a.duration ? `since ${a.duration}` : ''].filter(Boolean).join(', '),
            hopi: a.current_medicines ? `Medicines already given: ${a.current_medicines}` : '',
          }))
        }
        setLoaded(true)
      })
      .catch((e) => setError(errorMessage(e)))
  }, [appointmentId])

  const set = (k: keyof Omit<PrescriptionBody, 'medicines' | 'mode'>) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [k]: e.target.value }))
  const setMed = (i: number, k: keyof ApiMedicine, v: string) =>
    setForm((f) => ({ ...f, medicines: f.medicines.map((m, j) => (j === i ? { ...m, [k]: v } : m)) }))

  const body = (): PrescriptionBody => ({ ...form, medicines: form.medicines.filter((m) => m.medicine.trim()) })

  const save = async () => {
    if (form.diagnosis.trim().length < 2) return setError('Enter the diagnosis.')
    setBusy(true)
    setError('')
    setMessage('')
    try {
      setCurrent(await saveDoctorPrescription(appointmentId, body()))
      setMessage('Draft saved.')
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  const issue = async () => {
    if (form.diagnosis.trim().length < 2) return setError('Enter the diagnosis.')
    if (!window.confirm('Issue this prescription to the parent? It cannot be edited afterwards; a correction becomes a new version.')) return
    setBusy(true)
    setError('')
    try {
      await saveDoctorPrescription(appointmentId, body())
      const issuedRx = await issueDoctorPrescription(appointmentId)
      if (compact) {
        setCurrent(issuedRx)
        setMessage('Issued. The parent can now see and download it.')
        setBusy(false)
      } else {
        router.push(`/doctor/prescription/${appointmentId}`)
      }
    } catch (e) {
      setError(errorMessage(e))
      setBusy(false)
    }
  }

  if (!loaded) return error ? <p className="p-6 text-destructive">{error}</p> : <p className="p-6 text-sm text-muted-foreground">Loading...</p>
  const issued = current?.status === 'issued'
  const two = compact ? '' : 'sm:grid-cols-2'
  const six = compact ? '' : 'sm:grid-cols-6'

  return (
    <div className={compact ? '' : 'min-h-screen bg-background px-4 py-6'}>
      <div className={compact ? 'space-y-4' : 'mx-auto max-w-4xl space-y-5'}>
        {!compact && (
          <Link href="/doctor/dashboard" className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" /> Dashboard
          </Link>
        )}
        <div className="flex flex-wrap items-center justify-between gap-3">
          {!compact && <h1 className="text-2xl font-bold text-foreground">Prescription</h1>}
          <span
            className={`rounded-full px-3 py-1 text-xs font-medium ${
              issued ? 'bg-primary/15 text-primary' : current ? 'bg-amber-500/15 text-amber-600' : 'bg-muted text-muted-foreground'
            }`}
          >
            {issued && current?.issued_at
              ? `Issued to parent on ${fmtDay(current.issued_at)}, ${fmtTime(current.issued_at)} (v${current.version})`
              : current
                ? 'Draft: not sent to the parent yet'
                : 'Not started'}
          </span>
          {current && (
            <Link href={`/doctor/prescription/${appointmentId}`} target={compact ? '_blank' : undefined} className="text-sm text-primary hover:underline">
              Preview PDF
            </Link>
          )}
        </div>
        {issued && (
          <p className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-foreground">
            Version {current?.version} is issued. Saving changes starts a corrected version; the parent keeps seeing the issued one until you issue the correction.
          </p>
        )}

        <section className={`grid gap-4 rounded-2xl border border-border bg-card ${compact ? 'p-4' : 'p-6'} ${two}`}>
          <label className={`${compact ? '' : 'sm:col-span-2'} text-sm font-medium text-foreground`}>
            Diagnosis / assessment <span className="text-destructive">*</span>
            <input className={`${inputCls} mt-1.5`} maxLength={500} value={form.diagnosis} onChange={set('diagnosis')} />
          </label>
          <label className="text-sm font-medium text-foreground">
            Chief complaint
            <textarea className={`${inputCls} mt-1.5`} rows={2} maxLength={2000} value={form.chief_complaint} onChange={set('chief_complaint')} />
          </label>
          <label className="text-sm font-medium text-foreground">
            History of present illness
            <textarea className={`${inputCls} mt-1.5`} rows={2} maxLength={4000} value={form.hopi} onChange={set('hopi')} />
          </label>
          <label className="text-sm font-medium text-foreground">
            Examination findings
            <textarea className={`${inputCls} mt-1.5`} rows={2} maxLength={4000} value={form.exam_findings} onChange={set('exam_findings')} />
          </label>
          <label className="text-sm font-medium text-foreground">
            Consultation mode
            <select className={`${inputCls} mt-1.5 h-10`} value={form.mode} onChange={(e) => setForm((f) => ({ ...f, mode: e.target.value as PrescriptionBody['mode'] }))}>
              <option value="video">Video</option>
              <option value="audio">Audio</option>
              <option value="text">Text</option>
            </select>
          </label>
        </section>

        <section className="space-y-3 rounded-2xl border border-border bg-card p-6">
          <h2 className="font-semibold text-foreground">Medicines</h2>
          {form.medicines.map((m, i) => (
            <div key={i} className={`grid gap-2 rounded-xl border border-border p-3 ${six}`}>
              <input className={`${inputCls} ${compact ? '' : 'sm:col-span-2'}`} placeholder={`${i + 1}. Medicine (generic name)`} value={m.medicine} onChange={(e) => setMed(i, 'medicine', e.target.value)} />
              <input className={inputCls} placeholder="Dosage" value={m.dosage} onChange={(e) => setMed(i, 'dosage', e.target.value)} />
              <input className={inputCls} placeholder="Frequency" value={m.frequency} onChange={(e) => setMed(i, 'frequency', e.target.value)} />
              <input className={inputCls} placeholder="Duration" value={m.duration} onChange={(e) => setMed(i, 'duration', e.target.value)} />
              <select className={`${inputCls} h-10`} value={m.meal} onChange={(e) => setMed(i, 'meal', e.target.value)}>
                <option value="">Meal</option>
                <option value="before">Before food</option>
                <option value="after">After food</option>
              </select>
              <input className={`${inputCls} ${compact ? '' : 'sm:col-span-5'}`} placeholder="Instructions" value={m.instructions} onChange={(e) => setMed(i, 'instructions', e.target.value)} />
              <button
                onClick={() => setForm((f) => ({ ...f, medicines: f.medicines.filter((_, j) => j !== i) }))}
                className="flex items-center justify-center gap-1 rounded-lg border border-border text-sm text-muted-foreground hover:text-destructive"
              >
                <Trash2 className="h-4 w-4" /> Remove
              </button>
            </div>
          ))}
          {form.medicines.length < 30 && (
            <button onClick={() => setForm((f) => ({ ...f, medicines: [...f.medicines, { ...EMPTY_MED }] }))} className="flex items-center gap-1 text-sm text-primary hover:underline">
              <Plus className="h-4 w-4" /> Add medicine
            </button>
          )}
        </section>

        <section className="rounded-2xl border border-border bg-card p-6">
          <label className="text-sm font-medium text-foreground">
            General advice and follow-up
            <textarea className={`${inputCls} mt-1.5`} rows={4} maxLength={4000} value={form.general_advice} onChange={set('general_advice')} />
          </label>
        </section>

        {error && <p className="text-sm text-destructive">{error}</p>}
        {message && <p className="text-sm text-primary">{message}</p>}
        <div className="flex flex-wrap gap-3">
          <button onClick={save} disabled={busy} className="h-11 rounded-lg border border-border px-6 text-sm font-medium text-foreground disabled:opacity-50">
            {busy ? 'Saving...' : 'Save draft'}
          </button>
          <button onClick={issue} disabled={busy} className="h-11 flex-1 rounded-lg bg-primary px-6 font-medium text-primary-foreground disabled:opacity-50">
            {issued ? 'Issue corrected version' : 'Issue to parent'}
          </button>
        </div>
      </div>
    </div>
  )
}
