'use client'
import Link from 'next/link'
import { isApiMode } from '@/lib/api/client'
import { ApiDoctorProfile } from '@/components/doctor/api-doctor-profile'

/** Profile editing needs the backend; the localStorage demo has no editor. */
export default function DoctorProfilePage() {
  if (isApiMode()) return <ApiDoctorProfile />
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 px-4 text-center text-muted-foreground">
      <p>Profile editing is available when the site runs on the live backend.</p>
      <Link href="/doctor/dashboard" className="text-primary hover:underline">
        Back to dashboard
      </Link>
    </div>
  )
}