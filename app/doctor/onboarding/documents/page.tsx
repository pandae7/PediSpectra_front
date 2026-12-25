'use client'
import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { isApiMode } from '@/lib/api/client'
import { ApiDoctorDocumentsStep } from '@/components/doctor/api-doctor-documents-step'

// In the localStorage demo, documents are a step inside /doctor/onboarding.
function MockRedirect() {
  const router = useRouter()
  useEffect(() => {
    router.replace('/doctor/onboarding')
  }, [router])
  return null
}

export default function DoctorDocumentsPage() {
  return isApiMode() ? <ApiDoctorDocumentsStep /> : <MockRedirect />
}
