'use client'
import { useParams } from 'next/navigation'
import { ConsultAccessGate } from '@/components/patient/consult-access-gate'
import { PrescriptionScreen } from '@/components/prescription/prescription-screen'

export default function PatientPrescriptionPage() {
  const params = useParams()
  const consultId = params.consultId as string
  return (
    <ConsultAccessGate>
      <PrescriptionScreen consultId={consultId} backHref={`/patient/post-consult/${consultId}`} />
    </ConsultAccessGate>
  )
}
