'use client'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Camera, Clock, Lock, Trash2, UserRound } from 'lucide-react'
import { ApiDoctorShell } from '@/components/doctor/api-doctor-shell'
import { errorMessage } from '@/lib/api/client'
import { changeLines } from '@/lib/api/change-request-format'
import {
  cancelChangeRequest,
  forKind,
  getReference,
  removeDoctorPhoto,
  requestChange,
  updateDoctorProfile,
  uploadDoctorPhoto,
  type ApiDoctorMe,
  type ApiReference,
  type ChangeRequestBody,
} from '@/lib/api/doctor-api'

const inputCls =
  'h-11 w-full rounded-lg border border-border bg-background px-3 text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20'
const areaCls =
  'w-full rounded-lg border border-border bg-background px-3 py-2 text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20'
const PHOTO_TYPES = 'image/jpeg,image/png,image/webp'

/** Registration bodies this practitioner may choose: doctor councils for doctors; for allied
 * health, the bodies allowed for their profession. */
function allowedCouncils(ref: ApiReference, me: ApiDoctorMe): ApiReference['councils'] {
  const kind = me.kind ?? 'doctor'
  const list = forKind(ref.councils, kind)
  if (kind !== 'allied_health') return list
  const profession = ref.professions?.find((p) => p.name === me.profession)
  return profession ? list.filter((c) => profession.registration_bodies.includes(c.code)) : list
}

function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div>
      <label className="mb-1.5 block text-sm font-medium text-foreground">{label}</label>
      {children}
      {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
    </div>
  )
}

const text = (v: unknown) => (typeof v === 'string' ? v : '')
const list = (v: unknown) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string').join(', ') : '')
const splitList = (s: string) =>
  s
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean)

// --- photo ---------------------------------------------------------------------------------------

function PhotoCard({ me, setMe, reload }: { me: ApiDoctorMe; setMe: (m: ApiDoctorMe) => void; reload: () => Promise<void> }) {
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const pick = async (file: File | undefined) => {
    if (!file) return
    setBusy(true)
    setError('')
    try {
      setMe(await uploadDoctorPhoto(file))
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
      if (input.current) input.current.value = ''
    }
  }

  const remove = async () => {
    setBusy(true)
    setError('')
    try {
      await removeDoctorPhoto()
      await reload()
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-6 sm:flex-row sm:items-center">
      {me.photo_url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={me.photo_url} alt={me.full_name} className="h-24 w-24 rounded-full object-cover" />
      ) : (
        <div className="flex h-24 w-24 items-center justify-center rounded-full bg-muted">
          <UserRound className="h-10 w-10 text-muted-foreground" />
        </div>
      )}
      <div className="flex-1">
        <h2 className="font-semibold text-foreground">Profile photo</h2>
        <p className="text-sm text-muted-foreground">
          Parents see this photo on your public profile. JPG, PNG or WebP. A clear, front-facing photo works best.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            onClick={() => input.current?.click()}
            disabled={busy}
            className="flex h-10 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground disabled:opacity-50"
          >
            <Camera className="h-4 w-4" /> {busy ? 'Saving...' : me.photo_url ? 'Change photo' : 'Upload photo'}
          </button>
          {me.photo_url && (
            <button
              onClick={remove}
              disabled={busy}
              className="flex h-10 items-center gap-2 rounded-lg border border-border px-4 text-sm text-muted-foreground hover:text-foreground disabled:opacity-50"
            >
              <Trash2 className="h-4 w-4" /> Remove
            </button>
          )}
        </div>
        <input
          ref={input}
          type="file"
          accept={PHOTO_TYPES}
          className="sr-only"
          onChange={(e) => void pick(e.target.files?.[0])}
        />
        {error && <p className="mt-2 text-sm text-destructive">{error}</p>}
      </div>
    </section>
  )
}

// --- free fields: live as soon as saved ----------------------------------------------------------

