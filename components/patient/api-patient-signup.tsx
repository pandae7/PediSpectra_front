'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ApiError, errorMessage } from '@/lib/api/client'
import { getLegalDocument, type ApiLegalDocument } from '@/lib/api/doctor-api'
import { addChild, PATIENT_TERMS_BOXES, PRIVACY_BOX, signUpParent, type ChildBody } from '@/lib/api/parent-api'
import { ChildFields, childBody, EMPTY_CHILD, inputCls, type ChildDraft } from '@/components/patient/api-child-fields'

const ALL_CODES = [PRIVACY_BOX.code, ...PATIENT_TERMS_BOXES.map((b) => b.code)]
const MAX_CHILDREN = 10

/** First visit after the email code: parent details, all consents, and the first child. */
export function ApiPatientSignup() {
  const router = useRouter()
  const [privacy, setPrivacy] = useState<ApiLegalDocument | null>(null)
  const [terms, setTerms] = useState<ApiLegalDocument | null>(null)
  const [disclaimer, setDisclaimer] = useState<ApiLegalDocument | null>(null)
  const [refund, setRefund] = useState<ApiLegalDocument | null>(null)
  const [name, setName] = useState('')
  const [city, setCity] = useState('')
  const [phone, setPhone] = useState('')
  const [kids, setKids] = useState<ChildDraft[]>([EMPTY_CHILD])
  const [ticked, setTicked] = useState<Record<string, boolean>>({})
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    getLegalDocument('privacy_policy').then(setPrivacy).catch(() => undefined)
    getLegalDocument('patient_terms').then(setTerms).catch(() => undefined)
    getLegalDocument('patient_disclaimer').then(setDisclaimer).catch(() => undefined)
    getLegalDocument('refund_policy').then(setRefund).catch(() => undefined)
  }, [])

  const allTicked = ALL_CODES.every((c) => ticked[c])
  const tickAll = () => setTicked(Object.fromEntries(ALL_CODES.map((c) => [c, !allTicked])))

  const submit = async () => {
    setError('')
    if (name.trim().length < 2) return setError('Enter your name.')
    const bodies: ChildBody[] = []
    for (let i = 0; i < kids.length; i++) {
      const r = childBody(kids[i])
      if ('error' in r) return setError(kids.length > 1 ? `Child ${i + 1}: ${r.error}` : r.error)
      bodies.push(r.body)
    }
    if (!allTicked) return setError('Please tick every box to continue.')
    if (!privacy || !terms) return setError('The terms could not be loaded. Refresh the page and try again.')
    setBusy(true)
    try {
      await signUpParent({
        full_name: name.trim(),
        city: city.trim() || undefined,
        phone: phone.trim() || undefined,
        consent: { version: privacy.version, statements: [PRIVACY_BOX.code] },
        terms_consent: { version: terms.version, statements: PATIENT_TERMS_BOXES.map((b) => b.code) },
      })
      let failed = 0
      for (const b of bodies) {
        try {
          await addChild(b)
        } catch {
          failed += 1 // the account exists; this child can be added again from the home page
        }
      }
      if (failed) window.alert(`${failed} child profile(s) could not be saved. Please add them again from your home page.`)
      router.replace('/patient/home')
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) {
        router.replace('/login/patient')
        return
      }
      if (e instanceof ApiError && e.code === 'already_registered') {
        router.replace('/patient/home')
        return
      }
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  const box = (code: string, text: string) => (
    <label key={code} className="flex cursor-pointer items-start gap-3 text-sm text-foreground">
      <input
        type="checkbox"
        className="mt-1 h-4 w-4 shrink-0 accent-[var(--primary)]"
        checked={!!ticked[code]}
        onChange={(e) => setTicked((t) => ({ ...t, [code]: e.target.checked }))}
      />
      <span>{text}</span>
    </label>
  )

  return (
    <div className="min-h-screen bg-background px-4 py-8">
      <div className="mx-auto max-w-2xl space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Create your family account</h1>
          <p className="mt-1 text-sm text-muted-foreground">Tell us about you and your children. You can add more children later too.</p>
        </div>

        <section className="space-y-4 rounded-2xl border border-border bg-card p-6">
          <h2 className="font-semibold text-foreground">About you</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-sm font-medium text-foreground">Your name</label>
              <input className={inputCls} maxLength={100} value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-foreground">City (optional)</label>
              <input className={inputCls} maxLength={80} value={city} onChange={(e) => setCity(e.target.value)} />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-foreground">Mobile (optional)</label>
              <input className={inputCls} inputMode="tel" maxLength={16} value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="98450 12345" />
              <p className="mt-1 text-xs text-muted-foreground">For WhatsApp alerts once they start.</p>
            </div>
          </div>
        </section>

        {kids.map((k, i) => (
          <section key={i} className="space-y-4 rounded-2xl border border-border bg-card p-6">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold text-foreground">{kids.length > 1 ? `Child ${i + 1}` : 'Your child'}</h2>
              {kids.length > 1 && (
                <button onClick={() => setKids((all) => all.filter((_, j) => j !== i))} className="text-sm text-destructive hover:underline">
                  Remove
                </button>
              )}
            </div>
            <ChildFields value={k} onChange={(d) => setKids((all) => all.map((x, j) => (j === i ? d : x)))} />
          </section>
        ))}
        {kids.length < MAX_CHILDREN && (
          <button
            onClick={() => setKids((all) => [...all, EMPTY_CHILD])}
            className="h-11 w-full rounded-lg border border-dashed border-border text-sm text-primary hover:bg-muted/30"
          >
            + Add another child
          </button>
        )}

        <section className="space-y-3 rounded-2xl border border-border bg-card p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold text-foreground">Consent</h2>
            <button onClick={tickAll} className="text-sm text-primary hover:underline">
              {allTicked ? 'Clear all' : 'Agree to all'}
            </button>
          </div>
          <p className="text-sm text-muted-foreground">
            Please read these before you agree. They cover all your children and every consultation, and we will ask
            again only if they change.
          </p>
          <ul className="grid gap-1 text-sm sm:grid-cols-2">
            <li>
              <Link href="/privacy" target="_blank" className="text-primary hover:underline">
                Privacy Policy
              </Link>
            </li>
            {[
              { doc: terms, label: 'Patient Terms and Consent' },
              { doc: disclaimer, label: 'Patient Disclaimer' },
              { doc: refund, label: 'Cancellation and Refund Policy' },
            ].map(({ doc, label }) => (
              <li key={label}>
                {doc ? (
                  <a href={doc.download_url} target="_blank" rel="noreferrer" className="text-primary hover:underline">
                    {label}
                  </a>
                ) : (
                  <span className="text-muted-foreground">{label}</span>
                )}
              </li>
            ))}
          </ul>
          {box(PRIVACY_BOX.code, PRIVACY_BOX.text)}
          {PATIENT_TERMS_BOXES.map((b) => box(b.code, b.text))}
        </section>

        {error && <p className="text-sm text-destructive">{error}</p>}
        <button onClick={submit} disabled={busy} className="h-12 w-full rounded-lg bg-primary font-medium text-primary-foreground disabled:opacity-50">
          {busy ? 'Creating your account...' : 'Create account'}
        </button>
      </div>
    </div>
  )
}
