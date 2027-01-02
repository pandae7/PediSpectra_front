'use client'
import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, CheckCircle2, UserRound } from 'lucide-react'
import { ApiError, errorMessage } from '@/lib/api/client'
import { getPublicDoctor, practitionerName, type ApiDoctorPublic } from '@/lib/api/doctor-api'
import { bookNow, childLabel, type ApiChild } from '@/lib/api/parent-api'
import { fmtDay, fmtTime, getDoctorSlots, type ApiAppointment, type ApiDay, type ApiSlot } from '@/lib/api/schedule-api'
import { ApiPatientShell, ChildAvatar } from '@/components/patient/api-patient-shell'

const IST = 'Asia/Kolkata'

function hourIST(iso: string): number {
  return Number(new Date(iso).toLocaleString('en-GB', { hour: '2-digit', hour12: false, timeZone: IST }))
}

function dateParts(isoDate: string) {
  const d = new Date(`${isoDate}T12:00:00+05:30`)
  return {
    weekday: d.toLocaleDateString('en-IN', { weekday: 'short', timeZone: IST }),
    day: d.toLocaleDateString('en-IN', { day: 'numeric', timeZone: IST }),
    month: d.toLocaleDateString('en-IN', { month: 'long', year: 'numeric', timeZone: IST }),
  }
}

const GROUPS: { label: string; test: (h: number) => boolean }[] = [
  { label: 'Morning', test: (h) => h < 12 },
  { label: 'Afternoon', test: (h) => h >= 12 && h < 17 },
  { label: 'Evening', test: (h) => h >= 17 },
]

