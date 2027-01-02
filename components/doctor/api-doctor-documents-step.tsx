'use client'
import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Stethoscope } from 'lucide-react'
import { ApiError, errorMessage } from '@/lib/api/client'
import {
  documentTypesFor,
  getDoctorMe,
  getReference,
  submitForReview,
  type ApiDoctorMe,
  type ApiReference,
} from '@/lib/api/doctor-api'
import { ApiDoctorDocuments } from './api-doctor-documents'

const EDITABLE = ['unverified', 'changes_requested', 'rejected']

/** Upload step of doctor onboarding. Submitting moves the doctor to the wait room. */
export function ApiDoctorDocumentsStep() {
  const router = useRouter()
  const [me, setMe] = useState<ApiDoctorMe | null>(null)
  const [ref, setRef] = useState<ApiReference | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    try {
      const d = await getDoctorMe()
      if (!EDITABLE.includes(d.verification_status)) {
        router.replace('/doctor/waiting-room') // already submitted or live
        return
      }
      setMe(d)
      if (!ref) setRef(await getReference())
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) return router.replace('/login/doctor')
      if (e instanceof ApiError && e.code === 'doctor_profile_missing') return router.replace('/doctor/onboarding')
      setError(errorMessage(e))
    }
  }, [ref, router])

  useEffect(() => {
    void load()
  }, [load])

  const submit = async () => {
    setBusy(true)
    setError('')
    try {
      await submitForReview()
      router.push('/doctor/waiting-room')
    } catch (e) {
      setError(errorMessage(e))
      setBusy(false)
    }
  }

  if (!me || !ref) {
    return (
      <div className="flex min-h-screen items-center justify-center px-4">
        {error ? (
          <p className="text-destructive">{error}</p>
        ) : (
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        )}
      </div>
    )
  }

  const resubmit = me.verification_status !== 'unverified'

  return (
    <div className="min-h-screen bg-background px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-2xl rounded-2xl border border-border bg-card p-6 sm:p-8">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary">
            <Stethoscope className="h-5 w-5 text-primary-foreground" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-foreground">
              {resubmit ? 'Update your documents' : 'Upload your documents'}
            </h1>
            <p className="text-sm text-muted-foreground">
              {resubmit
                ? 'Replace the documents our team asked about, then resubmit.'
                : 'Last step. Our team checks these against your registration number.'}
            </p>
          </div>
        </div>

        <ApiDoctorDocuments types={documentTypesFor(ref, me.kind ?? 'doctor')} documents={me.documents} onUploaded={() => void load()} />

        {error && <p className="mt-4 text-sm text-destructive">{error}</p>}
        <button
          onClick={submit}
          disabled={busy || me.missing_required_documents.length > 0}
          className="mt-6 h-12 w-full rounded-xl bg-primary font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-50"
        >
          {busy ? 'Submitting...' : resubmit ? 'Resubmit for review' : 'Submit for verification'}
        </button>
        {me.missing_required_documents.length > 0 && (
          <p className="mt-2 text-center text-xs text-muted-foreground">Upload the documents marked * to submit.</p>
        )}
      </div>
    </div>
  )
}
