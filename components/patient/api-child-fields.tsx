'use client'
import { type ReactNode } from 'react'
import { AVATAR_ICONS, CHILD_COLORS, type ApiChild, type ChildBody } from '@/lib/api/parent-api'

export const inputCls =
  'h-11 w-full rounded-lg border border-border bg-background px-3 text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20'

export interface ChildDraft {
  full_name: string
  nickname: string
  date_of_birth: string
  sex: '' | ApiChild['sex']
  guardian_relationship: '' | ApiChild['guardian_relationship']
  avatar_icon: string | null
  accent_color: string | null
  allergies: string
  blood_group: string
}

export const EMPTY_CHILD: ChildDraft = {
  full_name: '',
  nickname: '',
  date_of_birth: '',
  sex: '',
  guardian_relationship: '',
  avatar_icon: null,
  accent_color: null,
  allergies: '',
  blood_group: '',
}

export function draftFromChild(c: ApiChild): ChildDraft {
  return {
    full_name: c.full_name,
    nickname: c.nickname ?? '',
    date_of_birth: c.date_of_birth,
    sex: c.sex,
    guardian_relationship: c.guardian_relationship,
    avatar_icon: c.avatar_icon,
    accent_color: c.accent_color,
    allergies: (c.profile_extras.allergies ?? []).join(', '),
    blood_group: c.profile_extras.blood_group ?? '',
  }
}

/** Returns an error message, or the request body. */
export function childBody(d: ChildDraft): { body: ChildBody } | { error: string } {
  if (d.full_name.trim().length < 2) return { error: "Enter the child's full name." }
  if (!d.date_of_birth) return { error: 'Enter the date of birth.' }
  if (!d.sex) return { error: 'Choose the sex.' }
  if (!d.guardian_relationship) return { error: 'Choose your relationship to the child.' }
  const allergies = d.allergies.split(',').map((a) => a.trim()).filter(Boolean)
  const extras: ChildBody['profile_extras'] = {}
  if (allergies.length) extras.allergies = allergies
  if (d.blood_group.trim()) extras.blood_group = d.blood_group.trim()
  return {
    body: {
      full_name: d.full_name.trim(),
      nickname: d.nickname.trim() || null,
      date_of_birth: d.date_of_birth,
      sex: d.sex,
      guardian_relationship: d.guardian_relationship,
      avatar_icon: d.avatar_icon,
      accent_color: d.accent_color,
      profile_extras: extras,
    },
  }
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

export function ChildFields({ value, onChange }: { value: ChildDraft; onChange: (d: ChildDraft) => void }) {
  const set = <K extends keyof ChildDraft>(k: K, v: ChildDraft[K]) => onChange({ ...value, [k]: v })
  const today = new Date().toISOString().slice(0, 10)
  const oldest = new Date(new Date().setFullYear(new Date().getFullYear() - 18) + 86_400_000).toISOString().slice(0, 10)
  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Full name" hint="As on the birth certificate. This goes on prescriptions.">
          <input className={inputCls} maxLength={100} value={value.full_name} onChange={(e) => set('full_name', e.target.value)} />
        </Field>
        <Field label="Nickname (optional)" hint="What you call them at home.">
          <input className={inputCls} maxLength={30} value={value.nickname} onChange={(e) => set('nickname', e.target.value)} />
        </Field>
        <Field label="Date of birth">
          <input className={inputCls} type="date" min={oldest} max={today} value={value.date_of_birth} onChange={(e) => set('date_of_birth', e.target.value)} />
        </Field>
        <Field label="Sex">
          <select className={inputCls} value={value.sex} onChange={(e) => set('sex', e.target.value as ChildDraft['sex'])}>
            <option value="">Select...</option>
            <option value="male">Male</option>
            <option value="female">Female</option>
            <option value="other">Other</option>
          </select>
        </Field>
        <Field label="You are the child's">
          <select
            className={inputCls}
            value={value.guardian_relationship}
            onChange={(e) => set('guardian_relationship', e.target.value as ChildDraft['guardian_relationship'])}
          >
            <option value="">Select...</option>
            <option value="mother">Mother</option>
            <option value="father">Father</option>
            <option value="legal_guardian">Legal guardian</option>
          </select>
        </Field>
        <Field label="Blood group (optional)">
          <input className={inputCls} maxLength={5} value={value.blood_group} onChange={(e) => set('blood_group', e.target.value)} placeholder="e.g. B+" />
        </Field>
      </div>
      <Field label="Allergies (optional)" hint="Separate with commas, e.g. penicillin, peanuts.">
        <input className={inputCls} value={value.allergies} onChange={(e) => set('allergies', e.target.value)} />
      </Field>
      <Field label="Icon" hint="Helps you spot this child quickly.">
        <div className="flex flex-wrap gap-2">
          {Object.entries(AVATAR_ICONS).map(([key, emoji]) => (
            <button
              key={key}
              type="button"
              aria-label={key}
              onClick={() => set('avatar_icon', value.avatar_icon === key ? null : key)}
              className={`flex h-10 w-10 items-center justify-center rounded-full border text-xl ${value.avatar_icon === key ? 'border-primary bg-primary/15' : 'border-border'}`}
            >
              {emoji}
            </button>
          ))}
        </div>
      </Field>
      <Field label="Colour">
        <div className="flex flex-wrap gap-2">
          {CHILD_COLORS.map((c) => (
            <button
              key={c}
              type="button"
              aria-label={`Colour ${c}`}
              onClick={() => set('accent_color', value.accent_color === c ? null : c)}
              className={`h-8 w-8 rounded-full border-2 ${value.accent_color === c ? 'border-foreground' : 'border-transparent'}`}
              style={{ background: c }}
            />
          ))}
        </div>
      </Field>
    </div>
  )
}
