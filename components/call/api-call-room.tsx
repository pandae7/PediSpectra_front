'use client'
import { useEffect, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { ArrowLeft, Video } from 'lucide-react'
import { apiFetch, errorMessage } from '@/lib/api/client'

export interface ApiJoin {
  room_url: string
  token: string
  expires_at: string
  display_name: string
}

export function joinAsParent(appointmentId: string) {
  return apiFetch<ApiJoin>(`/v1/appointments/${appointmentId}/join`, { method: 'POST' })
}

export function joinAsDoctor(appointmentId: string) {
  return apiFetch<ApiJoin>(`/v1/doctors/me/appointments/${appointmentId}/join`, { method: 'POST' })
}

/**
 * The consultation's video call (Daily Prebuilt in an iframe). The backend decides who may join
 * and hands out a token for this room only; the media goes straight between the browsers and
 * Daily, never through our servers.
 */
export function CallRoom({
  appointmentId,
  role,
  backHref,
  side,
  wideSide = false,
}: {
  appointmentId: string
  role: 'parent' | 'doctor'
  backHref: string
  side?: ReactNode
  wideSide?: boolean
}) {
  const [join, setJoin] = useState<ApiJoin | null>(null)
  const [error, setError] = useState('')
  const [started, setStarted] = useState(false)

  const start = async () => {
    setError('')
    try {
      setJoin(await (role === 'doctor' ? joinAsDoctor(appointmentId) : joinAsParent(appointmentId)))
      setStarted(true)
    } catch (e) {
      setError(errorMessage(e))
    }
  }

  // Join straight away; the browser then asks for camera and microphone.
  useEffect(() => {
    void start()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [appointmentId, role])

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="flex items-center justify-between border-b border-border px-4 py-3">
        <Link href={backHref} className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> Leave
        </Link>
        <span className="flex items-center gap-2 text-sm font-semibold text-foreground">
          <Video className="h-4 w-4 text-primary" /> Consultation
        </span>
        <span className="w-16" />
      </header>
      <div className="flex flex-1 flex-col lg:flex-row">
        <div className="flex min-h-[60vh] flex-1 items-center justify-center bg-black">
          {join ? (
            <iframe
              title="Video consultation"
              src={`${join.room_url}?t=${encodeURIComponent(join.token)}`}
              allow="camera; microphone; fullscreen; display-capture; autoplay"
              className="h-full min-h-[60vh] w-full border-0"
            />
          ) : (
            <div className="max-w-sm px-4 text-center">
              {error ? (
                <>
                  <p className="text-sm text-white">{error}</p>
                  <button onClick={start} className="mt-4 h-10 rounded-lg bg-primary px-5 text-sm font-medium text-primary-foreground">
                    Try again
                  </button>
                </>
              ) : (
                <p className="text-sm text-white/70">{started ? 'Connecting...' : 'Getting your room ready...'}</p>
              )}
            </div>
          )}
        </div>
        {side && (
          <aside className={`w-full overflow-y-auto border-t border-border p-4 lg:max-h-[calc(100vh-57px)] lg:border-l lg:border-t-0 ${wideSide ? 'lg:w-[30rem]' : 'lg:w-96'}`}>
            {side}
          </aside>
        )}
      </div>
    </div>
  )
}
