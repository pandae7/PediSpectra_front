/** Human-readable lines for a change request's requested and previous values. */

const LABELS: Record<string, string> = {
  full_name: 'Name',
  working_hospital: 'Hospital',
  pg_college: 'PG college',
  years_experience: 'Years of experience',
  subspecialities: 'Subspecialities',
  registration: 'Medical registration',
}

type Names = Record<string, string> // slug or council code -> display name

function describe(field: string, value: unknown, names: Names): string {
  if (value === null || value === undefined || value === '') return 'Not set'
  if (field === 'subspecialities' && Array.isArray(value)) {
    return value
      .map((s) => {
        const item = s as { slug?: string; is_primary?: boolean }
        const name = names[item.slug ?? ''] ?? item.slug ?? ''
        return item.is_primary ? `${name} (main)` : name
      })
      .join(', ')
  }
  if (field === 'registration' && typeof value === 'object') {
    const r = value as { council_code?: string; registration_number?: string; registration_year?: number }
    const council = names[r.council_code ?? ''] ?? r.council_code ?? ''
    return `${r.registration_number ?? ''}, ${council}, ${r.registration_year ?? ''}`
  }
  return String(value)
}

export interface ChangeLine {
  field: string
  label: string
  from: string
  to: string
}

export function changeLines(
  requested: Record<string, unknown>,
  previous: Record<string, unknown>,
  names: Names = {},
): ChangeLine[] {
  return Object.keys(requested).map((field) => ({
    field,
    label: LABELS[field] ?? field,
    from: describe(field, previous[field], names),
    to: describe(field, requested[field], names),
  }))
}
