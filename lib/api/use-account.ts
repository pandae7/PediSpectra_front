'use client'
/**
 * Who is signed in, for the shared headers (landing page and Navbar).
 * Backend mode: the parent behind the stored login token. Demo mode: the localStorage patient.
 */
import { useEffect, useState } from 'react'
import { usePatient } from '@/lib/patient-context'
import { getToken, isApiMode } from './client'
import { logout as apiLogout } from './doctor-api'
import { childLabel, getParentMe } from './parent-api'

export interface Account {
  api: boolean
  name: string | null // parent's name when signed in
  hubLabel: string
  profileHref: string
  signOut: () => void
}

export function useAccount(): Account {
  const { currentPatient, activeChild, logout } = usePatient()
  const api = isApiMode()
  const [parent, setParent] = useState<{ name: string; child: string | null } | null>(null)

  useEffect(() => {
    if (!api || !getToken()) return
    getParentMe()
      .then((p) => {
        let saved: string | null = null
        try {
          saved = localStorage.getItem('orp-active-child')
        } catch {}
        const child = p.children.find((c) => c.id === saved) ?? p.children[0]
        setParent({ name: p.full_name, child: child ? childLabel(child) : null })
      })
      .catch(() => setParent(null)) // not a parent session (signed out, or a doctor account)
  }, [api])

  if (api) {
    return {
      api,
      name: parent?.name ?? null,
      hubLabel: parent?.child ? `${parent.child}'s Hub` : 'My Hub',
      profileHref: '/patient/home',
      signOut: () => {
        void apiLogout()
        setParent(null)
      },
    }
  }
  return {
    api,
    name: currentPatient?.parentName ?? null,
    hubLabel: activeChild ? `${activeChild.name}'s Hub` : 'My Hub',
    profileHref: '/patient/profile',
    signOut: logout,
  }
}