function Booking({ doctorId, childrenList, active }: { doctorId: string; childrenList: ApiChild[]; active: ApiChild | null }) {
  const [doctor, setDoctor] = useState<ApiDoctorPublic | null>(null)
  const [days, setDays] = useState<ApiDay[] | null>(null)
  const [childId, setChildId] = useState(active?.id ?? childrenList[0]?.id ?? '')
  const [sub, setSub] = useState('')
  const [dayIdx, setDayIdx] = useState<number | null>(null)
  const [slot, setSlot] = useState<ApiSlot | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [booked, setBooked] = useState<ApiAppointment | null>(null)
  const [paying, setPaying] = useState(false)

  const loadSlots = () =>
    getDoctorSlots(doctorId)
      .then((s) => {
        setDays(s.days)
        setDayIdx((cur) => cur ?? Math.max(0, s.days.findIndex((d) => d.slots.length > 0)))
      })
      .catch((e) => setError(errorMessage(e)))

  useEffect(() => {
    getPublicDoctor(doctorId)
      .then((d) => {
        setDoctor(d)
        const primary = d.subspecialities.find((s) => s.is_primary) ?? d.subspecialities[0]
        setSub(primary?.slug ?? '')
      })
      .catch((e) => setError(errorMessage(e)))
    void loadSlots()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doctorId])

  const chosenSub = doctor?.subspecialities.find((s) => s.slug === sub)
  const fee = chosenSub?.fee_paise ?? doctor?.fee_paise ?? null
  const day = days && dayIdx !== null ? days[dayIdx] : null
  const grouped = useMemo(
    () => GROUPS.map((g) => ({ label: g.label, slots: (day?.slots ?? []).filter((s) => g.test(hourIST(s.starts_at))) })).filter((g) => g.slots.length),
    [day],
  )
  const child = childrenList.find((c) => c.id === childId) ?? null

  const book = async () => {
    if (!slot || !child || !sub) return
    setBusy(true)
    setError('')
    try {
      setBooked(await bookNow({ child_id: child.id, doctor_id: doctorId, subspeciality: sub, starts_at: slot.starts_at }))
    } catch (e) {
      if (e instanceof ApiError && ['slot_unavailable', 'slot_taken', 'child_busy'].includes(e.code)) {
        setSlot(null)
        setPaying(false)
        void loadSlots()
      }
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  if (booked) {
    return (
      <div className="mx-auto max-w-md space-y-5 text-center">
        <CheckCircle2 className="mx-auto h-14 w-14 text-primary" />
        <h1 className="text-2xl font-bold text-foreground">Consultation booked</h1>
        <div className="rounded-2xl border border-border bg-card p-5 text-left text-sm">
          <p className="font-semibold text-foreground">{booked.doctor.name}</p>
          <p className="text-muted-foreground">{booked.subspeciality_name}</p>
          <p className="mt-2 text-foreground">
            {fmtDay(booked.starts_at)} · {fmtTime(booked.starts_at)} · {booked.slot_minutes} min
          </p>
          <p className="text-foreground">For {booked.child.nickname || booked.child.full_name}</p>
          {booked.payment_provider === 'bypass' && <p className="mt-2 text-xs text-muted-foreground">Test booking: no payment was taken.</p>}
        </div>
        <p className="text-sm text-muted-foreground">Join from your consultations page 10 minutes before the start.</p>
        <div className="flex gap-3">
          <Link href="/patient/consultations" className="h-11 flex-1 rounded-lg bg-primary text-sm font-medium leading-[2.75rem] text-primary-foreground">
            My consultations
          </Link>
          <Link href="/patient/home" className="h-11 flex-1 rounded-lg border border-border text-sm leading-[2.75rem] text-foreground">
            Home
          </Link>
        </div>
      </div>
    )
  }

  if (paying && slot && child) {
    return (
      <div className="mx-auto max-w-md space-y-5">
        <button onClick={() => setPaying(false)} className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> Change time
        </button>
        <h1 className="text-2xl font-bold text-foreground">Review and pay</h1>
        <div className="space-y-2 rounded-2xl border border-border bg-card p-5 text-sm">
          <div className="flex justify-between gap-3"><span className="text-muted-foreground">Doctor</span><span className="text-right text-foreground">{doctor ? practitionerName(doctor) : ''}</span></div>
          <div className="flex justify-between gap-3"><span className="text-muted-foreground">For</span><span className="text-right text-foreground">{childLabel(child)}</span></div>
          <div className="flex justify-between gap-3"><span className="text-muted-foreground">Consultation</span><span className="text-right text-foreground">{chosenSub?.name}</span></div>
          <div className="flex justify-between gap-3"><span className="text-muted-foreground">When</span><span className="text-right text-foreground">{fmtDay(slot.starts_at)}, {fmtTime(slot.starts_at)}</span></div>
          <div className="flex justify-between gap-3 border-t border-border pt-2 text-base"><span className="font-semibold text-foreground">Fee</span><span className="font-bold text-primary">{fee !== null ? `₹${Math.round(fee / 100)}` : '—'}</span></div>
        </div>
        <p className="rounded-xl border border-dashed border-border p-3 text-xs text-muted-foreground">
          Test mode: online payment (Razorpay) is not connected yet. Pressing Pay confirms the booking without taking any money.
        </p>
        {error && <p className="text-sm text-destructive">{error}</p>}
        <button onClick={book} disabled={busy} className="h-12 w-full rounded-xl bg-primary font-medium text-primary-foreground disabled:opacity-50">
          {busy ? 'Booking...' : `Pay ${fee !== null ? `₹${Math.round(fee / 100)}` : ''} (test)`}
        </button>
      </div>
    )
  }

  const month = day ? dateParts(day.date).month : ''
  return (
    <div className="mx-auto max-w-xl space-y-6">
      <Link href={`/doctors/${doctorId}`} className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> Back to profile
      </Link>

      {doctor && (
        <div className="flex items-center gap-3">
          {doctor.photo_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={doctor.photo_url} alt={doctor.full_name} className="h-12 w-12 rounded-full object-cover" />
          ) : (
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted">
              <UserRound className="h-6 w-6 text-muted-foreground" />
            </div>
          )}
          <div>
            <p className="font-semibold text-foreground">{practitionerName(doctor)}</p>
            <p className="text-sm text-muted-foreground">
              {chosenSub?.name ?? ''}
              {fee !== null ? ` · ₹${Math.round(fee / 100)}` : ''}
            </p>
          </div>
        </div>
      )}

      {childrenList.length === 0 ? (
        <p className="rounded-xl border border-border bg-card p-4 text-sm text-foreground">
          Add your child first.{' '}
          <Link href="/patient/children/new" className="text-primary hover:underline">
            Add a child
          </Link>
        </p>
      ) : (
        <section>
          <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">For</h2>
          <div className="flex flex-wrap gap-2">
            {childrenList.map((c, i) => (
              <button
                key={c.id}
                onClick={() => setChildId(c.id)}
                className={`flex items-center gap-2 rounded-full border py-1 pl-1 pr-3 text-sm ${c.id === childId ? 'border-primary bg-primary/10 text-foreground' : 'border-border text-muted-foreground'}`}
              >
                <ChildAvatar child={c} index={i} size={28} />
                {childLabel(c)}
              </button>
            ))}
          </div>
        </section>
      )}

      {doctor && doctor.subspecialities.length > 1 && (
        <section>
          <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Consult for</h2>
          <div className="flex flex-wrap gap-2">
            {doctor.subspecialities.map((s) => (
              <button
                key={s.slug}
                onClick={() => setSub(s.slug)}
                className={`rounded-full border px-3 py-1.5 text-sm ${s.slug === sub ? 'border-primary bg-primary/10 text-foreground' : 'border-border text-muted-foreground'}`}
              >
                {s.name}
                {s.fee_paise !== null ? ` · ₹${Math.round(s.fee_paise / 100)}` : ''}
              </button>
            ))}
          </div>
        </section>
      )}

      <section>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Date</h2>
          <span className="text-xs text-muted-foreground">swipe →</span>
        </div>
        {month && <p className="mb-2 text-sm font-semibold text-foreground">{month}</p>}
        {days === null && !error && <p className="text-sm text-muted-foreground">Loading...</p>}
        {days && days.every((d) => d.slots.length === 0) && (
          <p className="rounded-xl border border-border bg-card p-4 text-sm text-muted-foreground">No free slots in the next 4 weeks. Try another doctor.</p>
        )}
        <div className="-mx-4 flex snap-x gap-2 overflow-x-auto px-4 pb-2">
          {(days ?? []).map((d, i) => {
            const p = dateParts(d.date)
            const free = d.slots.length
            const selected = i === dayIdx
            return (
              <button
                key={d.date}
                disabled={free === 0}
                onClick={() => {
                  setDayIdx(i)
                  setSlot(null)
                }}
                className={`w-[52px] shrink-0 snap-start rounded-xl border py-2 text-center ${
                  selected ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card text-foreground'
                } ${free === 0 ? 'opacity-35' : ''}`}
              >
                <span className={`block text-[11px] ${selected ? '' : 'text-muted-foreground'}`}>{p.weekday}</span>
                <span className="block text-lg font-bold leading-tight">{p.day}</span>
                <span className={`block text-[10px] ${selected ? '' : 'text-primary'}`}>{i === 0 ? 'Today' : free > 0 ? free : '–'}</span>
              </button>
            )
          })}
        </div>
      </section>

      {day && day.slots.length > 0 && (
        <section className="space-y-4">
          {grouped.map((g) => (
            <div key={g.label}>
              <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{g.label}</h2>
              <div className="grid grid-cols-4 gap-2">
                {g.slots.map((s) => (
                  <button
                    key={s.starts_at}
                    onClick={() => setSlot(s)}
                    className={`rounded-lg border py-2 text-sm ${
                      slot?.starts_at === s.starts_at ? 'border-primary bg-primary font-semibold text-primary-foreground' : 'border-border bg-card text-foreground'
                    }`}
                  >
                    {fmtTime(s.starts_at)}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </section>
      )}

      {error && <p className="text-sm text-destructive">{error}</p>}
      <button
        onClick={() => {
          setError('')
          setPaying(true)
        }}
        disabled={!slot || !child || !sub}
        className="sticky bottom-4 h-12 w-full rounded-xl bg-primary font-medium text-primary-foreground shadow-lg disabled:opacity-50"
      >
        {slot ? `Continue: ${fmtDay(slot.starts_at)}, ${fmtTime(slot.starts_at)}` : 'Pick a time'}
      </button>
    </div>
  )
}

export function ApiBooking({ doctorId }: { doctorId: string }) {
  return (
    <ApiPatientShell>
      {({ parent, activeChild }) => <Booking doctorId={doctorId} childrenList={parent.children} active={activeChild} />}
    </ApiPatientShell>
  )
}
