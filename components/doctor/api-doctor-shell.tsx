'use client'
import { useCallback, useEffect, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { LogOut, Stethoscope } from 'lucide-react'
import { ApiError, errorMessage } from '@/lib/api/client'
import { getDoctorMe, logout, type ApiDoctorMe } from '@/lib/api/doctor-api'

export interface DoctorShellApi {
  me: ApiDoctorMe
  setMe: (me: ApiDoctorMe) => void
  reload: () => Promise<void>
}

const NAV = [
  { href: '/doctor/dashboard', label: 'Dashboard' },
  { href: '/doctor/availability', label: 'Availability' },
  { href: '/doctor/history', label: 'History' },
  { href: '/doctor/profile', label: 'My profile' },
]

/**
 * Backend mode, approved doctors only: loads the doctor's own record and draws the portal header.
 * Anyone not approved is sent to the wait room; signed-out visitors go to the doctor login.
 */
export function ApiDoctorShell({ children }: { children: (api: DoctorShellApi) => ReactNode }) {
  const router = useRouter()
  const pathname = usePathname()
  const [me, setMe] = useState<ApiDoctorMe | null>(null)
  const [error, setError] = useState('')

  const reload = useCallback(async () => {
    try {
      const d = await getDoctorMe()
      if (d.verification_status !== 'approved') {
        router.replace('/doctor/waiting-room')
        return
      }
      setMe(d)
      setError('')
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) {
        router.replace('/login/doctor')
        return
      }
      if (e instanceof ApiError && e.code === 'doctor_profile_missing') {
        router.replace('/doctor/onboarding')
        return
      }
      setError(errorMessage(e))
    }
  }, [router])

  useEffect(() => {
    void reload()
  }, [reload])

  const signOut = async () => {
    await logout().catch(() => undefined)
    router.push('/')
  }

  if (!me) {
    return (
      <div className="flex min-h-screen items-center justify-center px-4">
        {error ? (
          <p className="text-destructive">{error}</p>
        ) : (
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        )}
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link href="/doctor/dashboard" className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary">
              <Stethoscope className="h-5 w-5 text-primary-foreground" />
            </div>
            <span className="hidden text-lg font-bold text-foreground sm:inline">
              One Roof <span className="text-primary">Pediatrics</span>
            </span>
          </Link>
          <nav className="flex items-center gap-1 text-sm">
            {NAV.map((n) => (
              <Link
                key={n.href}
                href={n.href}
                className={`rounded-lg px-3 py-2 ${
                  pathname.startsWith(n.href)
                    ? 'bg-primary/10 font-medium text-foreground'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {n.label}
              </Link>
            ))}
            <button
              onClick={signOut}
              className="ml-2 flex h-9 items-center gap-2 rounded-lg border border-border px-3 text-muted-foreground hover:text-foreground"
            >
              <LogOut className="h-4 w-4" /> <span className="hidden sm:inline">Logout</span>
            </button>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">{children({ me, setMe, reload })}</main>
    </div>
  )
}
