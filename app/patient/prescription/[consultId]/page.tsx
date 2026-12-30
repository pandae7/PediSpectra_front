'use client'
import { isApiMode } from '@/lib/api/client'
import { ApiPrescriptionView } from '@/components/prescription/api-prescription'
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

function ApiRoute() {
  const { consultId } = useParams<{ consultId: string }>()
  return <ApiPrescriptionView appointmentId={consultId} role="parent" backHref="/patient/consultations" />
}

// Backend mode: the issued prescription from the live API.
export default function PatientPrescriptionPage() {
  return isApiMode() ? <ApiRoute /> : <MockPatientPrescriptionPage />
}
