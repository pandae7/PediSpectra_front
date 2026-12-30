'use client'
import { isApiMode } from '@/lib/api/client'
import { ApiPrescriptionEditor } from '@/components/prescription/api-prescription'

import { useState, useEffect } from 'react'
import { useRouter, useParams } from 'next/navigation'
import { ArrowLeft, CheckCircle, FileText, Plus, Trash2, Upload } from 'lucide-react'
import { useDoctor } from '@/lib/doctor-context'
import { getStoredPrescription, savePrescription, type Prescription, type PrescriptionMedicine } from '@/lib/prescription'

// Notes the doctor typed in the consult room during the call.
interface DoctorNotes {
  chiefComplaints: string
  historyOfPresentIllness: string
  diagnosis: string
  treatmentPlan: string
  followUp: string
  summary: string
}

const EMPTY_MED: PrescriptionMedicine = { medicine: '', dosage: '', frequency: '', duration: '', meal: '', instructions: '' }

const inputCls =
  'w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20'

function Label({ children, required }: { children: React.ReactNode; required?: boolean }) {
  return (
    <label className="mb-1.5 block text-sm font-medium text-foreground">
      {children} {required && <span className="text-destructive">*</span>}
    </label>
  )
}

function compileRemarks(f: FormState, meds: PrescriptionMedicine[]): string {
  const medLines = meds.map((m, i) =>
    `${i + 1}. ${[m.medicine, m.dosage, m.frequency, m.duration, m.meal && `${m.meal} food`, m.instructions].filter(Boolean).join(' | ')}`,
  )
  return [
    f.chiefComplaint && `Chief Complaint:\n${f.chiefComplaint}`,
    f.hopi && `History of Present Illness:\n${f.hopi}`,
    f.examFindings && `Examination Findings:\n${f.examFindings}`,
    f.assessment && `Assessment:\n${f.assessment}`,
    medLines.length > 0 && `Medication:\n${medLines.join('\n')}`,
    f.generalAdvice && `General Advice and Follow-up:\n${f.generalAdvice}`,
  ]
    .filter(Boolean)
    .join('\n\n')
}

interface FormState {
  chiefComplaint: string
  hopi: string
  examFindings: string
  assessment: string
  generalAdvice: string
  allergies: string
  mode: Prescription['mode']
}

const EMPTY_FORM: FormState = {
  chiefComplaint: '',
  hopi: '',
  examFindings: '',
  assessment: '',
  generalAdvice: '',
  allergies: '',
  mode: 'video',
}

