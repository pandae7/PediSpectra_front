/** Typed calls for the doctor onboarding, wait room and search endpoints. */
import { apiFetch, setToken, uploadToSignedUrl } from './client'
import type { DoctorProfile } from '@/lib/mock-data'

export type VerificationStatus =
  | 'unverified'
  | 'pending_review'
  | 'changes_requested'
  | 'approved'
  | 'rejected'
  | 'suspended'

export interface ApiMe {
  id: string
  email: string | null
  phone: string | null
  role: 'parent' | 'doctor' | 'admin'
  has_doctor_profile: boolean
  verification_status: VerificationStatus | null
}

/** Doctor, or allied health professional (psychology, nutrition, therapy and similar). */
export type PractitionerKind = 'doctor' | 'allied_health'
export type PractitionerTitle = 'ms' | 'mrs' | 'mr'

export interface ApiReference {
  subspecialities: { slug: string; name: string; kind?: PractitionerKind; fee_paise: number | null }[]
  councils: { code: string; name: string; kind?: PractitionerKind }[]
  /** Allied health professions and the registration bodies each may choose. */
  professions?: { code: string; name: string; registration_bodies: string[] }[]
  doctor_document_types: {
    code: string
    label: string
    is_required: boolean
    allowed_content_types: string[]
    max_size_bytes: number
    /** null: both kinds upload it. */
    practitioner_kind?: PractitionerKind | null
  }[]
  doctor_agreements: Record<string, string>
  /** Version "unpublished" until the allied health agreement is published. */
  allied_health_agreements?: Record<string, string>
}

/** Items of a reference list that apply to a practitioner kind (rows without a kind: doctor). */
export function forKind<T extends { kind?: PractitionerKind }>(items: T[], kind: PractitionerKind): T[] {
  return items.filter((i) => (i.kind ?? 'doctor') === kind)
}

/** Document types a practitioner of this kind uploads. */
export function documentTypesFor(ref: ApiReference, kind: PractitionerKind): ApiReference['doctor_document_types'] {
  return ref.doctor_document_types.filter((d) => {
    const k = d.practitioner_kind ?? null
    return k === null || k === kind
  })
}

const TITLES: Record<PractitionerTitle, string> = { ms: 'Ms', mrs: 'Mrs', mr: 'Mr' }

/** Name as parents see it. Doctors' names already carry "Dr."; allied health get Ms, Mrs or Mr. */
export function practitionerName(p: {
  full_name: string
  kind?: PractitionerKind
  title?: PractitionerTitle | null
}): string {
  if (p.kind === 'allied_health' && p.title) return `${TITLES[p.title]} ${p.full_name}`
  return p.full_name
}

export interface ApiDocument {
  id: string
  document_type: string
  original_filename: string
  content_type: string
  size_bytes: number | null
  upload_status: 'pending_upload' | 'uploaded' | 'rejected' | 'deleted'
  review_status: 'submitted' | 'accepted' | 'rejected'
  review_note: string | null
  created_at: string
}

export interface ApiDoctorMe {
  id: string
  email: string | null
  phone: string | null
  kind?: PractitionerKind
  title?: PractitionerTitle | null
  /** Profession name, allied health only. */
  profession?: string | null
  full_name: string
  years_experience: number
  pg_college: string | null
  working_hospital: string | null
  city: string | null
  languages: string[]
  bio: string | null
  profile_extras: Record<string, unknown>
  verification_status: VerificationStatus
  subspecialities: { slug: string; name: string; is_primary: boolean }[]
  registrations: {
    id: string
    council_code: string
    council_name: string
    registration_number: string
    registration_year: number
    is_primary: boolean
    review_status: string
  }[]
  documents: ApiDocument[]
  missing_required_documents: string[]
  /** Signed link to the profile photo, valid about an hour. */
  photo_url: string | null
  pending_change_request: ApiChangeRequest | null
}

