/** Admin (reviewer) calls: sign in, review queue, application detail, decisions. */
import { apiFetch, setToken } from './client'
import type { ApiChangeRequest, ApiMe, VerificationStatus } from './doctor-api'

export interface AdminQueueItem {
  id: string
  full_name: string
  email: string | null
  verification_status: VerificationStatus
  primary_subspeciality: string | null
  registration: string | null
  possible_duplicate: boolean
  submitted_at: string | null
}

export interface AdminDoctorDetail {
  id: string
  email: string | null
  phone: string | null
  full_name: string
  years_experience: number
  pg_college: string | null
  working_hospital: string | null
  city: string | null
  languages: string[]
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
  documents: {
    id: string
    document_type: string
    original_filename: string
    upload_status: string
    review_status: string
    view_url: string | null
  }[]
  history: { from_status: string | null; to_status: string; note: string | null; at: string }[]
}

export type AdminDecision = 'approve' | 'request_changes' | 'reject' | 'suspend' | 'reinstate'

export async function verifyAdminOtp(email: string, code: string) {
  const res = await apiFetch<{ user: ApiMe; token: string }>('/v1/auth/otp/verify', {
    method: 'POST',
    body: { email, code, role: 'admin' },
  })
  setToken(res.token)
  return res
}

export function listApplications(status: VerificationStatus) {
  return apiFetch<AdminQueueItem[]>('/v1/admin/doctors', { query: { status, limit: 200 } })
}

/** Document links in the result are valid for about 10 minutes; reload to get fresh ones. */
export function getApplication(id: string) {
  return apiFetch<AdminDoctorDetail>(`/v1/admin/doctors/${id}`)
}

export function decide(id: string, decision: AdminDecision, note?: string) {
  return apiFetch<{ id: string; verification_status: VerificationStatus }>(
    `/v1/admin/doctors/${id}/decision`,
    { method: 'POST', body: { decision, note: note?.trim() || undefined } },
  )
}

// --- change requests (approved doctors changing verified details) -------------------------------

export type ChangeRequestStatus = ApiChangeRequest['status']

export interface AdminChangeRequestItem extends ApiChangeRequest {
  doctor_id: string
  doctor_name: string
  doctor_email: string | null
}

export function listChangeRequests(status: ChangeRequestStatus) {
  return apiFetch<AdminChangeRequestItem[]>('/v1/admin/change-requests', { query: { status, limit: 200 } })
}

/** A note is required when rejecting. */
export function decideChange(id: string, decision: 'approve' | 'reject', note?: string) {
  return apiFetch<ApiChangeRequest>(`/v1/admin/change-requests/${id}/decision`, {
    method: 'POST',
    body: { decision, note: note?.trim() || undefined },
  })
}