function PublicDetails({ me, setMe }: { me: ApiDoctorMe; setMe: (m: ApiDoctorMe) => void }) {
  const x = me.profile_extras ?? {}
  const initial = {
    bio: me.bio ?? '',
    tagline: text(x.tagline),
    plain: text(x.plain_language_description),
    catchMeAt: text(x.catch_me_at),
    interests: list(x.interests),
    achievements: list(x.achievements),
    hashtags: list(x.hashtags),
    city: me.city ?? '',
    languages: me.languages.join(', '),
  }
  const [form, setForm] = useState(initial)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const set = (k: keyof typeof initial) => (e: { target: { value: string } }) => {
    setForm((f) => ({ ...f, [k]: e.target.value }))
    setSaved(false)
  }

  const save = async () => {
    setBusy(true)
    setError('')
    try {
      const updated = await updateDoctorProfile({
        bio: form.bio.trim(),
        city: form.city.trim(),
        languages: splitList(form.languages),
        // The whole set is sent, so a cleared field is removed.
        profile_extras: {
          tagline: form.tagline,
          plain_language_description: form.plain,
          catch_me_at: form.catchMeAt,
          interests: splitList(form.interests),
          achievements: splitList(form.achievements),
          hashtags: splitList(form.hashtags),
        },
      })
      setMe(updated)
      setSaved(true)
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="space-y-4 rounded-2xl border border-border bg-card p-6">
      <div>
        <h2 className="font-semibold text-foreground">About you</h2>
        <p className="text-sm text-muted-foreground">These go live on your public profile as soon as you save.</p>
      </div>
      <Field label="Tagline" hint="One line parents see next to your name. Up to 160 characters.">
        <input className={inputCls} maxLength={160} value={form.tagline} onChange={set('tagline')} placeholder="Calm care for anxious little ones" />
      </Field>
      <Field label="Bio" hint="Up to 2000 characters.">
        <textarea className={areaCls} rows={5} maxLength={2000} value={form.bio} onChange={set('bio')} />
      </Field>
      <Field label="What you do, in plain words" hint="How you would explain your work to a parent. Up to 1000 characters.">
        <textarea className={areaCls} rows={3} maxLength={1000} value={form.plain} onChange={set('plain')} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="City">
          <input className={inputCls} maxLength={80} value={form.city} onChange={set('city')} />
        </Field>
        <Field label="Languages" hint="Separate with commas.">
          <input className={inputCls} value={form.languages} onChange={set('languages')} placeholder="English, Hindi, Kannada" />
        </Field>
        <Field label="Interests" hint="Separate with commas. Up to 10.">
          <input className={inputCls} value={form.interests} onChange={set('interests')} placeholder="Cycling, Carnatic music" />
        </Field>
        <Field label="Hashtags" hint="Separate with commas. Up to 10.">
          <input className={inputCls} value={form.hashtags} onChange={set('hashtags')} placeholder="#ParentFriendly, #AsthmaCare" />
        </Field>
      </div>
      <Field label="Achievements" hint="Separate with commas. Up to 10.">
        <input className={inputCls} value={form.achievements} onChange={set('achievements')} />
      </Field>
      <Field label="Catch me at" hint="Where parents may see you in person, for information only. Not a contact method.">
        <input className={inputCls} maxLength={160} value={form.catchMeAt} onChange={set('catchMeAt')} placeholder="Aster CMI, Bangalore" />
      </Field>
      <div className="flex items-center gap-3">
        <button onClick={save} disabled={busy} className="h-11 rounded-lg bg-primary px-6 font-medium text-primary-foreground disabled:opacity-50">
          {busy ? 'Saving...' : 'Save'}
        </button>
        {saved && <span className="text-sm text-primary">Saved. Your profile is updated.</span>}
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}
    </section>
  )
}

// --- verified fields: change request -------------------------------------------------------------

