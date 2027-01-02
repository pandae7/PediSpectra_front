'use client'
import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { FileText, HeartHandshake, Stethoscope } from 'lucide-react'
import { ApiError, errorMessage } from '@/lib/api/client'
import {
  forKind,
  getLegalDocument,
  getMe,
  getReference,
  registerDoctor,
  type ApiReference,
  type PractitionerKind,
  type PractitionerTitle,
} from '@/lib/api/doctor-api'

const inputCls =
  'h-11 w-full rounded-lg border border-border bg-background px-3 text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20'

// Wording follows section 13 of the Doctor Consent, Terms of Engagement and Confidentiality
// Agreement. Keys are the backend statement codes.
const DOCTOR_LABELS: Record<string, string> = {
  info_accurate: 'I confirm all submitted qualifications, registration details, and documents are accurate and authentic.',
  registration_active:
    'I hold active NMC/State Medical Council registration and will report changes within 24 hours.',
  insurance_valid:
    'I maintain valid teleconsultation professional indemnity insurance and will renew before expiry.',
  compliance:
    'I will comply with the Telemedicine Practice Guidelines (2020), NMC ethics, DPDPA (2023) / DPDP Rules (2025), and One Roof SOPs.',
  confidentiality_terms:
    'I accept the confidentiality, breach-reporting, retention carve-out, and non-solicitation terms in Section 8.',
  terms_read: 'I have read and agree to these Terms of Engagement and have received a copy for my records.',
}

// Wording follows section 12 of the Allied Health Professional Consent, Terms of Engagement and
// Confidentiality Agreement.
const ALLIED_LABELS: Record<string, string> = {
  info_accurate: 'I confirm all submitted qualifications, registration details, and documents are accurate and authentic.',
  registration_active:
    'I hold the active registration or certification required for my profession under Section 2 and will report changes within 24 hours.',
  scope_of_practice:
    'I will not prescribe, change or stop medicines, will work only within my training and registration, and will not use the title "Dr" on the Platform.',
  safeguarding:
    'I will follow the adolescent confidentiality, risk of harm and abuse-reporting requirements in Sections 4 and 7.',
  compliance:
    'I will comply with the laws and professional codes that apply to my profession, DPDPA (2023) / DPDP Rules (2025), and One Roof SOPs.',
  confidentiality_terms:
    'I accept the confidentiality, breach-reporting, retention carve-out, and non-solicitation terms in Section 7.',
  terms_read: 'I have read and agree to these Terms of Engagement and have received a copy for my records.',
}

const AGREEMENT = {
  doctor: {
    code: 'doctor_agreement',
    title: 'Doctor Consent, Terms of Engagement and Confidentiality Agreement (PDF)',
  },
  allied_health: {
    code: 'allied_health_agreement',
    title: 'Allied Health Professional Consent, Terms of Engagement and Confidentiality Agreement (PDF)',
  },
} as const

const TITLES: { value: PractitionerTitle; label: string }[] = [
  { value: 'ms', label: 'Ms' },
  { value: 'mrs', label: 'Mrs' },
  { value: 'mr', label: 'Mr' },
]

const EMPTY_FORM = {
  title: '' as PractitionerTitle | '',
  full_name: '',
  profession: '',
  subspeciality: '',
  years_experience: '',
  pg_college: '',
  working_hospital: '',
  city: '',
  languages: '',
  phone: '',
  council_code: '',
  registration_number: '',
  registration_year: '',
}

function Field({ label, required, hint, children }: { label: string; required?: boolean; hint?: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="mb-1.5 block text-sm font-medium text-foreground">
        {label} {required && <span className="text-destructive">*</span>}
      </label>
      {children}
      {hint && <p className="mt-1 text-[11px] text-muted-foreground">{hint}</p>}
    </div>
  )
}

function RoleCard({
  active,
  onClick,
  icon,
  title,
  text,
}: {
  active: boolean
  onClick: () => void
  icon: React.ReactNode
  title: string
  text: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`rounded-xl border p-4 text-left transition-colors ${
        active ? 'border-primary bg-primary/10 ring-1 ring-primary' : 'border-border bg-background hover:border-primary/50'
      }`}
    >
      <span className="mb-1 flex items-center gap-2 font-semibold text-foreground">
        {icon}
        {title}
      </span>
      <span className="block text-xs text-muted-foreground">{text}</span>
    </button>
  )
}

