'use client'
import { isApiMode } from '@/lib/api/client'
import { ApiPatientComingSoon } from '@/components/patient/api-patient-pages'
import { useParams } from 'next/navigation'
import { ConsultAccessGate } from '@/components/patient/consult-access-gate'
import { PrescriptionScreen } from '@/components/prescription/prescription-screen'

function MockPatientPrescriptionPage() {
  const params = useParams()
  const consultId = params.consultId as string
  return (
    <ConsultAccessGate>
      <PrescriptionScreen consultId={consultId} backHref={`/patient/post-consult/${consultId}`} />
    </ConsultAccessGate>
  )
}

// Backend mode: not built on the live API yet.
export default function PatientPrescriptionPage() {
  return isApiMode() ? <ApiPatientComingSoon title="Prescription" /> : <MockPatientPrescriptionPage />
}
