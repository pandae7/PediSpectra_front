'use client'
import { useParams } from 'next/navigation'
import { PrescriptionScreen } from '@/components/prescription/prescription-screen'

// Access is guarded by app/doctor/layout.tsx (signed-in, approved doctors only).
export default function DoctorPrescriptionPage() {
  const params = useParams()
  const consultId = params.consultId as string
  return <PrescriptionScreen consultId={consultId} backHref="/doctor/history" />
}
