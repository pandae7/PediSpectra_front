'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, Download, Info } from 'lucide-react'
import { getConsultations, getDoctors, initializeMockData, type Consultation, type DoctorProfile } from '@/lib/mock-data'
import { getPatients, type Child, type PatientProfile } from '@/lib/patient-data'
import { formatAge, parseISODate } from '@/lib/child-age'
import { getPrescription, type Prescription } from '@/lib/prescription'
import { PrescriptionDocument, type PrescriptionHeaderInfo } from './prescription-document'

function fmtDate(iso: string | undefined): string {
  if (!iso) return ''
  const d = parseISODate(iso.slice(0, 10))
  return d ? d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : iso
}

function latest(child: Child | undefined, key: 'weightKg' | 'heightCm'): string {
  const m = (child?.measurements ?? [])
    .filter((x) => x[key] !== undefined)
    .sort((a, b) => b.date.localeCompare(a.date))[0]
  return m?.[key] !== undefined ? String(m[key]) : ''
}

// Finds the child's profile for a consultation. Newer bookings carry childId; older seeded ones
// are matched by parent and child name, and may not match anything (the form then prints blanks).
function findPatient(consult: Consultation): { patient?: PatientProfile; child?: Child } {
  const patients = getPatients()
  if (consult.childId) {
    for (const p of patients) {
      const child = p.children.find((c) => c.id === consult.childId)
      if (child) return { patient: p, child }
    }
  }
  const norm = (s: string) => s.trim().toLowerCase()
  for (const p of patients) {
    if (norm(p.parentName) !== norm(consult.patientName)) continue
    const child = p.children.find((c) => norm(c.name) === norm(consult.childName))
    if (child) return { patient: p, child }
  }
  return {}
}

function buildInfo(consult: Consultation, doctor: DoctorProfile, rx: Prescription): PrescriptionHeaderInfo {
  const { patient, child } = findPatient(consult)
  const idSource = child?.id ?? consult.id
  return {
    childName: child?.name ?? consult.childName,
    regNo: 'ORP-' + idSource.replace(/[^a-z0-9]/gi, '').slice(-6).toUpperCase(),
    dob: child?.dob ? fmtDate(child.dob) : '',
    age: child ? formatAge(child) : '',
    gender: child?.sex ?? '',
    consultDate: fmtDate(consult.date),
    weightKg: latest(child, 'weightKg'),
    heightCm: latest(child, 'heightCm'),
    parentName: patient?.parentName ?? consult.patientName,
    phone: patient?.phone ?? patient?.email ?? '',
    address: patient?.city ?? '',
    allergies: rx.allergies,
    doctorName: doctor.name,
    councilRegNo: doctor.verification?.registrationNumber ?? '',
  }
}

export function PrescriptionScreen({ consultId, backHref }: { consultId: string; backHref: string }) {
  const [state, setState] = useState<
    | { status: 'loading' }
    | { status: 'missing' }
    | { status: 'ready'; rx: Prescription; info: PrescriptionHeaderInfo }
  >({ status: 'loading' })

  useEffect(() => {
    initializeMockData()
    const consult = getConsultations().find((c) => c.id === consultId)
    const doctor = consult ? getDoctors().find((d) => d.id === consult.doctorId) : undefined
    if (!consult || !doctor) {
      setState({ status: 'missing' })
      return
    }
    const rx = getPrescription(consult)
    const info = buildInfo(consult, doctor, rx)
    setState({ status: 'ready', rx, info })
  }, [consultId])

  // The browser uses the page title as the default file name when saving as PDF.
  useEffect(() => {
    if (state.status !== 'ready') return
    const previous = document.title
    document.title = `Prescription - ${state.info.childName} - ${state.info.consultDate}`.replace(/[\\/:*?"<>|]/g, '')
    return () => {
      document.title = previous
    }
  }, [state])

  if (state.status === 'loading') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    )
  }
  if (state.status === 'missing') {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-background px-4 text-center">
        <p className="text-foreground">We could not find this prescription.</p>
        <Link href={backHref} className="text-sm text-primary hover:underline">Go back</Link>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-muted/30 px-3 py-6 print:bg-white print:p-0">
      <div className="mx-auto mb-4 flex max-w-[210mm] flex-col gap-3 print:hidden">
        <div className="flex items-center justify-between gap-3">
          <Link href={backHref} className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" /> Back
          </Link>
          <button
            onClick={() => window.print()}
            className="flex h-10 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:opacity-90"
          >
            <Download className="h-4 w-4" /> Download PDF
          </button>
        </div>
        <p className="flex items-start gap-2 rounded-lg border border-border bg-card px-3 py-2 text-xs text-muted-foreground">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
          <span>
            In the print window, choose <strong>Save as PDF</strong> as the destination. For the best result use Chrome or Edge,
            set Margins to Default and turn on Background graphics.
            {state.rx.isDemoSample && ' This is a demo sample prescription.'}
          </span>
        </p>
      </div>
      <div className="mx-auto max-w-[210mm] shadow-lg print:shadow-none">
        <PrescriptionDocument rx={state.rx} info={state.info} />
      </div>
    </div>
  )
}
