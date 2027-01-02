/** Parent login, sign-up, children and booking against the backend. */
import { apiFetch, setToken, uploadToSignedUrl } from './client'
import type { ApiMe } from './doctor-api'
import type { ApiAppointment } from './schedule-api'

export interface ApiChild {
  id: string
  full_name: string
  nickname: string | null
  avatar_icon: string | null
  accent_color: string | null
  date_of_birth: string
  sex: 'male' | 'female' | 'other'
  guardian_relationship: 'mother' | 'father' | 'legal_guardian'
  profile_extras: { allergies?: string[]; blood_group?: string }
  created_at: string
}

export interface ApiConsentNeeded {
  document: 'privacy_policy' | 'patient_terms'
  version: string
  title: string
  statements: string[]
}

export interface ApiParent {
  id: string
  email: string | null
  phone: string | null
  phone_verified: boolean
  full_name: string
  city: string | null
  profile_extras: Record<string, unknown>
  privacy_consent_granted: boolean
  consents_needed: ApiConsentNeeded[]
  children: ApiChild[]
}

export interface ChildBody {
  full_name: string
  nickname?: string | null
  avatar_icon?: string | null
  accent_color?: string | null
  date_of_birth: string
  sex: ApiChild['sex']
  guardian_relationship: ApiChild['guardian_relationship']
  profile_extras?: { allergies?: string[]; blood_group?: string }
}

export interface SignupBody {
  full_name: string
  city?: string
  phone?: string
  consent: { version: string; statements: string[] }
  terms_consent: { version: string; statements: string[] }
}

/** The six patient-terms boxes, worded as in the founders' document (section 12). */
export const PATIENT_TERMS_BOXES: { code: string; text: string }[] = [
  { code: 'guardian_declaration', text: 'I am the parent or legal guardian of the child and am 18 years or older.' },
  {
    code: 'terms_understood',
    text: 'I have read and understood these terms, including the limits of teleconsultation and that this service is not for emergencies.',
  },
  { code: 'information_accurate', text: 'I confirm that all information I provide is true and complete.' },
  {
    code: 'refund_rules',
    text: 'I understand that once I pay, I cannot cancel the consultation and no refund is given if I miss it, unless the doctor is unable to attend or the platform fails.',
  },
  {
    code: 'data_consent',
    text: "I consent to the collection and use of my child's and my personal and health data as described in section 9.",
  },
  { code: 'teleconsult_consent', text: 'I consent to my child receiving care by teleconsultation.' },
]
export const PRIVACY_BOX = {
  code: 'privacy_consent',
  text: 'I have read the Privacy Policy and agree to my and my child’s data being used as it describes.',
}

export const AVATAR_ICONS: Record<string, string> = {
  bear: '🐻',
  bunny: '🐰',
  cat: '🐱',
  dog: '🐶',
  elephant: '🐘',
  fish: '🐟',
  giraffe: '🦒',
  lion: '🦁',
  owl: '🦉',
  panda: '🐼',
  penguin: '🐧',
  turtle: '🐢',
  rocket: '🚀',
  star: '⭐',
  sun: '☀️',
  moon: '🌙',
}

export const CHILD_COLORS = ['#2f7de1', '#e0508a', '#1f9c8a', '#f59e0b', '#8b5cf6', '#ef4444', '#14b8a6', '#64748b']

export function childColor(child: ApiChild, index: number): string {
  return child.accent_color ?? CHILD_COLORS[index % CHILD_COLORS.length]
}

export function childLabel(child: ApiChild): string {
  return child.nickname || child.full_name.split(' ')[0]
}

// --- auth -----------------------------------------------------------------------------------------

/** Ask for a parent login code. A new email is refused here while sign-up is invite-only. */
export function requestParentOtp(email: string) {
  return apiFetch<{ message: string; expires_in_seconds: number }>('/v1/auth/otp/request', {
    method: 'POST',
    body: { email, role: 'parent' },
  })
}


export async function verifyParentOtp(email: string, code: string) {
  const res = await apiFetch<{ user: ApiMe; is_new_user: boolean; token: string }>('/v1/auth/otp/verify', {
    method: 'POST',
    body: { email, code, role: 'parent' },
  })
  setToken(res.token)
  return res
}

// --- parent ---------------------------------------------------------------------------------------

export function getParentMe() {
  return apiFetch<ApiParent>('/v1/parents/me')
}

export function signUpParent(body: SignupBody) {
  return apiFetch<ApiParent>('/v1/parents/me', { method: 'POST', body })
}

