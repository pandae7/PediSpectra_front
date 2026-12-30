/** Doctor schedule, public slots, appointments and admin holidays (backend migration 0007). */
import { apiFetch } from './client'

// --- types --------------------------------------------------------------------------------------

/** One time range on a weekday. Minutes after midnight in the doctor's time zone (India time). */
export interface ApiWindow {
  weekday: number // 1 Monday .. 7 Sunday
  start_minute: number
  end_minute: number
}

export interface ApiAvailability {
  timezone: string
  slot_minutes: number
  booking_horizon_days: number
  min_notice_minutes: number
  windows: ApiWindow[]
}

export interface ApiDayOff {
  id: string
  start_date: string // YYYY-MM-DD
  end_date: string
  note: string | null
}

export interface ApiAffectedBooking {
  id: string
  starts_at: string
  child_name: string
}

export interface ApiDayOffResult {
  day_off: ApiDayOff | null // null for a preview
  affected: ApiAffectedBooking[]
}

export interface ApiSlot {
  starts_at: string
  ends_at: string
  taken: boolean
}

export interface ApiDay {
  date: string
  status: 'open' | 'closed' | 'day_off' | 'holiday'
  holiday_name: string | null
  slots: ApiSlot[]
}

export interface ApiDoctorSlots {
  doctor_id: string
  timezone: string
  slot_minutes: number
  days: ApiDay[]
}

export type AppointmentStatus =
  | 'held'
  | 'confirmed'
  | 'needs_reschedule'
  | 'completed'
  | 'cancelled'
  | 'expired'
  | 'no_show'

export interface ApiAppointment {
  id: string
  status: AppointmentStatus
  starts_at: string
  ends_at: string
  slot_minutes: number
  fee_paise: number
  hold_expires_at: string | null
  flag_reason: 'doctor_day_off' | 'public_holiday' | null
  child: { id: string; full_name: string; nickname: string | null; date_of_birth: string }
  doctor: { id: string; name: string }
  parent: { id: string; name: string }
  subspeciality: string
  subspeciality_name: string
  can_join: boolean
  payment_provider: string | null
  preconsult_submitted: boolean
  join_opens_at: string | null
  demo_join: boolean
  prescription_issued: boolean
}

export interface ApiDoctorAppointments {
  upcoming: number
  total: number
  completed: number
  needs_reschedule: number
  items: ApiAppointment[]
}

export interface ApiHoliday {
  id: string
  holiday_date: string
  name: string
}

// --- doctor schedule ----------------------------------------------------------------------------

export function getMyAvailability() {
  return apiFetch<ApiAvailability>('/v1/doctors/me/availability')
}

export function saveMyWeek(windows: ApiWindow[]) {
  return apiFetch<ApiAvailability>('/v1/doctors/me/availability', { method: 'PUT', body: { windows } })
}

export function getMyPreview(start?: string, days = 7) {
  return apiFetch<ApiDoctorSlots>('/v1/doctors/me/availability/preview', { query: { start, days } })
}

export function getMyDaysOff() {
  return apiFetch<ApiDayOff[]>('/v1/doctors/me/days-off')
}

/** preview=true lists bookings on those dates without saving. */
export function addDayOff(body: { start_date: string; end_date?: string; note?: string }, preview = false) {
  return apiFetch<ApiDayOffResult>('/v1/doctors/me/days-off', {
    method: 'POST',
    body,
    query: { preview: preview ? 'true' : undefined },
  })
}

export function removeDayOff(id: string) {
  return apiFetch<void>(`/v1/doctors/me/days-off/${id}`, { method: 'DELETE' })
}

export function getMyAppointments() {
  return apiFetch<ApiDoctorAppointments>('/v1/doctors/me/appointments')
}

// --- public slots -------------------------------------------------------------------------------

export function getDoctorSlots(doctorId: string, start?: string, days = 28) {
  return apiFetch<ApiDoctorSlots>(`/v1/search/doctors/${doctorId}/slots`, { query: { start, days } })
}

export function getNextAvailable(doctorIds: string[]) {
  return apiFetch<Record<string, string | null>>('/v1/search/next-available', {
    query: { doctor_ids: doctorIds.join(',') },
  })
}

// --- admin holidays -----------------------------------------------------------------------------

export function listHolidays(year?: number) {
  return apiFetch<ApiHoliday[]>('/v1/admin/holidays', { query: { year } })
}

export function addHoliday(holiday_date: string, name: string) {
  return apiFetch<{ holiday: ApiHoliday; flagged_bookings: number }>('/v1/admin/holidays', {
    method: 'POST',
    body: { holiday_date, name },
  })
}

export function removeHoliday(id: string) {
  return apiFetch<void>(`/v1/admin/holidays/${id}`, { method: 'DELETE' })
}

// --- display helpers ----------------------------------------------------------------------------

const IST = 'Asia/Kolkata'

export function minutesToHHMM(m: number): string {
  const h = Math.floor(m / 60)
  const mm = m % 60
  return `${String(h).padStart(2, '0')}:${String(mm).padStart(2, '0')}`
}

/** "10:30" -> 630. Returns null for anything that isn't HH:MM. */
export function hhmmToMinutes(s: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(s.trim())
  if (!m) return null
  const h = Number(m[1])
  const mm = Number(m[2])
  if (h > 24 || mm > 59 || (h === 24 && mm !== 0)) return null
  return h * 60 + mm
}

export function fmtTime(iso: string, timeZone = IST): string {
  return new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', timeZone })
}

export function fmtDay(isoOrDate: string, timeZone = IST): string {
  const d = isoOrDate.length === 10 ? new Date(`${isoOrDate}T12:00:00+05:30`) : new Date(isoOrDate)
  return d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone })
}

/** Today's date in India time as YYYY-MM-DD. */
export function todayIST(): string {
  return new Date().toLocaleDateString('en-CA', { timeZone: IST })
}

export function ageLabel(dob: string): string {
  const birth = new Date(`${dob}T00:00:00+05:30`)
  const now = new Date()
  let months = (now.getFullYear() - birth.getFullYear()) * 12 + (now.getMonth() - birth.getMonth())
  if (now.getDate() < birth.getDate()) months -= 1
  if (months < 24) return `${Math.max(months, 0)} m`
  return `${Math.floor(months / 12)} y`
}
