'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { errorMessage } from '@/lib/api/client'
import { getLegalDocument } from '@/lib/api/doctor-api'
import { acceptConsent, PATIENT_TERMS_BOXES, PRIVACY_BOX } from '@/lib/api/parent-api'
import { ApiPatientShell } from '@/components/patient/api-patient-shell'

const TEXT: Record<string, string> = Object.fromEntries([
  [PRIVACY_BOX.code, PRIVACY_BOX.text],
  ...PATIENT_TERMS_BOXES.map((b) => [b.code, b.text]),
])

function nextPath(): string {
  try {
    const n = new URLSearchParams(window.location.search).get('next')
    if (n && n.startsWith('/') && !n.startsWith('//') && !n.startsWith('/patient/consent')) return n
  } catch {}
  return '/patient/home'
}

/** Shown at login when the privacy policy or the patient terms got a new version. */
function ConsentAgain({ needed }: { needed: { document: string; version: string; title: string; statements: string[] }[] }) {
  const router = useRouter()
  const [links, setLinks] = useState<Record<string, string>>({})
  const [ticked, setTicked] = useState<Record<string, boolean>>({})
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (needed.length === 0) {
      router.replace(nextPath())
      return
    }
    for (const n of needed) {
      getLegalDocument(n.document)
        .then((d) => setLinks((l) => ({ ...l, [n.document]: d.download_url })))
        .catch(() => undefined)
    }
  }, [needed, router])

  const keys = needed.flatMap((n) => n.statements.map((s) => `${n.document}:${s}`))
  const all = keys.every((k) => ticked[k])

  const accept = async () => {
    if (!all) return setError('Please tick every box to continue.')
    setBusy(true)
    setError('')
    try {
      for (const n of needed) await acceptConsent(n.document, n.version, n.statements)
      router.replace(nextPath())
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Our terms have changed</h1>
        <p className="mt-1 text-sm text-muted-foreground">Please read the updated documents and accept them to continue.</p>
      </div>
      {needed.map((n) => (
        <section key={n.document} className="space-y-3 rounded-2xl border border-border bg-card p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold text-foreground">{n.title}</h2>
            {links[n.document] && (
              <a href={links[n.document]} target="_blank" rel="noreferrer" className="text-sm text-primary hover:underline">
                Read the document
              </a>
            )}
          </div>
          {n.statements.map((s) => {
            const k = `${n.document}:${s}`
            return (
              <label key={k} className="flex cursor-pointer items-start gap-3 text-sm text-foreground">
                <input type="checkbox" className="mt-1 h-4 w-4 shrink-0" checked={!!ticked[k]} onChange={(e) => setTicked((t) => ({ ...t, [k]: e.target.checked }))} />
                <span>{TEXT[s] ?? s}</span>
              </label>
            )
          })}
        </section>
      ))}
      <div className="flex flex-wrap gap-3">
        <button onClick={() => setTicked(Object.fromEntries(keys.map((k) => [k, !all])))} className="h-11 rounded-lg border border-border px-5 text-sm text-foreground">
          {all ? 'Clear all' : 'Agree to all'}
        </button>
        <button onClick={accept} disabled={busy} className="h-11 flex-1 rounded-lg bg-primary font-medium text-primary-foreground disabled:opacity-50">
          {busy ? 'Saving...' : 'Accept and continue'}
        </button>
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}
    </div>
  )
}

export function ApiPatientConsent() {
  return <ApiPatientShell allowWithoutConsent>{({ parent }) => <ConsentAgain needed={parent.consents_needed} />}</ApiPatientShell>
}
