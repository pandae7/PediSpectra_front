'use client'
import { useState } from 'react'
import { CheckCircle, FileUp, Loader2 } from 'lucide-react'
import { errorMessage } from '@/lib/api/client'
import { uploadDoctorDocument, type ApiDocument, type ApiReference } from '@/lib/api/doctor-api'

type DocType = ApiReference['doctor_document_types'][number]

/** Upload list for a doctor's documents. Each file uploads as soon as it is chosen. */
export function ApiDoctorDocuments({
  types,
  documents,
  disabled,
  onUploaded,
}: {
  types: DocType[]
  documents: ApiDocument[]
  disabled?: boolean
  onUploaded: () => void
}) {
  const [busy, setBusy] = useState<string | null>(null)
  const [errors, setErrors] = useState<Record<string, string>>({})

  // Newest finished upload of this type (older ones are replaced).
  const current = (code: string) =>
    documents
      .filter((d) => d.document_type === code && d.upload_status === 'uploaded')
      .sort((a, b) => b.created_at.localeCompare(a.created_at))[0]

  const pick = async (t: DocType, file: File | undefined) => {
    if (!file) return
    if (!t.allowed_content_types.includes(file.type)) {
      setErrors((e) => ({ ...e, [t.code]: 'This file type is not allowed. Use PDF, JPG or PNG.' }))
      return
    }
    if (file.size > t.max_size_bytes) {
      setErrors((e) => ({ ...e, [t.code]: `File is too large (max ${Math.round(t.max_size_bytes / 1048576)} MB).` }))
      return
    }
    setBusy(t.code)
    setErrors((e) => ({ ...e, [t.code]: '' }))
    try {
      await uploadDoctorDocument(t.code, file)
      onUploaded()
    } catch (e) {
      setErrors((x) => ({ ...x, [t.code]: errorMessage(e) }))
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="space-y-3">
      {types.map((t) => {
        const doc = current(t.code)
        const uploaded = doc?.upload_status === 'uploaded'
        return (
          <div key={t.code}>
            <label
              className={`flex items-center justify-between gap-3 rounded-lg border bg-background px-3 py-3 ${
                disabled ? 'cursor-not-allowed opacity-60' : 'cursor-pointer hover:border-primary/50'
              } ${doc?.review_status === 'rejected' ? 'border-destructive/50' : 'border-border'}`}
            >
              <span className="min-w-0">
                <span className="block text-sm font-medium text-foreground">
                  {t.label} {t.is_required && <span className="text-destructive">*</span>}
                </span>
                <span
                  className={`block truncate text-xs ${uploaded ? 'font-medium text-primary' : 'text-muted-foreground'}`}
                >
                  {uploaded
                    ? `Uploaded: ${doc.original_filename}`
                    : `PDF, JPG or PNG, up to ${Math.round(t.max_size_bytes / 1048576)} MB`}
                </span>
                {doc?.review_note && <span className="block text-xs text-destructive">{doc.review_note}</span>}
              </span>
              <span className="flex shrink-0 items-center gap-1.5 rounded-md border border-border px-2.5 py-1.5 text-xs text-foreground">
                {busy === t.code ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : uploaded ? (
                  <CheckCircle className="h-3.5 w-3.5 text-primary" />
                ) : (
                  <FileUp className="h-3.5 w-3.5" />
                )}
                {busy === t.code ? 'Uploading' : uploaded ? 'Replace' : 'Choose file'}
              </span>
              <input
                type="file"
                accept={t.allowed_content_types.join(',')}
                className="sr-only"
                disabled={disabled || busy !== null}
                onChange={(e) => {
                  void pick(t, e.target.files?.[0])
                  e.target.value = ''
                }}
              />
            </label>
            {errors[t.code] && <p className="mt-1 text-xs text-destructive">{errors[t.code]}</p>}
          </div>
        )
      })}
    </div>
  )
}