/** Fields a doctor changes straight away. Verified details go through a change request. */
export interface DoctorProfileUpdate {
  full_name?: string
  years_experience?: number
  pg_college?: string
  working_hospital?: string
  city?: string
  languages?: string[]
  bio?: string
  profile_extras?: Record<string, unknown>
}

export interface ChangeRequestBody {
  full_name?: string
  working_hospital?: string
  pg_college?: string
  years_experience?: number
  subspecialities?: { slug: string; is_primary: boolean }[]
  registration?: { council_code: string; registration_number: string; registration_year: number }
  reason?: string
}

export interface ApiChangeRequest {
  id: string
  status: 'pending' | 'approved' | 'rejected' | 'cancelled'
  requested_changes: Record<string, unknown>
  previous_values: Record<string, unknown>
  reason: string | null
  review_note: string | null
  created_at: string
  reviewed_at: string | null
}

export interface ApiNotification {
  id: string
  kind: string
  severity: 'info' | 'action' | 'success' | 'error'
  title: string
  body: string
  created_at: string
  read_at: string | null
}

export interface ApiDoctorPublic {
  id: string
  kind?: PractitionerKind
  title?: PractitionerTitle | null
  profession?: string | null
  full_name: string
  years_experience: number
  pg_college: string | null
  working_hospital: string | null
  city: string | null
  languages: string[]
  bio: string | null
  profile_extras: Record<string, unknown>
  subspecialities: { slug: string; name: string; is_primary: boolean; fee_paise: number | null }[]
  fee_paise: number | null
  fee_subspeciality: string | null
  photo_url: string | null
}

export interface DoctorRegisterBody {
  kind?: PractitionerKind
  /** Allied health only. */
  title?: PractitionerTitle
  /** Allied health only. */
  profession_code?: string
  full_name: string
  years_experience: number
  pg_college?: string
  working_hospital?: string
  city?: string
  languages: string[]
  phone?: string
  subspecialities: { slug: string; is_primary: boolean }[]
  registration: { council_code: string; registration_number: string; registration_year: number }
  agreements: { statement: string; version: string }[]
}

// --- auth ---------------------------------------------------------------------------------------

export function requestOtp(email: string) {
  return apiFetch<{ message: string; expires_in_seconds: number }>('/v1/auth/otp/request', {
    method: 'POST',
    body: { email },
  })
}

export async function verifyOtp(email: string, code: string) {
  const res = await apiFetch<{ user: ApiMe; is_new_user: boolean; token: string }>(
    '/v1/auth/otp/verify',
    { method: 'POST', body: { email, code, role: 'doctor' } },
  )
  setToken(res.token)
  return res
}

export function getMe() {
  return apiFetch<ApiMe>('/v1/auth/me')
}

export async function logout() {
  try {
    await apiFetch<void>('/v1/auth/logout', { method: 'POST' })
  } finally {
    setToken(null)
  }
}

// --- doctor self-service ------------------------------------------------------------------------

export interface ApiLegalDocument {
  code: string
  version: string
  title: string
  sha256: string
  size_bytes: number
  download_url: string
  expires_in_seconds: number
}

/** Current published version of a legal document, with a short-lived link to the locked PDF. */
export function getLegalDocument(code: string) {
  return apiFetch<ApiLegalDocument>(`/v1/legal/${encodeURIComponent(code)}`)
}

export function getReference() {
  return apiFetch<ApiReference>('/v1/search/reference')
}

export function registerDoctor(body: DoctorRegisterBody) {
  return apiFetch<ApiDoctorMe>('/v1/doctors/me', { method: 'POST', body })
}

export function getDoctorMe() {
  return apiFetch<ApiDoctorMe>('/v1/doctors/me')
}