function MockDoctorPostConsultPage() {
  const router = useRouter()
  const params = useParams()
  const consultId = params.consultId as string
  const { currentDoctor, consultations, completeConsultation, isLoading } = useDoctor()

  const [form, setForm] = useState<FormState>(EMPTY_FORM)
  const [meds, setMeds] = useState<PrescriptionMedicine[]>([{ ...EMPTY_MED }])
  const [fileName, setFileName] = useState('')
  const [submitted, setSubmitted] = useState(false)

  const consult = consultations.find((c) => c.id === consultId)

  useEffect(() => {
    if (!isLoading && !currentDoctor) router.push('/login/doctor')
  }, [currentDoctor, isLoading, router])

  // Pre-fill: an earlier saved prescription wins, otherwise the notes typed in the consult room.
  useEffect(() => {
    const stored = getStoredPrescription(consultId)
    if (stored && !stored.isDemoSample) {
      setForm({
        chiefComplaint: stored.chiefComplaint,
        hopi: stored.hopi,
        examFindings: stored.examFindings,
        assessment: stored.assessment,
        generalAdvice: stored.generalAdvice,
        allergies: stored.allergies,
        mode: stored.mode,
      })
      setMeds(stored.medicines.length > 0 ? stored.medicines : [{ ...EMPTY_MED }])
      return
    }
    try {
      const saved = localStorage.getItem(`pedispectra-notes-${consultId}`)
      if (saved) {
        const n: DoctorNotes = JSON.parse(saved)
        setForm((f) => ({
          ...f,
          chiefComplaint: n.chiefComplaints ?? '',
          hopi: n.historyOfPresentIllness ?? '',
          assessment: n.diagnosis ?? '',
          generalAdvice: [n.treatmentPlan, n.followUp].filter(Boolean).join('\n'),
        }))
      }
    } catch {}
  }, [consultId])

  if (isLoading || !currentDoctor) return null

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => setForm((f) => ({ ...f, [key]: value }))
  const setMed = (i: number, patch: Partial<PrescriptionMedicine>) =>
    setMeds((rows) => rows.map((m, idx) => (idx === i ? { ...m, ...patch } : m)))
  const addMed = () => setMeds((rows) => [...rows, { ...EMPTY_MED }])
  const removeMed = (i: number) =>
    setMeds((rows) => (rows.length === 1 ? [{ ...EMPTY_MED }] : rows.filter((_, idx) => idx !== i)))

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) setFileName(file.name)
  }

  const canSubmit = form.assessment.trim().length > 0

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!canSubmit) return

    const cleanMeds = meds
      .map((m) => ({
        medicine: m.medicine.trim(),
        dosage: m.dosage.trim(),
        frequency: m.frequency.trim(),
        duration: m.duration.trim(),
        meal: m.meal,
        instructions: m.instructions.trim(),
      }))
      .filter((m) => m.medicine.length > 0)

    savePrescription({
      consultId,
      chiefComplaint: form.chiefComplaint.trim(),
      hopi: form.hopi.trim(),
      examFindings: form.examFindings.trim(),
      assessment: form.assessment.trim(),
      medicines: cleanMeds,
      generalAdvice: form.generalAdvice.trim(),
      mode: form.mode,
      allergies: form.allergies.trim(),
      issuedAt: new Date().toISOString(),
    })
    completeConsultation(consultId, compileRemarks(form, cleanMeds) || form.assessment.trim())
    setSubmitted(true)
  }

  if (submitted) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-4">
        <div className="text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-primary/15">
            <CheckCircle className="h-8 w-8 text-primary" />
          </div>
          <h2 className="text-xl font-bold text-foreground">Consultation Complete</h2>
          <p className="mt-2 text-muted-foreground">Prescription saved and shared with the patient.</p>
          <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
            <a
              href={`/doctor/prescription/${consultId}`}
              className="rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground hover:opacity-90"
            >
              View prescription (PDF)
            </a>
            <a
              href="/doctor/dashboard"
              className="rounded-lg border border-border px-5 py-2.5 text-sm font-medium text-foreground hover:bg-muted"
            >
              Back to dashboard
            </a>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-3xl">
        <button
          onClick={() => router.push('/doctor/dashboard')}
          className="mb-6 flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Dashboard
        </button>

        <div className="rounded-2xl border border-border bg-card p-6 sm:p-8">
          <div className="mb-6">
            <h1 className="text-xl font-bold text-foreground">Post-Consultation Report and Prescription</h1>
            {consult && (
              <p className="mt-1 text-sm text-muted-foreground">
                Patient: {consult.childName} ({consult.patientName}) · {consult.subspeciality}
              </p>
            )}
            <p className="mt-2 text-xs text-muted-foreground">
              Notes from the consult room are pre-filled. What you enter here becomes the prescription the parent can download.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label>Drug allergies</Label>
                <input
                  value={form.allergies}
                  onChange={(e) => set('allergies', e.target.value)}
                  maxLength={200}
                  placeholder="e.g. Penicillin, or None known"
                  className={inputCls}
                />
              </div>
              <div>
                <Label>Consultation mode</Label>
                <select value={form.mode} onChange={(e) => set('mode', e.target.value as Prescription['mode'])} className={inputCls}>
                  <option value="video">Video</option>
                  <option value="audio">Audio</option>
                  <option value="text">Text</option>
                </select>
              </div>
            </div>

            <div>
              <Label>Chief complaint</Label>
              <textarea value={form.chiefComplaint} onChange={(e) => set('chiefComplaint', e.target.value)} maxLength={1000} rows={2} className={inputCls} />
            </div>
            <div>
              <Label>History of present illness (HOPI)</Label>
              <textarea value={form.hopi} onChange={(e) => set('hopi', e.target.value)} maxLength={3000} rows={4} className={inputCls} />
            </div>
            <div>
              <Label>Relevant examination findings</Label>
              <textarea value={form.examFindings} onChange={(e) => set('examFindings', e.target.value)} maxLength={2000} rows={3} className={inputCls} />
            </div>
            <div>
              <Label required>Assessment</Label>
              <textarea value={form.assessment} onChange={(e) => set('assessment', e.target.value)} maxLength={1000} rows={2} className={inputCls} />
            </div>

            {/* Medication */}
            <div>
              <div className="mb-2 flex items-center justify-between">
                <h2 className="text-sm font-semibold text-foreground">Medication (Rx)</h2>
                <button
                  type="button"
                  onClick={addMed}
                  className="flex items-center gap-1 rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-foreground hover:bg-muted"
                >
                  <Plus className="h-3.5 w-3.5" /> Add medicine
                </button>
              </div>
              <div className="space-y-3">
                {meds.map((m, i) => (
                  <div key={i} className="rounded-xl border border-border bg-background p-3">
                    <div className="mb-2 flex items-center justify-between">
                      <span className="text-xs font-semibold text-muted-foreground">Medicine {i + 1}</span>
                      <button
                        type="button"
                        onClick={() => removeMed(i)}
                        aria-label={`Remove medicine ${i + 1}`}
                        className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-destructive"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="grid gap-2 sm:grid-cols-6">
                      <div className="sm:col-span-6">
                        <input
                          value={m.medicine}
                          onChange={(e) => setMed(i, { medicine: e.target.value })}
                          maxLength={150}
                          placeholder="Medicine, generic name and strength (e.g. Paracetamol 250 mg/5 mL syrup)"
                          className={inputCls}
                          aria-label="Medicine (generic name)"
                        />
                      </div>
                      <input
                        value={m.dosage}
                        onChange={(e) => setMed(i, { dosage: e.target.value })}
                        maxLength={60}
                        placeholder="Dosage (5 mL)"
                        className={inputCls + ' sm:col-span-2'}
                        aria-label="Dosage"
                      />
                      <input
                        value={m.frequency}
                        onChange={(e) => setMed(i, { frequency: e.target.value })}
                        maxLength={60}
                        placeholder="Frequency (twice a day)"
                        className={inputCls + ' sm:col-span-2'}
                        aria-label="Frequency"
                      />
                      <input
                        value={m.duration}
                        onChange={(e) => setMed(i, { duration: e.target.value })}
                        maxLength={40}
                        placeholder="Duration (5 days)"
                        className={inputCls + ' sm:col-span-1'}
                        aria-label="Duration"
                      />
                      <select
                        value={m.meal}
                        onChange={(e) => setMed(i, { meal: e.target.value as PrescriptionMedicine['meal'] })}
                        className={inputCls + ' sm:col-span-1'}
                        aria-label="Meal"
                      >
                        <option value="">Meal</option>
                        <option value="before">Before</option>
                        <option value="after">After</option>
                      </select>
                      <input
                        value={m.instructions}
                        onChange={(e) => setMed(i, { instructions: e.target.value })}
                        maxLength={200}
                        placeholder="Instructions (free text)"
                        className={inputCls + ' sm:col-span-6'}
                        aria-label="Instructions"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <Label>General advice and follow-up</Label>
              <textarea
                value={form.generalAdvice}
                onChange={(e) => set('generalAdvice', e.target.value)}
                maxLength={3000}
                rows={4}
                placeholder="One point per line: diet, warning signs, when to review"
                className={inputCls}
              />
            </div>

            {/* File upload */}
            <div>
              <Label>Attach an existing prescription (optional)</Label>
              <div className="flex items-center gap-3">
                <label className="flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-border px-4 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground">
                  <Upload className="h-4 w-4" />
                  Choose File
                  <input type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={handleFileSelect} className="hidden" />
                </label>
                {fileName && (
                  <div className="flex items-center gap-2 text-sm text-foreground">
                    <FileText className="h-4 w-4 text-primary" />
                    {fileName}
                  </div>
                )}
              </div>
              <p className="mt-1 text-xs text-muted-foreground">PDF, JPG, or PNG up to 10 MB</p>
            </div>

            <button
              type="submit"
              disabled={!canSubmit}
              className="h-12 w-full rounded-xl bg-primary font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              Issue Prescription & Complete Consultation
            </button>
            {!canSubmit && <p className="text-center text-xs text-muted-foreground">Enter the assessment to continue.</p>}
          </form>
        </div>
      </div>
    </div>
  )
}

function ApiRoute() {
  const { consultId } = useParams<{ consultId: string }>()
  return <ApiPrescriptionEditor appointmentId={consultId} />
}

export default function DoctorPostConsultPage() {
  return isApiMode() ? <ApiRoute /> : <MockDoctorPostConsultPage />
}
