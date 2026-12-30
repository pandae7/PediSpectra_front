'use client'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { AlertTriangle, ChevronLeft, ChevronRight, Plus, X } from 'lucide-react'
import { ApiDoctorShell } from '@/components/doctor/api-doctor-shell'
import { errorMessage } from '@/lib/api/client'
import {
  addDayOff,
  fmtDay,
  fmtTime,
  getMyAvailability,
  getMyDaysOff,
  getMyPreview,
  hhmmToMinutes,
  minutesToHHMM,
  removeDayOff,
  saveMyWeek,
  todayIST,
  type ApiAffectedBooking,
  type ApiAvailability,
  type ApiDay,
  type ApiDayOff,
  type ApiWindow,
} from '@/lib/api/schedule-api'

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
const MAX_PER_DAY = 6

type Range = { start: string; end: string }
type Week = Record<number, { on: boolean; ranges: Range[] }>

function toWeek(windows: ApiWindow[]): Week {
  const week: Week = {}
  for (let d = 1; d <= 7; d++) week[d] = { on: false, ranges: [] }
  for (const w of windows) {
    week[w.weekday].on = true
    week[w.weekday].ranges.push({ start: minutesToHHMM(w.start_minute), end: minutesToHHMM(w.end_minute) })
  }
  return week
}

/** Validates and converts the editor state. Returns an error message or the windows. */
function fromWeek(week: Week): { windows: ApiWindow[] } | { error: string } {
  const windows: ApiWindow[] = []
  for (let d = 1; d <= 7; d++) {
    const day = week[d]
    if (!day.on) continue
    const parsed = day.ranges.map((r) => ({ s: hhmmToMinutes(r.start), e: hhmmToMinutes(r.end === '00:00' ? '24:00' : r.end) }))
    for (const p of parsed) {
      if (p.s === null || p.e === null) return { error: `${DAYS[d - 1]}: enter times like 10:00.` }
      if (p.s % 5 || p.e % 5) return { error: `${DAYS[d - 1]}: use times on 5-minute marks.` }
      if (p.e - p.s < 15) return { error: `${DAYS[d - 1]}: each range must be at least 15 minutes.` }
    }
    const sorted = [...parsed].sort((a, b) => (a.s ?? 0) - (b.s ?? 0))
    for (let i = 1; i < sorted.length; i++) {
      if ((sorted[i].s ?? 0) < (sorted[i - 1].e ?? 0)) return { error: `${DAYS[d - 1]}: time ranges overlap.` }
    }
    for (const p of sorted) windows.push({ weekday: d, start_minute: p.s ?? 0, end_minute: p.e ?? 0 })
  }
  return { windows }
}

const inputCls =
  'h-9 rounded-lg border border-border bg-background px-2 text-sm text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20'