export function updateParent(body: { full_name?: string; city?: string }) {
  return apiFetch<ApiParent>('/v1/parents/me', { method: 'PATCH', body })
}

export function acceptConsent(document: string, version: string, statements: string[]) {
  return apiFetch<ApiParent>('/v1/parents/me/consents', { method: 'POST', body: { document, version, statements } })
}

export function addChild(body: ChildBody) {
  return apiFetch<ApiChild>('/v1/parents/me/children', { method: 'POST', body })
}

export function updateChild(id: string, body: Partial<ChildBody>) {
  return apiFetch<ApiChild>(`/v1/parents/me/children/${id}`, { method: 'PATCH', body })
}

export function archiveChild(id: string) {
  return apiFetch<void>(`/v1/parents/me/children/${id}`, { method: 'DELETE' })
}

// --- booking --------------------------------------------------------------------------------------

export function listMyAppointments(childId: string) {
  return apiFetch<ApiAppointment[]>('/v1/parents/me/appointments', { query: { child_id: childId } })
}

export function holdAppointment(body: { child_id: string; doctor_id: string; subspeciality: string; starts_at: string }) {
  return apiFetch<ApiAppointment>('/v1/appointments', { method: 'POST', body })
}

/** While payments are bypassed this confirms at once (marked as a test booking). */
export function confirmAppointment(id: string) {
  return apiFetch<ApiAppointment>(`/v1/appointments/${id}/confirm`, { method: 'POST' })
}

export function releaseAppointment(id: string) {
  return apiFetch<void>(`/v1/appointments/${id}`, { method: 'DELETE' })
}

export function getAppointment(id: string) {
  return apiFetch<ApiAppointment>(`/v1/appointments/${id}`)
}

/** One tap: hold the slot, then confirm it (payment bypass). Releases the hold if confirming fails. */
export async function bookNow(body: { child_id: string; doctor_id: string; subspeciality: string; starts_at: string }) {
  const held = await holdAppointment(body)
  try {
    return await confirmAppointment(held.id)
  } catch (e) {
    await releaseAppointment(held.id).catch(() => undefined)
    throw e
  }
}

// --- pre-consult form and files -----------------------------------------------------------------

export interface ApiPatientDocument {
  id: string
  document_type: string
  label: string
  original_filename: string
  content_type: string
  size_bytes: number | null
  created_at: string
  view_url: string | null
}

export interface ApiPreconsult {
  appointment_id: string
  editable: boolean
  form: { chief_complaint: string; answers: PreconsultAnswers; submitted_at: string; updated_at: string } | null
  documents: ApiPatientDocument[]
  document_types: { code: string; label: string; allowed_content_types: string[]; max_size_bytes: number }[]
  max_files: number
}

export interface PreconsultAnswers {
  duration?: string
  current_medicines?: string
  allergies?: string
  vaccination_status?: string
  other_notes?: string
  weight_kg?: number
  height_cm?: number
}

export function getPreconsult(appointmentId: string) {
  return apiFetch<ApiPreconsult>(`/v1/appointments/${appointmentId}/preconsult`)
}

export function savePreconsult(appointmentId: string, chief_complaint: string, answers: PreconsultAnswers) {
  return apiFetch<ApiPreconsult>(`/v1/appointments/${appointmentId}/preconsult`, {
    method: 'PUT',
    body: { chief_complaint, answers },
  })
}

export async function uploadPatientFile(appointmentId: string, documentType: string, file: File) {
  const start = await apiFetch<{ document: ApiPatientDocument; upload_url: string; upload_headers: Record<string, string> }>(
    `/v1/appointments/${appointmentId}/documents`,
    {
      method: 'POST',
      body: {
        document_type: documentType,
        filename: file.name,
        content_type: file.type || 'application/octet-stream',
        size_bytes: file.size,
      },
    },
  )
  await uploadToSignedUrl(start.upload_url, file, start.upload_headers)
  await apiFetch<void>(`/v1/appointments/${appointmentId}/documents/${start.document.id}/confirm`, { method: 'POST' })
}

export function removePatientFile(appointmentId: string, documentId: string) {
  return apiFetch<void>(`/v1/appointments/${appointmentId}/documents/${documentId}`, { method: 'DELETE' })
}

/** Doctor view of a consultation's pre-consult answers and files (each view is audited). */
export function getDoctorPreconsult(appointmentId: string) {
  return apiFetch<ApiPreconsult>(`/v1/doctors/me/appointments/${appointmentId}/preconsult`)
}
