'use client'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { ChevronDown, LogOut, Stethoscope } from 'lucide-react'
import { ApiError, errorMessage } from '@/lib/api/client'
import { logout } from '@/lib/api/doctor-api'
import { AVATAR_ICONS, childColor, childLabel, getParentMe, type ApiChild, type ApiParent } from '@/lib/api/parent-api'

const ACTIVE_CHILD_KEY = 'orp-active-child'

export interface PatientShellApi {
  parent: ApiParent
  activeChild: ApiChild | null
  setActiveChild: (id: string) => void
  reload: () => Promise<void>
}

export function ChildAvatar({ child, index, size = 36 }: { child: ApiChild; index: number; size?: number }) {
  const icon = child.avatar_icon ? AVATAR_ICONS[child.avatar_icon] : null
  return (
    <span
      className="flex shrink-0 items-center justify-center rounded-full font-semibold text-white"
      style={{ width: size, height: size, background: childColor(child, index), fontSize: size * 0.45 }}
      aria-hidden
    >
      {icon ?? childLabel(child).charAt(0).toUpperCase()}
    </span>
  )
}

function ChildSwitcher({ parent, active, onPick }: { parent: ApiParent; active: ApiChild | null; onPick: (id: string) => void }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [])
  if (!active) return null
  const idx = parent.children.findIndex((c) => c.id === active.id)
  return (
    <div ref={ref} className="relative">
      <button onClick={() => setOpen((o) => !o)} className="flex items-center gap-2 rounded-full border border-border py-1 pl-1 pr-3 text-sm text-foreground">
        <ChildAvatar child={active} index={idx} size={28} />
        <span className="max-w-[7rem] truncate">{childLabel(active)}</span>
        <ChevronDown className="h-4 w-4 text-muted-foreground" />
      </button>
      {open && (
        <div className="absolute right-0 z-20 mt-2 w-56 overflow-hidden rounded-xl border border-border bg-card shadow-lg">
          {parent.children.map((c, i) => (
            <button
              key={c.id}
              onClick={() => {
                onPick(c.id)
                setOpen(false)
              }}
              className={`flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm hover:bg-muted/40 ${c.id === active.id ? 'bg-muted/30' : ''}`}
            >
              <ChildAvatar child={c} index={i} size={26} />
              <span className="truncate text-foreground">{childLabel(c)}</span>
            </button>
          ))}
          <Link href="/patient/children/new" className="block border-t border-border px-3 py-2.5 text-sm text-primary hover:bg-muted/40" onClick={() => setOpen(false)}>
            + Add a child
          </Link>
        </div>
      )}
    </div>
  )
}

const NAV = [
  { href: '/patient/home', label: 'Home' },
  { href: '/patient/consultations', label: 'Consultations' },
  { href: '/doctors', label: 'Find a doctor' },
]

/**
 * Backend mode, parents only: loads the parent and their children, keeps the active child, and
 * sends people where they need to be (login, sign-up, or re-accepting changed terms).
 */
export function ApiPatientShell({
  children,
  allowWithoutConsent = false,
}: {
  children: (api: PatientShellApi) => ReactNode
  allowWithoutConsent?: boolean
}) {
  const router = useRouter()
  const pathname = usePathname()
  const [parent, setParent] = useState<ApiParent | null>(null)
  const [activeId, setActiveId] = useState<string | null>(null)
  const [error, setError] = useState('')

  const reload = useCallback(async () => {
    try {
      const p = await getParentMe()
      if (p.consents_needed.length > 0 && !allowWithoutConsent) {
        router.replace(`/patient/consent?next=${encodeURIComponent(pathname)}`)
        return
      }
      setParent(p)
      setError('')
      let saved: string | null = null
      try {
        saved = localStorage.getItem(ACTIVE_CHILD_KEY)
      } catch {}
      const valid = p.children.find((c) => c.id === saved)
      setActiveId(valid ? valid.id : p.children[0]?.id ?? null)
    } catch (e) {
      if (e instanceof ApiError && (e.status === 401 || e.code === 'forbidden')) {
        router.replace(`/login/patient?next=${encodeURIComponent(pathname)}`)
        return
      }
      if (e instanceof ApiError && e.code === 'parent_profile_missing') {
        router.replace('/patient/signup')
        return
      }
      setError(errorMessage(e))
    }
  }, [router, pathname, allowWithoutConsent])

  useEffect(() => {
    void reload()
  }, [reload])

  const setActiveChild = (id: string) => {
    setActiveId(id)
    try {
      localStorage.setItem(ACTIVE_CHILD_KEY, id)
    } catch {}
  }

  const signOut = async () => {
    await logout().catch(() => undefined)
    router.push('/')
  }

  if (!parent) {
    return (
      <div className="flex min-h-screen items-center justify-center px-4">
        {error ? <p className="text-destructive">{error}</p> : <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />}
      </div>
    )
  }
  const activeChild = parent.children.find((c) => c.id === activeId) ?? parent.children[0] ?? null

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link href="/patient/home" className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary">
              <Stethoscope className="h-5 w-5 text-primary-foreground" />
            </div>
            <span className="hidden text-lg font-bold text-foreground md:inline">
              One Roof <span className="text-primary">Pediatrics</span>
            </span>
          </Link>
          <nav className="hidden items-center gap-1 text-sm sm:flex">
            {NAV.map((n) => (
              <Link
                key={n.href}
                href={n.href}
                className={`rounded-lg px-3 py-2 ${pathname.startsWith(n.href) ? 'bg-primary/10 font-medium text-foreground' : 'text-muted-foreground hover:text-foreground'}`}
              >
                {n.label}
              </Link>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            <ChildSwitcher parent={parent} active={activeChild} onPick={setActiveChild} />
            <button onClick={signOut} aria-label="Logout" className="flex h-9 items-center gap-2 rounded-lg border border-border px-3 text-sm text-muted-foreground hover:text-foreground">
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
        <nav className="flex justify-around border-t border-border text-sm sm:hidden">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className={`flex-1 py-2.5 text-center ${pathname.startsWith(n.href) ? 'font-medium text-primary' : 'text-muted-foreground'}`}>
              {n.label}
            </Link>
          ))}
        </nav>
      </header>
      <main className="mx-auto max-w-5xl space-y-6 px-4 py-6 sm:px-6">{children({ parent, activeChild, setActiveChild, reload })}</main>
    </div>
  )
}