function VerifiedDetails({ me, reload }: { me: ApiDoctorMe; reload: () => Promise<void> }) {
  const [ref, setRef] = useState<ApiReference | null>(null)
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const reg = me.registrations.find((r) => r.is_primary) ?? me.registrations[0]
  const primary = me.subspecialities.find((s) => s.is_primary) ?? me.subspecialities[0]
  const initial = {
    full_name: me.full_name,
    working_hospital: me.working_hospital ?? '',
    pg_college: me.pg_college ?? '',
    years_experience: String(me.years_experience),
    subspeciality: primary?.slug ?? '',
    council_code: reg?.council_code ?? '',
    registration_number: reg?.registration_number ?? '',
    registration_year: reg ? String(reg.registration_year) : '',
    reason: '',
  }
  const [form, setForm] = useState(initial)
  const set = (k: keyof typeof initial) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [k]: e.target.value }))

  useEffect(() => {
    getReference().then(setRef).catch(() => undefined)
  }, [])

  const names: Record<string, string> = ref
    ? Object.fromEntries([...ref.subspecialities.map((s) => [s.slug, s.name]), ...ref.councils.map((c) => [c.code, c.name])])
    : {}
  const pending = me.pending_change_request

  const send = async () => {
    // Only what differs from the current details is sent.
    const body: ChangeRequestBody = {}
    if (form.full_name.trim() !== initial.full_name) body.full_name = form.full_name.trim()
    if (form.working_hospital.trim() !== initial.working_hospital) body.working_hospital = form.working_hospital.trim()
    if (form.pg_college.trim() !== initial.pg_college) body.pg_college = form.pg_college.trim()
    if (form.years_experience !== initial.years_experience) body.years_experience = Number(form.years_experience)
    if (form.subspeciality !== initial.subspeciality) body.subspecialities = [{ slug: form.subspeciality, is_primary: true }]
    if (
      form.council_code !== initial.council_code ||
      form.registration_number.trim() !== initial.registration_number ||
      form.registration_year !== initial.registration_year
    ) {
      body.registration = {
        council_code: form.council_code,
        registration_number: form.registration_number.trim(),
        registration_year: Number(form.registration_year),
      }
    }
    if (Object.keys(body).length === 0) {
      setError('Nothing has changed yet.')
      return
    }
    if (form.reason.trim()) body.reason = form.reason.trim()
    setBusy(true)
    setError('')
    try {
      await requestChange(body)
      setOpen(false)
      setForm((f) => ({ ...f, reason: '' }))
      await reload()
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  const cancel = async () => {
    if (!pending) return
    setBusy(true)
    setError('')
    try {
      await cancelChangeRequest(pending.id)
      await reload()
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  const current = [
    { label: 'Name', value: me.full_name },
    { label: 'Subspeciality', value: me.subspecialities.map((s) => s.name).join(', ') },
    { label: 'Hospital', value: me.working_hospital },
    { label: 'PG college', value: me.pg_college },
    { label: 'Years of experience', value: String(me.years_experience) },
    { label: 'Medical registration', value: reg ? `${reg.registration_number}, ${reg.council_name}, ${reg.registration_year}` : '' },
  ]
  const year = new Date().getFullYear()

  return (
    <section className="space-y-4 rounded-2xl border border-border bg-card p-6">
      <div>
        <h2 className="flex items-center gap-2 font-semibold text-foreground">
          <Lock className="h-4 w-4 text-muted-foreground" /> Verified details
        </h2>
        <p className="text-sm text-muted-foreground">
          We checked these against your documents. Changes go to our team for review. Until they approve, parents keep
          seeing your current details.
        </p>
      </div>
      <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
        {current.map((c) => (
          <div key={c.label}>
            <dt className="text-muted-foreground">{c.label}</dt>
            <dd className="text-foreground">{c.value || 'Not set'}</dd>
          </div>
        ))}
      </dl>

      {pending && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4">
          <p className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <Clock className="h-4 w-4 text-amber-500" /> Waiting for review, sent{' '}
            {new Date(pending.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
          </p>
          <ul className="mt-2 space-y-1 text-sm">
            {changeLines(pending.requested_changes, pending.previous_values, names).map((l) => (
              <li key={l.field} className="text-muted-foreground">
                <span className="text-foreground">{l.label}:</span> {l.from} → <span className="text-foreground">{l.to}</span>
              </li>
            ))}
          </ul>
          <button onClick={cancel} disabled={busy} className="mt-3 text-sm text-destructive hover:underline disabled:opacity-50">
            Withdraw this request
          </button>
        </div>
      )}

      {!open ? (
        <button
          onClick={() => setOpen(true)}
          className="h-10 rounded-lg border border-border px-4 text-sm text-foreground hover:bg-muted/40"
        >
          {pending ? 'Send a different change' : 'Request a change'}
        </button>
      ) : (
        <div className="space-y-4 border-t border-border pt-4">
          {pending && (
            <p className="text-sm text-muted-foreground">Sending a new request replaces the one waiting for review.</p>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Name">
              <input className={inputCls} maxLength={100} value={form.full_name} onChange={set('full_name')} />
            </Field>
            <Field label={me.kind === 'allied_health' ? 'Area of health' : 'Subspeciality'}>
              <select className={inputCls} value={form.subspeciality} onChange={set('subspeciality')}>
                {!ref && <option value={form.subspeciality}>{primary?.name ?? 'Loading...'}</option>}
                {ref && forKind(ref.subspecialities, me.kind ?? 'doctor').map((s) => (
                  <option key={s.slug} value={s.slug}>
                    {s.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Hospital">
              <input className={inputCls} maxLength={200} value={form.working_hospital} onChange={set('working_hospital')} />
            </Field>
            <Field label="PG college">
              <input className={inputCls} maxLength={200} value={form.pg_college} onChange={set('pg_college')} />
            </Field>
            <Field label="Years of experience">
              <input
                className={inputCls}
                inputMode="numeric"
                value={form.years_experience}
                onChange={(e) => setForm((f) => ({ ...f, years_experience: e.target.value.replace(/\D/g, '').slice(0, 2) }))}
              />
            </Field>
            <Field label={me.kind === 'allied_health' ? 'Registering body' : 'Registering council'}>
              <select className={inputCls} value={form.council_code} onChange={set('council_code')}>
                {!ref && <option value={form.council_code}>{reg?.council_name ?? 'Loading...'}</option>}
                {ref && allowedCouncils(ref, me).map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Registration number">
              <input className={inputCls} maxLength={30} value={form.registration_number} onChange={set('registration_number')} />
            </Field>
            <Field label="Registration year">
              <input
                className={inputCls}
                inputMode="numeric"
                value={form.registration_year}
                onChange={(e) => setForm((f) => ({ ...f, registration_year: e.target.value.replace(/\D/g, '').slice(0, 4) }))}
                placeholder={String(year)}
              />
            </Field>
          </div>
          <Field label="Reason (optional)" hint="Helps our team review faster, e.g. 'Moved to Rainbow Children's Hospital'.">
            <textarea className={areaCls} rows={2} maxLength={1000} value={form.reason} onChange={set('reason')} />
          </Field>
          <div className="flex flex-wrap gap-2">
            <button onClick={send} disabled={busy} className="h-11 rounded-lg bg-primary px-6 font-medium text-primary-foreground disabled:opacity-50">
              {busy ? 'Sending...' : 'Send for review'}
            </button>
            <button
              onClick={() => {
                setOpen(false)
                setForm(initial)
                setError('')
              }}
              className="h-11 rounded-lg border border-border px-6 text-sm text-foreground hover:bg-muted/40"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
      {error && <p className="text-sm text-destructive">{error}</p>}
    </section>
  )
}

export function ApiDoctorProfile() {
  return (
    <ApiDoctorShell>
      {({ me, setMe, reload }) => (
        <>
          <div>
            <h1 className="text-2xl font-bold text-foreground">My profile</h1>
            <p className="mt-1 text-sm text-muted-foreground">{me.email}</p>
          </div>
          <PhotoCard me={me} setMe={setMe} reload={reload} />
          <PublicDetails me={me} setMe={setMe} />
          {/* Remount when the record changes so the form shows the latest verified values. */}
          <VerifiedDetails key={me.pending_change_request?.id ?? 'none'} me={me} reload={reload} />
        </>
      )}
    </ApiDoctorShell>
  )
}
