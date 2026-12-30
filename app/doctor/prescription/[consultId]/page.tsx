'use client'
import { isApiMode } from '@/lib/api/client'
import { ApiPrescriptionView } from '@/components/prescription/api-prescription'
import { useParams } from 'next/navigation'
import { PrescriptionScreen } from '@/components/prescription/prescription-screen'

// Access is guarded by app/doctor/layout.tsx (signed-in, approved doctors only).
function MockDoctorPrescriptionPage() {
  const params = useParams()
  const consultId = params.consultId as string
  return <PrescriptionScreen consultId={consultId} backHref="/doctor/history" />
}

function ApiRoute() {
  const { consultId } = useParams<{ consultId: string }>()
  return <ApiPrescriptionView appointmentId={consultId} role="doctor" backHref={`/doctor/post-consult/${consultId}`} />
}

export default function DoctorPrescriptionPage() {
  return isApiMode() ? <ApiRoute /> : <MockDoctorPrescriptionPage />
}
