/**
 * Prescription model (demo).
 *
 * Structure follows PrescriptionSample.jpeg. Medication columns are the founder's:
 * No., Medicine (generic name), Dosage, Frequency, Duration, Meal (before/after), Instructions.
 *
 * Demo only: prescriptions live in localStorage keyed by consultation id. In production the
 * backend stores the structured record and the PDF it generates at issue time (see
 * .kiro/specs/prescription-form/tasks.md). Until a doctor editor exists, consultations without a
 * stored prescription get a demo sample so the printable document can be shown.
 */
import type { Consultation } from './mock-data'

export interface PrescriptionMedicine {
  /** Generic name and strength. A brand may be added in brackets, e.g. "Paracetamol 250 mg/5 mL (Dolo)". */
  medicine: string
  dosage: string
  frequency: string
  /** Length of the course, e.g. "5 days", "4 weeks". */
  duration: string
  meal: 'before' | 'after' | ''
  /** Free text per line. */
  instructions: string
}

export interface Prescription {
  consultId: string
  chiefComplaint: string
  hopi: string
  examFindings: string
  assessment: string
  medicines: PrescriptionMedicine[]
  /** Combined general advice and follow-up. Section design is pending the Instructions discussion. */
  generalAdvice: string
  mode: 'video' | 'audio' | 'text'
  allergies: string
  issuedAt: string
  /** True when generated as a demo sample rather than written by a doctor. */
  isDemoSample?: boolean
}

const KEY = 'pedispectra-prescriptions'

function readAll(): Record<string, Prescription> {
  if (typeof window === 'undefined') return {}
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? (JSON.parse(raw) as Record<string, Prescription>) : {}
  } catch {
    return {}
  }
}

export function savePrescription(rx: Prescription) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...readAll(), [rx.consultId]: rx }))
  } catch {}
}

export function getStoredPrescription(consultId: string): Prescription | null {
  return readAll()[consultId] ?? null
}

/** Demo sample, shaped like a real prescription. Replace with the doctor's own once the editor exists. */
export function buildDemoPrescription(consult: Consultation): Prescription {
  return {
    consultId: consult.id,
    chiefComplaint: 'Cough and mild fever for 4 days, with wheeze at night.',
    hopi:
      'Dry cough that worsens at night, low-grade fever up to 100.4 F, and noisy breathing after play. ' +
      'Feeding is normal and the child is passing urine as usual. No vomiting. No breathing difficulty at rest.',
    examFindings:
      'Alert and active on video. Speaking in full sentences. No visible fast breathing or chest retractions. ' +
      'Occasional dry cough during the call.',
    assessment: 'Acute viral upper respiratory infection with reactive airway disease.',
    medicines: [
      { medicine: 'Salbutamol inhaler 100 mcg', dosage: '2 puffs via spacer', frequency: 'When wheezing', duration: 'As needed', meal: '', instructions: 'Rinse the spacer after use.' },
      { medicine: 'Budesonide inhaler 100 mcg', dosage: '1 puff via spacer', frequency: 'Twice a day', duration: '4 weeks', meal: 'after', instructions: 'Rinse mouth with water after each dose.' },
      { medicine: 'Montelukast 4 mg sachet', dosage: '1 sachet', frequency: 'Once at bedtime', duration: '4 weeks', meal: 'after', instructions: 'Mix with a spoon of soft food.' },
      { medicine: 'Paracetamol 250 mg/5 mL syrup', dosage: '5 mL', frequency: 'When fever above 100.4 F', duration: 'As needed', meal: 'after', instructions: 'Not more than 4 doses in 24 hours.' },
    ],
    generalAdvice:
      'Continue inhaler use even if the child seems well. Do not stop early.\n' +
      'Keep a peak flow diary and bring it to the follow-up.\n' +
      'Avoid cold air, dust and smoke exposure. Give plenty of fluids.\n' +
      'Review on video in 2 weeks with peak flow readings, or earlier if symptoms worsen.',
    mode: 'video',
    allergies: 'None known',
    issuedAt: `${consult.date}T${'12:00:00'}`,
    isDemoSample: true,
  }
}

export function getPrescription(consult: Consultation): Prescription {
  return getStoredPrescription(consult.id) ?? buildDemoPrescription(consult)
}