function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => onChange(!on)}
      className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${on ? 'bg-primary' : 'bg-muted'}`}
    >
      <span className={`absolute top-1 h-4 w-4 rounded-full bg-background transition-all ${on ? 'left-6' : 'left-1'}`} />
    </button>
  )
}

// --- weekly hours ---------------------------------------------------------------------------

function WeeklyHours({ availability, onSaved }: { availability: ApiAvailability; onSaved: () => void }) {
  const [week, setWeek] = useState<Week>(() => toWeek(availability.windows))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)

  const update = (d: number, fn: (day: Week[number]) => Week[number]) => {
    setWeek((w) => ({ ...w, [d]: fn(w[d]) }))
    setSaved(false)
  }

  const copyMonday = () => {
    setWeek((w) => {
      const next = { ...w }
      for (let d = 2; d <= 5; d++) next[d] = { on: w[1].on, ranges: w[1].ranges.map((r) => ({ ...r })) }
      return next
    })
    setSaved(false)
  }

  const save = async () => {
    const result = fromWeek(week)
    if ('error' in result) {
      setError(result.error)
      return
    }
    setBusy(true)
    setError('')
    try {
      await saveMyWeek(result.windows)
      setSaved(true)
      onSaved()
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="rounded-2xl border border-border bg-card p-6">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold text-foreground">Weekly hours</h2>
        <div className="flex items-center gap-3">
          {saved && <span className="text-sm text-primary">Saved</span>}
          <button
            onClick={save}
            disabled={busy}
            className="h-10 rounded-lg bg-primary px-5 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
          >
            {busy ? 'Saving...' : 'Save weekly hours'}
          </button>
        </div>
      </div>
      <ul className="divide-y divide-border">
        {DAYS.map((name, i) => {
          const d = i + 1
          const day = week[d]
          return (
            <li key={name} className="flex items-start gap-4 py-3">
              <span className="w-24 shrink-0 pt-2 text-sm font-medium text-foreground">{name}</span>
              <div className="flex flex-1 flex-wrap items-center gap-2">
                {!day.on && <span className="pt-2 text-sm text-muted-foreground">Not available</span>}
                {day.on &&
                  day.ranges.map((r, ri) => (
                    <span key={ri} className="flex items-center gap-1.5 rounded-lg border border-border bg-background px-2 py-1">
                      <input
                        type="time"
                        step={300}
                        value={r.start}
                        aria-label={`${name} start`}
                        onChange={(e) =>
                          update(d, (x) => ({ ...x, ranges: x.ranges.map((y, yi) => (yi === ri ? { ...y, start: e.target.value } : y)) }))
                        }
                        className={inputCls}
                      />
                      <span className="text-muted-foreground">–</span>
                      <input
                        type="time"
                        step={300}
                        value={r.end}
                        aria-label={`${name} end`}
                        onChange={(e) =>
                          update(d, (x) => ({ ...x, ranges: x.ranges.map((y, yi) => (yi === ri ? { ...y, end: e.target.value } : y)) }))
                        }
                        className={inputCls}
                      />
                      <button
                        onClick={() => update(d, (x) => ({ ...x, ranges: x.ranges.filter((_, yi) => yi !== ri) }))}
                        aria-label="Remove time range"
                        className="p-1 text-muted-foreground hover:text-foreground"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </span>
                  ))}
                {day.on && day.ranges.length < MAX_PER_DAY && (
                  <button
                    onClick={() =>
                      update(d, (x) => ({
                        ...x,
                        ranges: [...x.ranges, x.ranges.length ? { start: '17:00', end: '20:00' } : { start: '10:00', end: '13:00' }],
                      }))
                    }
                    className="flex items-center gap-1 text-sm text-primary hover:underline"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add hours
                  </button>
                )}
              </div>
              <div className="pt-1.5">
                <Toggle
                  on={day.on}
                  label={`${name} available`}
                  onChange={(on) => update(d, (x) => ({ on, ranges: on && x.ranges.length === 0 ? [{ start: '10:00', end: '13:00' }] : x.ranges }))}
                />
              </div>
            </li>
          )
        })}
      </ul>
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <button onClick={copyMonday} className="text-primary hover:underline">
          Copy Monday to Tuesday–Friday
        </button>
        <span>Ranges cannot overlap and must be at least 15 minutes. Saving never moves consultations already booked.</span>
      </div>
      {error && <p className="mt-3 text-sm text-destructive">{error}</p>}
    </section>
  )
}

// --- days off -------------------------------------------------------------------------------

function DaysOff({ onChanged }: { onChanged: () => void }) {
  const [items, setItems] = useState<ApiDayOff[]>([])
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  const [note, setNote] = useState('')
  const [affected, setAffected] = useState<ApiAffectedBooking[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const load = useCallback(() => {
    getMyDaysOff().then(setItems).catch((e) => setError(errorMessage(e)))
  }, [])
  useEffect(load, [load])

  const body = () => ({ start_date: start, end_date: end || undefined, note: note.trim() || undefined })

  const save = async () => {
    setBusy(true)
    setError('')
    try {
      await addDayOff(body())
      setStart('')
      setEnd('')
      setNote('')
      setAffected(null)
      load()
      onChanged()
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  const check = async () => {
    if (!start) {
      setError('Pick a date.')
      return
    }
    setBusy(true)
    setError('')
    try {
      const preview = await addDayOff(body(), true)
      if (preview.affected.length === 0) {
        setBusy(false)
        await save()
        return
      }
      setAffected(preview.affected)
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  const remove = async (id: string) => {
    setError('')
    try {
      await removeDayOff(id)
      load()
      onChanged()
    } catch (e) {
      setError(errorMessage(e))
    }
  }

  const today = todayIST()
  return (
    <section className="rounded-2xl border border-border bg-card p-6">
      <h2 className="mb-3 text-lg font-semibold text-foreground">Days off</h2>
      <div className="flex flex-wrap items-end gap-2">
        <label className="text-xs text-muted-foreground">
          From
          <input type="date" min={today} value={start} onChange={(e) => { setStart(e.target.value); setAffected(null) }} className={`${inputCls} mt-1 block`} />
        </label>
        <label className="text-xs text-muted-foreground">
          To (optional)
          <input type="date" min={start || today} value={end} onChange={(e) => { setEnd(e.target.value); setAffected(null) }} className={`${inputCls} mt-1 block`} />
        </label>
        <input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={100}
          placeholder="Note, e.g. Conference"
          className={`${inputCls} min-w-0 flex-1`}
        />
        <button onClick={check} disabled={busy || !!affected} className="h-9 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground disabled:opacity-50">
          Add
        </button>
      </div>

      {affected && (
        <div className="mt-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4">
          <p className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <AlertTriangle className="h-4 w-4 text-amber-500" />
            {affected.length === 1 ? '1 consultation is' : `${affected.length} consultations are`} booked on these dates
          </p>
          <ul className="mt-1 text-sm text-muted-foreground">
            {affected.map((a) => (
              <li key={a.id}>
                {a.child_name}, {fmtDay(a.starts_at)} {fmtTime(a.starts_at)}
              </li>
            ))}
          </ul>
          <p className="mt-1 text-xs text-muted-foreground">The parents will be asked to pick a new time or get a refund.</p>
          <div className="mt-3 flex gap-2">
            <button onClick={save} disabled={busy} className="h-9 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground disabled:opacity-50">
              Confirm day off
            </button>
            <button onClick={() => setAffected(null)} className="h-9 rounded-lg border border-border px-4 text-sm text-foreground">
              Cancel
            </button>
          </div>
        </div>
      )}

      <ul className="mt-4 divide-y divide-border">
        {items.map((d) => (
          <li key={d.id} className="flex items-center justify-between gap-3 py-2 text-sm">
            <span className="text-foreground">
              {d.start_date === d.end_date ? fmtDay(d.start_date) : `${fmtDay(d.start_date)} – ${fmtDay(d.end_date)}`}
              {d.note && <span className="ml-2 text-xs text-muted-foreground">{d.note}</span>}
            </span>
            <button onClick={() => remove(d.id)} aria-label="Remove day off" className="p-1 text-muted-foreground hover:text-foreground">
              <X className="h-4 w-4" />
            </button>
          </li>
        ))}
        {items.length === 0 && <li className="py-2 text-sm text-muted-foreground">No days off planned.</li>}
      </ul>
      {error && <p className="mt-3 text-sm text-destructive">{error}</p>}
    </section>
  )
}

// --- preview and holidays --------------------------------------------------------------------

function Preview({ days, offset, setOffset }: { days: ApiDay[]; offset: number; setOffset: (n: number) => void }) {
  const week = days.slice(offset, offset + 7)
  return (
    <section className="rounded-2xl border border-border bg-card p-6">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-lg font-semibold text-foreground">What parents will see</h2>
        <div className="flex items-center gap-1 text-sm text-muted-foreground">
          <button disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - 7))} className="rounded p-1 hover:text-foreground disabled:opacity-40" aria-label="Previous week">
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button disabled={offset + 7 >= days.length} onClick={() => setOffset(offset + 7)} className="rounded p-1 hover:text-foreground disabled:opacity-40" aria-label="Next week">
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
        {week.map((d) => (
          <div key={d.date}>
            <p className="mb-1.5 text-center text-xs font-medium text-muted-foreground">{fmtDay(d.date)}</p>
            {d.status === 'holiday' && (
              <p className="rounded-md bg-amber-500/10 px-1 py-4 text-center text-[11px] text-amber-600">{d.holiday_name}<br />No slots</p>
            )}
            {d.status === 'day_off' && <p className="rounded-md bg-destructive/10 px-1 py-4 text-center text-[11px] text-destructive">Day off</p>}
            {d.status === 'closed' && <p className="rounded-md bg-muted/40 px-1 py-4 text-center text-[11px] text-muted-foreground">No hours</p>}
            {d.status === 'open' && d.slots.length === 0 && (
              <p className="rounded-md bg-muted/40 px-1 py-4 text-center text-[11px] text-muted-foreground">No slots left</p>
            )}
            {d.status === 'open' && (
              <div className="max-h-56 space-y-1 overflow-y-auto">
                {d.slots.map((s) => (
                  <p
                    key={s.starts_at}
                    className={`rounded-md py-1 text-center text-[11px] ${s.taken ? 'bg-muted/40 text-muted-foreground line-through' : 'bg-primary/15 text-foreground'}`}
                  >
                    {fmtTime(s.starts_at)}
                  </p>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
      <p className="mt-3 text-xs text-muted-foreground">Struck-out times are already booked.</p>
    </section>
  )
}

function Rules({ availability, holidays }: { availability: ApiAvailability; holidays: ApiDay[] }) {
  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-border bg-card p-6">
        <h2 className="mb-3 text-lg font-semibold text-foreground">Booking rules</h2>
        <dl className="divide-y divide-dashed divide-border text-sm">
          <div className="flex justify-between py-2"><dt className="text-muted-foreground">Slot length</dt><dd className="font-semibold text-foreground">{availability.slot_minutes} min</dd></div>
          <div className="flex justify-between py-2"><dt className="text-muted-foreground">Parents can book up to</dt><dd className="font-semibold text-foreground">{Math.round(availability.booking_horizon_days / 7)} weeks ahead</dd></div>
          <div className="flex justify-between py-2"><dt className="text-muted-foreground">Minimum notice</dt><dd className="font-semibold text-foreground">{availability.min_notice_minutes >= 60 ? `${availability.min_notice_minutes / 60} hour` : `${availability.min_notice_minutes} min`}</dd></div>
        </dl>
        <p className="mt-2 text-xs text-muted-foreground">Set by One Roof Pediatrics. All times are India time.</p>
      </section>
      <section className="rounded-2xl border border-border bg-card p-6">
        <h2 className="mb-3 text-lg font-semibold text-foreground">Public holidays</h2>
        <ul className="divide-y divide-dashed divide-border text-sm">
          {holidays.map((h) => (
            <li key={h.date} className="flex justify-between gap-3 py-2">
              <span className="text-foreground">{fmtDay(h.date)} · {h.holiday_name}</span>
              <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-xs text-amber-600">No slots</span>
            </li>
          ))}
          {holidays.length === 0 && <li className="py-2 text-muted-foreground">None in the next 4 weeks.</li>}
        </ul>
        <p className="mt-2 text-xs text-muted-foreground">Holidays are set by the One Roof team.</p>
      </section>
    </div>
  )
}

function AvailabilityPage() {
  const [availability, setAvailability] = useState<ApiAvailability | null>(null)
  const [days, setDays] = useState<ApiDay[]>([])
  const [offset, setOffset] = useState(0)
  const [error, setError] = useState('')

  const loadPreview = useCallback(() => {
    getMyPreview(todayIST(), 28).then((p) => setDays(p.days)).catch((e) => setError(errorMessage(e)))
  }, [])

  useEffect(() => {
    getMyAvailability().then(setAvailability).catch((e) => setError(errorMessage(e)))
    loadPreview()
  }, [loadPreview])

  const holidays = useMemo(() => days.filter((d) => d.status === 'holiday'), [days])

  if (!availability) {
    return error ? <p className="text-destructive">{error}</p> : <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
  }
  return (
    <>
      <div>
        <h1 className="text-2xl font-bold text-foreground">Availability</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Your weekly hours repeat every week until you change them. All times are India time (IST).
        </p>
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <WeeklyHours availability={availability} onSaved={loadPreview} />
        </div>
        <Rules availability={availability} holidays={holidays} />
      </div>
      <DaysOff onChanged={loadPreview} />
      <Preview days={days} offset={offset} setOffset={setOffset} />
      {error && <p className="text-sm text-destructive">{error}</p>}
    </>
  )
}

export function ApiDoctorAvailability() {
  return <ApiDoctorShell>{() => <AvailabilityPage />}</ApiDoctorShell>
}
