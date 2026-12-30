'use client'
import { useCallback, useEffect, useState } from 'react'
import { Trash2 } from 'lucide-react'
import { AdminGate } from '@/components/admin/admin-gate'
import { errorMessage } from '@/lib/api/client'
import { addHoliday, fmtDay, listHolidays, removeHoliday, type ApiHoliday } from '@/lib/api/schedule-api'

const inputCls =
  'h-10 rounded-lg border border-border bg-background px-3 text-sm text-foreground focus:border-primary focus:outline-none'

function Holidays() {
  const thisYear = new Date().getFullYear()
  const [year, setYear] = useState(thisYear + (new Date().getMonth() === 11 ? 1 : 0))
  const [items, setItems] = useState<ApiHoliday[] | null>(null)
  const [day, setDay] = useState('')
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  const load = useCallback(() => {
    setItems(null)
    listHolidays(year)
      .then(setItems)
      .catch((e) => setError(errorMessage(e)))
  }, [year])
  useEffect(load, [load])

  const add = async () => {
    if (!day || name.trim().length < 2) {
      setError('Pick a date and enter a name.')
      return
    }
    setBusy(true)
    setError('')
    setMessage('')
    try {
      const r = await addHoliday(day, name.trim())
      setMessage(
        r.flagged_bookings > 0
          ? `Added. ${r.flagged_bookings} booking(s) on that date were sent back to parents to reschedule.`
          : 'Added. No bookings were affected.',
      )
      setDay('')
      setName('')
      if (Number(day.slice(0, 4)) === year) load()
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  const remove = async (h: ApiHoliday) => {
    if (!window.confirm(`Remove ${h.name} (${fmtDay(h.holiday_date)})? Doctors' regular slots return on that date.`)) return
    setError('')
    try {
      await removeHoliday(h.id)
      load()
    } catch (e) {
      setError(errorMessage(e))
    }
  }

  return (
    <div className="max-w-3xl">
      <h1 className="text-2xl font-bold text-foreground">Public holidays</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        One national list. No doctor has slots on these dates. Adding a holiday sends any bookings on that date back to
        the parents to reschedule. The 2027 list was taken from the central-government gazetted holidays; please check it.
      </p>

      <div className="mt-5 flex flex-wrap items-end gap-2 rounded-xl border border-border bg-card p-4">
        <label className="text-xs text-muted-foreground">
          Date
          <input type="date" value={day} onChange={(e) => setDay(e.target.value)} className={`${inputCls} mt-1 block`} />
        </label>
        <label className="min-w-0 flex-1 text-xs text-muted-foreground">
          Name
          <input value={name} maxLength={100} onChange={(e) => setName(e.target.value)} placeholder="e.g. Ugadi" className={`${inputCls} mt-1 block w-full`} />
        </label>
        <button onClick={add} disabled={busy} className="h-10 rounded-lg bg-primary px-5 text-sm font-medium text-primary-foreground disabled:opacity-50">
          Add holiday
        </button>
      </div>
      {message && <p className="mt-3 text-sm text-primary">{message}</p>}
      {error && <p className="mt-3 text-sm text-destructive">{error}</p>}

      <div className="mt-6 flex items-center gap-2">
        {[thisYear, thisYear + 1].map((y) => (
          <button
            key={y}
            onClick={() => setYear(y)}
            className={`rounded-full border px-3 py-1.5 text-sm ${y === year ? 'border-primary bg-primary/10 text-foreground' : 'border-border text-muted-foreground'}`}
          >
            {y}
          </button>
        ))}
      </div>
      <ul className="mt-3 divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
        {items === null && <li className="p-4 text-sm text-muted-foreground">Loading...</li>}
        {items?.length === 0 && <li className="p-4 text-sm text-muted-foreground">No holidays for {year}.</li>}
        {items?.map((h) => (
          <li key={h.id} className="flex items-center justify-between gap-3 px-4 py-3">
            <span className="text-sm text-foreground">
              <span className="inline-block w-32 text-muted-foreground">{fmtDay(h.holiday_date)}</span>
              {h.name}
            </span>
            <button onClick={() => remove(h)} aria-label={`Remove ${h.name}`} className="p-1 text-muted-foreground hover:text-destructive">
              <Trash2 className="h-4 w-4" />
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

export default function AdminHolidaysPage() {
  return (
    <AdminGate>
      <Holidays />
    </AdminGate>
  )
}
