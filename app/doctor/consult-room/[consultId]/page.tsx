'use client'
import { isApiMode } from '@/lib/api/client'
import { CallRoom } from '@/components/call/api-call-room'
import { PreconsultPanel } from '@/components/doctor/api-doctor-dashboard'
import { ApiPrescriptionEditor } from '@/components/prescription/api-prescription'

import { useState, useEffect } from 'react'
import { useRouter, useParams } from 'next/navigation'
import {
  Camera,
  CameraOff,
  FileText,
  Mic,
  MicOff,
  Monitor,
  Pen,
  Phone,
  Save,
  Users,
} from 'lucide-react'
import { useDoctor } from '@/lib/doctor-context'
import { Whiteboard } from '@/components/consultation/whiteboard'
import { GrowthChart } from '@/components/consultation/growth-chart'
import { cn } from '@/lib/utils'

interface DoctorNotes {
  chiefComplaints: string
  historyOfPresentIllness: string
  diagnosis: string
  treatmentPlan: string
  followUp: string
  summary: string
}

function MockDoctorConsultRoomPage() {
  const router = useRouter()
  const params = useParams()
  const consultId = params.consultId as string
  const { currentDoctor, consultations, completeConsultation, isLoading } = useDoctor()

  const [micOn, setMicOn] = useState(true)
  const [cameraOn, setCameraOn] = useState(true)
  const [activePanel, setActivePanel] = useState<'notes' | 'whiteboard' | 'growth' | 'files'>('notes')
  const [timer, setTimer] = useState(0)
  const [notesSaved, setNotesSaved] = useState(false)
  const [roomUrl, setRoomUrl] = useState<string | null>(null)
  const [videoLoading, setVideoLoading] = useState(true)
  const [videoError, setVideoError] = useState<string | null>(null)

  const [notes, setNotes] = useState<DoctorNotes>({
    chiefComplaints: '',
    historyOfPresentIllness: '',
    diagnosis: '',
    treatmentPlan: '',
    followUp: '',
    summary: '',
  })

  const consult = consultations.find((c) => c.id === consultId)

  useEffect(() => {
    if (!isLoading && !currentDoctor) router.push('/login/doctor')
  }, [currentDoctor, isLoading, router])

  // Timer
  useEffect(() => {
    const interval = setInterval(() => setTimer((t) => t + 1), 1000)
    return () => clearInterval(interval)
  }, [])

  // Auto-save notes to localStorage
  useEffect(() => {
    const timeout = setTimeout(() => {
      try {
        localStorage.setItem(`pedispectra-notes-${consultId}`, JSON.stringify(notes))
      } catch {}
    }, 1000)
    return () => clearTimeout(timeout)
  }, [notes, consultId])

  // Load saved notes
  useEffect(() => {
    try {
      const saved = localStorage.getItem(`pedispectra-notes-${consultId}`)
      if (saved) setNotes(JSON.parse(saved))
    } catch {}
  }, [consultId])

  // Create Daily.co room on mount
  useEffect(() => {
    async function createRoom() {
      try {
        // Check if we already have a room URL for this consultation
        const storedUrl = localStorage.getItem(`pedispectra-room-${consultId}`)
        if (storedUrl) {
          setRoomUrl(storedUrl)
          setVideoLoading(false)
          return
        }

        const res = await fetch('/api/video/create-room', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ consultationId: consultId }),
        })

        if (!res.ok) {
          setVideoError('Could not create video room. Try refreshing.')
          setVideoLoading(false)
          return
        }

        const data = await res.json()
        if (data.mock) {
          // API key not configured
          setVideoError('Daily.co API key not configured on server.')
          setVideoLoading(false)
          return
        }

        setRoomUrl(data.url)
        localStorage.setItem(`pedispectra-room-${consultId}`, data.url)
        setVideoLoading(false)
      } catch {
        setVideoError('Failed to connect to video service.')
        setVideoLoading(false)
      }
    }

    if (currentDoctor && consult) {
      createRoom()
    }
  }, [consultId, currentDoctor, consult])

  if (isLoading || !currentDoctor || !consult) return null

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60)
    const s = seconds % 60
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`
  }

  const handleEndCall = () => {
    // Don't complete here — let the post-consult page handle it
    // Just save notes to localStorage for the post-consult page to pick up
    try {
      localStorage.setItem(`pedispectra-notes-${consultId}`, JSON.stringify(notes))
    } catch {}
    router.push(`/doctor/post-consult/${consultId}`)
  }

  const handleSaveNotes = () => {
    try {
      localStorage.setItem(`pedispectra-notes-${consultId}`, JSON.stringify(notes))
      setNotesSaved(true)
      setTimeout(() => setNotesSaved(false), 2000)
    } catch {}
  }

  // Mock pre-consult data from patient
  const preConsultData = consult.preConsultData as Record<string, unknown> | undefined
  const patientFiles = [
    { name: 'Previous prescription.pdf', type: 'pdf', imageUrl: '', viewUrl: '/mock-prescription.html' },
    { name: 'Lab report - CBC.pdf', type: 'pdf', imageUrl: '', viewUrl: '/mock-lab-report.html' },
    { name: 'Rash on left arm.jpg', type: 'image', imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/b/b0/Eczema-arms.jpg/320px-Eczema-arms.jpg', viewUrl: 'https://upload.wikimedia.org/wikipedia/commons/b/b0/Eczema-arms.jpg' },
  ]
  const patientInfo = {
    symptoms: 'Fever since 4 days, cough at night',
    medications: 'Paracetamol 250mg, Cetirizine 5ml',
    allergies: 'No known allergies',
    temperature: '101.2 F',
    weight: '14 kg',
  }

  return (
    <div className="flex h-screen flex-col bg-background">
      {/* Header */}
      <header className="flex items-center justify-between border-b border-border px-4 py-2">
        <div className="flex items-center gap-3">
          <div>
            <p className="text-sm font-semibold text-foreground">
              {consult.childName} — {consult.subspeciality}
            </p>
            <p className="text-xs text-muted-foreground">Parent: {consult.patientName}</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          {roomUrl && (
            <button
              onClick={() => {
                navigator.clipboard.writeText(roomUrl)
                alert('Invite link copied! Share it with the patient to join.')
              }}
              className="rounded-lg border border-border px-3 py-1 text-xs text-muted-foreground hover:text-foreground"
            >
              📋 Copy Invite Link
            </button>
          )}
          <span className="rounded-full bg-primary/15 px-3 py-1 text-xs font-medium text-primary">
            ● Live — {formatTime(timer)}
          </span>
        </div>
      </header>

      {/* Main layout: Desktop = 3 columns | Mobile = stacked */}
      <div className="flex flex-1 flex-col overflow-hidden lg:flex-row">
        {/* VIDEO PANEL — full width on mobile, 60% on desktop */}
        <div className="flex h-[40vh] flex-col border-b border-border lg:h-auto lg:w-[60%] lg:border-b-0 lg:border-r">
          <div className="relative flex-1 bg-muted/10">
            <div className="h-full w-full">
              {videoLoading ? (
                <div className="flex h-full items-center justify-center">
                  <div className="text-center">
                    <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
                    <p className="mt-3 text-sm text-muted-foreground">Connecting to video room...</p>
                  </div>
                </div>
              ) : roomUrl ? (
                <iframe
                  src={`${roomUrl}?t=${encodeURIComponent(currentDoctor.name)}&showLeaveButton=false&showFullscreenButton=true`}
                  allow="camera; microphone; fullscreen; display-capture"
                  className="h-full w-full border-0"
                  title="Video consultation"
                />
              ) : (
                <div className="flex h-full items-center justify-center">
                  <div className="text-center max-w-sm">
                    <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-primary/10 lg:h-28 lg:w-28">
                      <span className="text-2xl font-bold text-primary lg:text-4xl">
                        {consult.childName.charAt(0)}
                      </span>
                    </div>
                    <p className="mt-3 text-sm text-muted-foreground">
                      {videoError || 'Video room unavailable'}
                    </p>
                    <button
                      onClick={() => { setVideoLoading(true); setVideoError(null); window.location.reload() }}
                      className="mt-3 rounded-lg bg-primary px-4 py-2 text-xs font-medium text-primary-foreground"
                    >
                      Retry
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Controls bar */}
          <div className="flex items-center justify-center gap-3 border-t border-border bg-card px-4 py-2.5">
            <button
              onClick={() => setMicOn(!micOn)}
              className={cn(
                'flex h-10 w-10 items-center justify-center rounded-full transition-colors',
                micOn ? 'bg-muted text-foreground hover:bg-muted/80' : 'bg-destructive text-white'
              )}
              title={micOn ? 'Mute' : 'Unmute'}
            >
              {micOn ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
            </button>
            <button
              onClick={() => setCameraOn(!cameraOn)}
              className={cn(
                'flex h-10 w-10 items-center justify-center rounded-full transition-colors',
                cameraOn ? 'bg-muted text-foreground hover:bg-muted/80' : 'bg-destructive text-white'
              )}
              title={cameraOn ? 'Camera off' : 'Camera on'}
            >
              {cameraOn ? <Camera className="h-4 w-4" /> : <CameraOff className="h-4 w-4" />}
            </button>
            <button
              onClick={() => setActivePanel(activePanel === 'whiteboard' ? 'notes' : 'whiteboard')}
              className={cn(
                'flex h-10 w-10 items-center justify-center rounded-full transition-colors',
                activePanel === 'whiteboard'
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-muted text-foreground hover:bg-muted/80'
              )}
              title="Whiteboard"
            >
              <Pen className="h-4 w-4" />
            </button>
            <button
              className="flex h-10 w-10 items-center justify-center rounded-full bg-muted text-foreground hover:bg-muted/80"
              title="Screen share"
            >
              <Monitor className="h-4 w-4" />
            </button>
            <button
              onClick={handleEndCall}
              className="flex h-10 w-10 items-center justify-center rounded-full bg-destructive text-white"
              title="End call"
            >
              <Phone className="h-4 w-4 rotate-[135deg]" />
            </button>
          </div>
        </div>

        {/* TOOLS PANEL — full width on mobile (below video), 25% on desktop */}
        <div className="flex flex-1 flex-col border-b border-border lg:w-[25%] lg:flex-none lg:border-b-0 lg:border-r">
          <div className="flex items-center justify-between border-b border-border px-3 py-2.5">
            {/* Tab buttons */}
            <div className="flex gap-1 overflow-x-auto">
              <button
                onClick={() => setActivePanel('notes')}
                className={cn(
                  'whitespace-nowrap rounded px-2.5 py-1 text-xs font-medium transition-colors',
                  activePanel === 'notes' ? 'bg-primary/15 text-primary' : 'text-muted-foreground hover:text-foreground'
                )}
              >
                Notes
              </button>
              <button
                onClick={() => setActivePanel('whiteboard')}
                className={cn(
                  'whitespace-nowrap rounded px-2.5 py-1 text-xs font-medium transition-colors',
                  activePanel === 'whiteboard' ? 'bg-primary/15 text-primary' : 'text-muted-foreground hover:text-foreground'
                )}
              >
                Whiteboard
              </button>
              <button
                onClick={() => setActivePanel('growth')}
                className={cn(
                  'whitespace-nowrap rounded px-2.5 py-1 text-xs font-medium transition-colors',
                  activePanel === 'growth' ? 'bg-primary/15 text-primary' : 'text-muted-foreground hover:text-foreground'
                )}
              >
                Growth
              </button>
              {/* Files tab — visible on mobile only (replaces sidebar) */}
              <button
                onClick={() => setActivePanel('files')}
                className={cn(
                  'whitespace-nowrap rounded px-2.5 py-1 text-xs font-medium transition-colors lg:hidden',
                  activePanel === 'files' ? 'bg-primary/15 text-primary' : 'text-muted-foreground hover:text-foreground'
                )}
              >
                Files
              </button>
            </div>
            {activePanel === 'notes' && (
              <button
                onClick={handleSaveNotes}
                className="flex items-center gap-1 rounded px-2 py-1 text-xs text-primary hover:bg-primary/10"
              >
                <Save className="h-3 w-3" />
                {notesSaved ? 'Saved!' : 'Save'}
              </button>
            )}
          </div>

          {/* Whiteboard panel */}
          <div className={activePanel === 'whiteboard' ? 'flex-1 min-h-[200px]' : 'hidden'}>
            <Whiteboard />
          </div>

          {/* Growth chart panel */}
          <div className={activePanel === 'growth' ? 'flex-1 min-h-[200px]' : 'hidden'}>
            <GrowthChart />
          </div>

          {/* Notes panel */}
          <div className={activePanel === 'notes' ? 'flex flex-1 flex-col min-h-[200px]' : 'hidden'}>
            <div className="flex-1 overflow-y-auto p-3">
              <div className="space-y-3">
                <NoteField
                  label="Chief Complaints"
                  value={notes.chiefComplaints}
                  onChange={(v) => setNotes({ ...notes, chiefComplaints: v })}
                  placeholder="Fever since 3 days, cough..."
                />
                <NoteField
                  label="History of Present Illness"
                  value={notes.historyOfPresentIllness}
                  onChange={(v) => setNotes({ ...notes, historyOfPresentIllness: v })}
                  placeholder="Started with mild fever, progressed to..."
                />
                <NoteField
                  label="Diagnosis"
                  value={notes.diagnosis}
                  onChange={(v) => setNotes({ ...notes, diagnosis: v })}
                  placeholder="Acute bronchitis / URTI..."
                />
                <NoteField
                  label="Treatment Plan"
                  value={notes.treatmentPlan}
                  onChange={(v) => setNotes({ ...notes, treatmentPlan: v })}
                  placeholder="Rx: Amoxicillin 250mg TID x 5 days..."
                />
                <NoteField
                  label="Follow-up"
                  value={notes.followUp}
                  onChange={(v) => setNotes({ ...notes, followUp: v })}
                  placeholder="Review in 5 days, if fever persists..."
                />
                <NoteField
                  label="Summary"
                  value={notes.summary}
                  onChange={(v) => setNotes({ ...notes, summary: v })}
                  placeholder="Brief summary for patient report..."
                />
              </div>
            </div>
            <div className="border-t border-border p-3">
              <p className="text-xs text-muted-foreground">
                Notes auto-saved. Included in final report.
              </p>
            </div>
          </div>

          {/* Files panel — mobile only */}
          <div className={activePanel === 'files' ? 'flex flex-1 flex-col min-h-[200px] p-3 lg:hidden' : 'hidden'}>
            <h3 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase text-muted-foreground">
              <Users className="h-3.5 w-3.5" />
              Participants
            </h3>
            <div className="mb-4 space-y-2">
              <div className="flex items-center gap-2">
                <div className="h-2 w-2 rounded-full bg-green-500" />
                <span className="text-xs text-foreground">{currentDoctor.name}</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="h-2 w-2 rounded-full bg-green-500" />
                <span className="text-xs text-foreground">{consult.patientName}</span>
              </div>
            </div>
            <h3 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase text-muted-foreground">
              <FileText className="h-3.5 w-3.5" />
              Patient Files
            </h3>
            <div className="space-y-2">
              {patientFiles.map((file) => (
                <div
                  key={file.name}
                  className="cursor-pointer rounded-lg border border-border bg-background p-2 text-xs text-foreground hover:border-primary/50"
                >
                  <div className="flex items-center gap-2">
                    <FileText className="h-3.5 w-3.5 text-primary" />
                    <span className="truncate">{file.name}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* RIGHT SIDEBAR: Participants + Files — desktop only */}
        <div className="hidden w-[15%] min-w-[180px] flex-col lg:flex">
          {/* Participants */}
          <div className="border-b border-border p-3">
            <h3 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase text-muted-foreground">
              <Users className="h-3.5 w-3.5" />
              Participants
            </h3>
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <div className="h-2 w-2 rounded-full bg-green-500" />
                <span className="text-xs text-foreground">{currentDoctor.name}</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="h-2 w-2 rounded-full bg-green-500" />
                <span className="text-xs text-foreground">{consult.patientName}</span>
              </div>
            </div>
          </div>

          {/* Patient files */}
          <div className="flex-1 overflow-y-auto p-3">
            {/* Quick vitals */}
            <h3 className="mb-2 text-xs font-semibold uppercase text-muted-foreground">
              Vitals
            </h3>
            <div className="mb-3 grid grid-cols-2 gap-1.5">
              <div className="rounded bg-background p-1.5 text-center">
                <p className="text-[10px] text-muted-foreground">Temp</p>
                <p className="text-xs font-medium text-foreground">{patientInfo.temperature}</p>
              </div>
              <div className="rounded bg-background p-1.5 text-center">
                <p className="text-[10px] text-muted-foreground">Weight</p>
                <p className="text-xs font-medium text-foreground">{patientInfo.weight}</p>
              </div>
            </div>

            {/* Symptoms */}
            <h3 className="mb-1 text-xs font-semibold uppercase text-muted-foreground">
              Symptoms
            </h3>
            <p className="mb-3 text-xs text-foreground">{patientInfo.symptoms}</p>

            {/* Medications */}
            <h3 className="mb-1 text-xs font-semibold uppercase text-muted-foreground">
              Current Meds
            </h3>
            <p className="mb-3 text-xs text-foreground">{patientInfo.medications}</p>

            {/* Allergies */}
            <h3 className="mb-1 text-xs font-semibold uppercase text-muted-foreground">
              Allergies
            </h3>
            <p className="mb-3 text-xs text-foreground">{patientInfo.allergies}</p>

            {/* Files */}
            <h3 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase text-muted-foreground">
              <FileText className="h-3.5 w-3.5" />
              Files
            </h3>
            <div className="space-y-2">
              {patientFiles.map((file) => (
                <a
                  key={file.name}
                  href={file.viewUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block cursor-pointer rounded-lg border border-border bg-background p-2 text-xs text-foreground hover:border-primary/50"
                >
                  {file.type === 'image' && file.imageUrl ? (
                    <div>
                      <img src={file.imageUrl} alt={file.name} className="mb-1.5 w-full rounded object-cover" style={{ maxHeight: '80px' }} />
                      <div className="flex items-center gap-2">
                        <FileText className="h-3.5 w-3.5 text-primary" />
                        <span className="truncate">{file.name}</span>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      <FileText className="h-3.5 w-3.5 text-primary" />
                      <span className="truncate">{file.name}</span>
                    </div>
                  )}
                </a>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

function NoteField({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  placeholder: string
}) {
  return (
    <div>
      <label className="mb-1 block text-xs font-medium text-muted-foreground">{label}</label>
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        rows={2}
        className="w-full resize-none rounded-md border border-border bg-background px-2.5 py-1.5 text-xs text-foreground placeholder:text-muted-foreground/60 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary/30"
      />
    </div>
  )
}

function ApiDoctorRoom() {
  const { consultId } = useParams<{ consultId: string }>()
  const [tab, setTab] = useState<'preconsult' | 'prescription'>('preconsult')
  return (
    <CallRoom
      appointmentId={consultId}
      role="doctor"
      backHref="/doctor/dashboard"
      wideSide
      side={
        <div className="space-y-3">
          <div className="flex gap-1 rounded-xl bg-muted/40 p-1 text-sm">
            {(['preconsult', 'prescription'] as const).map((t) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={`flex-1 rounded-lg py-2 ${tab === t ? 'bg-card font-medium text-foreground shadow-sm' : 'text-muted-foreground'}`}
              >
                {t === 'preconsult' ? 'Pre-consult' : 'Prescription'}
              </button>
            ))}
          </div>
          {/* Both stay mounted so switching tabs never loses typed notes. */}
          <div className={tab === 'preconsult' ? 'rounded-2xl border border-border bg-card pt-4' : 'hidden'}>
            <PreconsultPanel id={consultId} />
          </div>
          <div className={tab === 'prescription' ? '' : 'hidden'}>
            <ApiPrescriptionEditor appointmentId={consultId} compact />
          </div>
        </div>
      }
    />
  )
}

// Backend mode: the live video call with the parent's pre-consult form alongside.
export default function DoctorConsultRoomPage() {
  return isApiMode() ? <ApiDoctorRoom /> : <MockDoctorConsultRoomPage />
}