/** Practitioner registration against the backend: doctors and allied health professionals.
 * Documents are uploaded afterwards on the documents step. */
export function ApiDoctorOnboarding() {
  const router = useRouter()
  const [ref, setRef] = useState<ApiReference | null>(null)
  const [email, setEmail] = useState('')
  const [loadError, setLoadError] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [kind, setKind] = useState<PractitionerKind>('doctor')
  const [form, setForm] = useState(EMPTY_FORM)
  const [agreed, setAgreed] = useState<Record<string, boolean>>({})

  useEffect(() => {
    ;(async () => {
      try {
        const me = await getMe()
        if (me.role !== 'doctor') throw new ApiError(403, 'forbidden', 'This is not a doctor account.')
        if (me.has_doctor_profile) {
          router.replace('/doctor/waiting-room')
          return
        }
        setEmail(me.email ?? '')
        setRef(await getReference())
      } catch (e) {
        if (e instanceof ApiError && e.status === 401) {
          router.replace('/login/doctor')
          return
        }
        setLoadError(errorMessage(e))
      }
    })()
  }, [router])

  const allied = kind === 'allied_health'

  // Switching role keeps the shared details but clears what belongs to the other role.
  const chooseKind = (k: PractitionerKind) => {
    if (k === kind) return
    setKind(k)
    setForm((f) => ({ ...f, title: '', profession: '', subspeciality: '', council_code: '' }))
    setAgreed({})
    setError('')
  }

  const subspecialities = useMemo(() => (ref ? forKind(ref.subspecialities, kind) : []), [ref, kind])
  const profession = ref?.professions?.find((p) => p.code === form.profession)
  const councils = useMemo(() => {
    if (!ref) return []
    const list = forKind(ref.councils, kind)
    if (!allied) return list
    // Only the bodies the chosen profession may be registered with (agreement, section 2).
    return profession ? list.filter((c) => profession.registration_bodies.includes(c.code)) : []
  }, [ref, kind, allied, profession])
  const agreementVersions = (allied ? ref?.allied_health_agreements : ref?.doctor_agreements) ?? {}
  const agreements = Object.keys(agreementVersions)
  const labels = allied ? ALLIED_LABELS : DOCTOR_LABELS
  // Registration is open before the agreement PDF is published (version "unpublished").
  const unpublished = agreements.length > 0 && agreements.every((a) => agreementVersions[a] === 'unpublished')

  const [docBusy, setDocBusy] = useState(false)
  const [docError, setDocError] = useState('')

  // The PDF link is signed and short-lived, so fetch it on click. The tab is opened first (in the
  // click itself) so pop-up blockers allow it, then pointed at the PDF once the link arrives.
  const openAgreement = async () => {
    setDocError('')
    const tab = window.open('', '_blank')
    setDocBusy(true)
    try {
      const doc = await getLegalDocument(AGREEMENT[kind].code)
      if (tab) {
        tab.opener = null
        tab.location.href = doc.download_url
      } else {
        window.location.href = doc.download_url
      }
    } catch (e) {
      tab?.close()
      setDocError(errorMessage(e))
    } finally {
      setDocBusy(false)
    }
  }

  const year = new Date().getFullYear()
  const name = form.full_name.trim()
  const drInName = allied && /^dr\b\.?/i.test(name)
  const valid =
    name.length >= 2 &&
    !drInName &&
    (!allied || (form.title !== '' && form.profession !== '')) &&
    form.subspeciality !== '' &&
    form.years_experience !== '' &&
    Number(form.years_experience) >= 0 &&
    Number(form.years_experience) <= 60 &&
    form.council_code !== '' &&
    form.registration_number.trim().length >= 3 &&
    Number(form.registration_year) >= 1950 &&
    Number(form.registration_year) <= year &&
    agreements.every((a) => agreed[a])

  const submit = async () => {
    if (!ref || !valid) return
    setBusy(true)
    setError('')
    try {
      await registerDoctor({
        kind,
        ...(allied ? { title: form.title as PractitionerTitle, profession_code: form.profession } : {}),
        // Doctors are shown as "Dr."; allied health never are.
        full_name: allied || name.startsWith('Dr.') ? name : `Dr. ${name}`,
        years_experience: Number(form.years_experience),
        pg_college: form.pg_college.trim() || undefined,
        working_hospital: form.working_hospital.trim() || undefined,
        city: form.city.trim() || undefined,
        languages: form.languages.split(',').map((l) => l.trim()).filter(Boolean),
        phone: form.phone.trim() || undefined,
        subspecialities: [{ slug: form.subspeciality, is_primary: true }],
        registration: {
          council_code: form.council_code,
          registration_number: form.registration_number.trim(),
          registration_year: Number(form.registration_year),
        },
        agreements: agreements.map((a) => ({ statement: a, version: agreementVersions[a] })),
      })
      router.push('/doctor/onboarding/documents')
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm({ ...form, [k]: e.target.value })

  if (loadError) {
    return <div className="flex min-h-screen items-center justify-center px-4 text-destructive">{loadError}</div>
  }
  if (!ref) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background px-4 py-8 sm:px-6 lg:px-8">
      <p className="mx-auto mb-4 max-w-2xl text-center text-sm text-muted-foreground">
        Step 1 of 3 · Registration → Upload documents → Under review
      </p>
      <div className="mx-auto max-w-2xl rounded-2xl border border-border bg-card p-6 sm:p-8">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary">
            <Stethoscope className="h-5 w-5 text-primary-foreground" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-foreground">Join One Roof Pediatrics</h1>
            <p className="text-sm text-muted-foreground">Signed in as {email}</p>
          </div>
        </div>

        <div className="space-y-5">
          <Field label="I am registering as" required>
            <div className="grid gap-3 sm:grid-cols-2">
              <RoleCard
                active={!allied}
                onClick={() => chooseKind('doctor')}
                icon={<Stethoscope className="h-4 w-4 text-primary" />}
                title="Doctor"
                text="Registered medical practitioner (MBBS and above, NMC / State Medical Council)"
              />
              <RoleCard
                active={allied}
                onClick={() => chooseKind('allied_health')}
                icon={<HeartHandshake className="h-4 w-4 text-primary" />}
                title="Allied health professional"
                text="Qualified professionals in psychology, nutrition, lactation, speech, physiotherapy, occupational therapy and special education"
              />
            </div>
          </Field>

          {allied ? (
            <div className="grid gap-4 sm:grid-cols-[7rem_1fr]">
              <Field label="Title" required>
                <select className={inputCls} value={form.title} onChange={set('title')}>
                  <option value="">Select...</option>
                  {TITLES.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Full name" required>
                <input className={inputCls} maxLength={100} value={form.full_name} onChange={set('full_name')} placeholder="Priya Sharma" />
                {drInName && <p className="mt-1 text-xs text-destructive">Please leave out &quot;Dr&quot;.</p>}
              </Field>
            </div>
          ) : (
            <Field label="Full name" required>
              <input className={inputCls} maxLength={100} value={form.full_name} onChange={set('full_name')} placeholder="Dr. Priya Sharma" />
            </Field>
          )}

          {allied && (
            <Field label="Profession" required>
              <select
                className={inputCls}
                value={form.profession}
                onChange={(e) => setForm({ ...form, profession: e.target.value, council_code: '' })}
              >
                <option value="">Select your profession...</option>
                {(ref.professions ?? []).map((p) => (
                  <option key={p.code} value={p.code}>
                    {p.name}
                  </option>
                ))}
              </select>
            </Field>
          )}

          <Field
            label={allied ? 'Area of health' : 'Subspeciality'}
            required
            hint="Consultation fees are set by the platform."
          >
            <select className={inputCls} value={form.subspeciality} onChange={set('subspeciality')}>
              <option value="">{allied ? 'Select your area of health...' : 'Select subspeciality...'}</option>
              {subspecialities.map((s) => (
                <option key={s.slug} value={s.slug}>
                  {s.name}
                  {s.fee_paise != null ? ` (₹${s.fee_paise / 100})` : ''}
                </option>
              ))}
            </select>
          </Field>

          <div className="rounded-xl border border-border bg-muted/20 p-4">
            <p className="mb-3 text-sm font-semibold text-foreground">
              {allied ? 'Professional registration' : 'Medical registration'}
            </p>
            <div className="space-y-4">
              <Field
                label={allied ? 'Registering body' : 'Registering council'}
                required
                hint={allied && !profession ? 'Choose your profession first.' : undefined}
              >
                <select className={inputCls} value={form.council_code} onChange={set('council_code')} disabled={allied && !profession}>
                  <option value="">{allied ? 'Select registering body...' : 'Select council...'}</option>
                  {councils.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label={allied ? 'Registration or certificate number' : 'Registration number'} required>
                  <input
                    className={inputCls}
                    maxLength={40}
                    value={form.registration_number}
                    onChange={set('registration_number')}
                    placeholder={allied ? 'CRR A12345' : 'KMC 123456'}
                  />
                </Field>
                <Field label="Year of registration" required>
                  <input className={inputCls} type="number" min={1950} max={year} value={form.registration_year} onChange={set('registration_year')} placeholder="2012" />
                </Field>
              </div>
              {allied && (
                <p className="text-[11px] text-muted-foreground">A pending application doesn&apos;t count as registration.</p>
              )}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Years of experience" required>
              <input className={inputCls} type="number" min={0} max={60} value={form.years_experience} onChange={set('years_experience')} placeholder="12" />
            </Field>
            <Field label="Mobile number (for WhatsApp alerts)">
              <input className={inputCls} type="tel" value={form.phone} onChange={set('phone')} placeholder="98765 43210" />
            </Field>
          </div>
          <Field label={allied ? 'College or institute' : 'Postgraduate college'}>
            <input className={inputCls} maxLength={200} value={form.pg_college} onChange={set('pg_college')} placeholder="AIIMS Delhi" />
          </Field>
          <Field label={allied ? 'Where you work' : 'Working hospital'}>
            <input className={inputCls} maxLength={200} value={form.working_hospital} onChange={set('working_hospital')} placeholder="Narayana Health, Bangalore" />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="City">
              <input className={inputCls} maxLength={80} value={form.city} onChange={set('city')} placeholder="Bangalore" />
            </Field>
            <Field label="Languages (comma-separated)">
              <input className={inputCls} value={form.languages} onChange={set('languages')} placeholder="English, Hindi, Kannada" />
            </Field>
          </div>

          <div className="space-y-3 border-t border-border pt-5">
              <div className="rounded-lg border border-border bg-background p-4 text-sm">
                <p className="font-medium text-foreground">Before you tick the boxes, please read:</p>
                <ul className="mt-2 space-y-1.5">
                  <li className="flex items-center gap-2">
                    <FileText className="h-4 w-4 shrink-0 text-primary" />
                    {unpublished ? (
                      <span className="text-muted-foreground">
                        {AGREEMENT[kind].title.replace(' (PDF)', '')}: the document will be added here shortly.
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={openAgreement}
                        disabled={docBusy}
                        className="text-left text-primary underline underline-offset-2 disabled:opacity-60"
                      >
                        {docBusy ? 'Opening...' : AGREEMENT[kind].title}
                      </button>
                    )}
                  </li>
                  <li className="flex items-center gap-2">
                    <FileText className="h-4 w-4 shrink-0 text-primary" />
                    <a href="/privacy" target="_blank" rel="noopener noreferrer" className="text-primary underline underline-offset-2">
                      Privacy Policy
                    </a>
                  </li>
                </ul>
                {docError && <p className="mt-2 text-xs text-destructive">{docError}</p>}
              </div>
              {agreements.map((a) => (
                <label key={a} className="flex cursor-pointer items-start gap-3 text-sm text-foreground">
                  <input type="checkbox" className="mt-1" checked={!!agreed[a]} onChange={(e) => setAgreed({ ...agreed, [a]: e.target.checked })} />
                  {labels[a] ?? a}
                </label>
              ))}
            </div>

          {error && <p className="text-sm text-destructive">{error}</p>}
          <button
            onClick={submit}
            disabled={!valid || busy}
            className="h-12 w-full rounded-xl bg-primary font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            {busy ? 'Saving...' : 'Continue to document upload'}
          </button>
        </div>
      </div>
    </div>
  )
}