export async function uploadDoctorDocument(documentType: string, file: File) {
  const start = await apiFetch<{
    document: ApiDocument
    upload_url: string
    upload_headers: Record<string, string>
  }>('/v1/doctors/me/documents', {
    method: 'POST',
    body: {
      document_type: documentType,
      filename: file.name,
      content_type: file.type || 'application/octet-stream',
      size_bytes: file.size,
    },
  })
  await uploadToSignedUrl(start.upload_url, file, start.upload_headers)
  return apiFetch<ApiDocument>(`/v1/doctors/me/documents/${start.document.id}/confirm`, { method: 'POST' })
}

export function updateDoctorProfile(body: DoctorProfileUpdate) {
  return apiFetch<ApiDoctorMe>('/v1/doctors/me', { method: 'PATCH', body })
}

export async function uploadDoctorPhoto(file: File) {
  const start = await apiFetch<{
    document: ApiDocument
    upload_url: string
    upload_headers: Record<string, string>
  }>('/v1/doctors/me/photo', {
    method: 'POST',
    body: { filename: file.name, content_type: file.type || 'application/octet-stream', size_bytes: file.size },
  })
  await uploadToSignedUrl(start.upload_url, file, start.upload_headers)
  return apiFetch<ApiDoctorMe>(`/v1/doctors/me/photo/${start.document.id}/confirm`, { method: 'POST' })
}

export function removeDoctorPhoto() {
  return apiFetch<void>('/v1/doctors/me/photo', { method: 'DELETE' })
}

/** Send verified-detail changes for review. A new request replaces any pending one. */
export function requestChange(body: ChangeRequestBody) {
  return apiFetch<ApiChangeRequest>('/v1/doctors/me/change-requests', { method: 'POST', body })
}

export function cancelChangeRequest(id: string) {
  return apiFetch<void>(`/v1/doctors/me/change-requests/${id}`, { method: 'DELETE' })
}

export function submitForReview() {
  return apiFetch<ApiDoctorMe>('/v1/doctors/me/submit', { method: 'POST' })
}

export function getNotifications() {
  return apiFetch<ApiNotification[]>('/v1/doctors/me/notifications')
}

export function markNotificationRead(id: string) {
  return apiFetch<void>(`/v1/doctors/me/notifications/${id}/read`, { method: 'POST' })
}

// --- public search ------------------------------------------------------------------------------

export function searchDoctors(params: { subspeciality?: string; q?: string; limit?: number } = {}) {
  return apiFetch<{ items: ApiDoctorPublic[]; total: number }>('/v1/search/doctors', {
    query: { limit: 50, ...params },
  })
}

export function getPublicDoctor(id: string) {
  return apiFetch<ApiDoctorPublic>(`/v1/search/doctors/${id}`)
}

function textOf(v: unknown): string | undefined {
  return typeof v === 'string' && v.trim() ? v : undefined
}

function listOf(v: unknown): string[] | undefined {
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : undefined
}

/** Shape a backend doctor into the frontend's DoctorProfile so existing cards and pages render it. */
export function toDoctorProfile(d: ApiDoctorPublic): DoctorProfile {
  const primary = d.subspecialities.find((s) => s.is_primary) ?? d.subspecialities[0]
  const x = d.profile_extras ?? {}
  return {
    id: d.id,
    name: practitionerName(d),
    subspeciality: primary?.name ?? '',
    yearsExperience: d.years_experience,
    pgCollege: d.pg_college ?? '',
    workingHospital: d.working_hospital ?? '',
    fee: d.fee_paise != null ? Math.round(d.fee_paise / 100) : 0,
    rating: 0, // reviews come with the parent flow
    consultationCount: 0,
    languages: d.languages,
    city: d.city ?? 'Online',
    bio: d.bio ?? '',
    imageUrl: d.photo_url ?? undefined,
    tagline: textOf(x.tagline),
    laymanDescription: textOf(x.plain_language_description),
    interests: listOf(x.interests),
    achievements: listOf(x.achievements),
    hashtags: listOf(x.hashtags),
    catchMeAt: textOf(x.catch_me_at),
    availability: [], // availability comes with the booking flow
  }
}
