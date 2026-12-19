import type { Prescription } from '@/lib/prescription'

/** Everything the printed prescription shows about the patient and doctor. Blank values print as empty lines. */
export interface PrescriptionHeaderInfo {
  childName: string
  regNo: string
  dob: string
  age: string
  gender: string
  consultDate: string
  weightKg: string
  heightCm: string
  parentName: string
  phone: string
  address: string
  allergies: string
  doctorName: string
  councilRegNo: string
}

const TEAL = '#115e72'
const LINE = '#6b8794'
const GRID = '#c4cdd2'

const DISCLAIMER =
  'This prescription is based on information, reports and images shared remotely by the parent/guardian. ' +
  'A complete physical examination was not possible. Teleconsultation is not a substitute for emergency care. ' +
  'If your child has breathing difficulty, fits, unusual drowsiness, poor feeding, persistent vomiting or ' +
  'reduced urine, or if symptoms worsen or persist, go to the nearest hospital or see a doctor in person.'

const MIN_ROWS = 3

function Field({ label, value, grow = 1 }: { label: string; value: string; grow?: number }) {
  return (
    <div className="rx-field" style={{ flex: grow }}>
      <span className="rx-label">{label}</span>
      <span className="rx-value">{value}</span>
    </div>
  )
}

function Section({ title, text, split }: { title: string; text: string; split?: boolean }) {
  const paras = text.split('\n').filter((p) => p.trim().length > 0)
  return (
    <section className={'rx-box' + (split ? ' rx-split' : '')}>
      <h3 className="rx-title">{title}</h3>
      {paras.length === 0 ? <div className="rx-blank" /> : paras.map((p, i) => <p key={i} className="rx-p">{p}</p>)}
    </section>
  )
}

/**
 * The printable prescription. Uses fixed colours (not theme tokens) so the printout looks the
 * same in every app theme. Page-break rules live in the <style> block: table rows never split,
 * the medication headings repeat on each page, and the doctor block plus disclaimer stay together.
 */
export function PrescriptionDocument({ rx, info }: { rx: Prescription; info: PrescriptionHeaderInfo }) {
  const rows = [...rx.medicines]
  const blanks = Math.max(0, MIN_ROWS - rows.length)
  const longText = (s: string) => s.length > 500

  const footerText = `${info.childName}  |  Reg. no. ${info.regNo}`.replace(/["\\]/g, '')

  return (
    <article className="rx-paper">
      <style>{`
        @page { size: A4; margin: 12mm 12mm 16mm 12mm;
          @bottom-left { content: "${footerText}"; font: 8px Helvetica, Arial, sans-serif; color: #777; }
          @bottom-right { content: "Page " counter(page) " of " counter(pages); font: 8px Helvetica, Arial, sans-serif; color: #777; }
        }
        .rx-paper { background: #fff; color: #111; font: 12px/1.45 Helvetica, Arial, sans-serif;
          width: 210mm; max-width: 100%; margin: 0 auto; padding: 12mm; box-sizing: border-box;
          -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        .rx-band { background: ${TEAL}; color: #fff; text-align: center; border-radius: 8px; padding: 14px 8px; margin-bottom: 8px; }
        .rx-band h1 { margin: 0; font-size: 24px; font-weight: 700; }
        .rx-band p { margin: 2px 0 0; font-size: 12px; }
        .rx-box { border: 1px solid ${LINE}; border-radius: 6px; padding: 8px 12px 10px; margin-bottom: 8px; break-inside: avoid; }
        .rx-box.rx-split { break-inside: auto; }
        .rx-title { margin: 0 0 4px; font-size: 11.5px; font-weight: 700; letter-spacing: .02em; color: ${TEAL}; text-transform: uppercase; }
        .rx-p { margin: 0 0 3px; white-space: pre-wrap; orphans: 2; widows: 2; }
        .rx-blank { height: 24px; }
        .rx-row { display: flex; gap: 14px; margin-bottom: 5px; }
        .rx-field { display: flex; align-items: baseline; gap: 6px; min-width: 0; }
        .rx-label { white-space: nowrap; }
        .rx-value { flex: 1; min-height: 15px; border-bottom: 1px solid ${GRID}; padding: 0 2px; }
        .rx-table { width: 100%; border-collapse: separate; border-spacing: 0; margin-bottom: 8px; font-size: 11px; }
        .rx-table thead { display: table-header-group; }
        .rx-table tr { break-inside: avoid; }
        .rx-table th, .rx-table td { text-align: left; vertical-align: top; padding: 5px 6px; border-bottom: 1px solid ${GRID}; border-right: 1px solid ${GRID}; }
        .rx-table th:last-child, .rx-table td:last-child { border-right: 1px solid ${LINE}; }
        .rx-table th:first-child, .rx-table td:first-child { border-left: 1px solid ${LINE}; }
        .rx-table .rx-tt th { border-top: 1px solid ${LINE}; border-bottom: 0; border-radius: 6px 6px 0 0; padding: 8px 12px 2px;
          font-size: 11.5px; letter-spacing: .02em; color: ${TEAL}; text-transform: uppercase; }
        .rx-table .rx-hd th { font-weight: 700; }
        .rx-table tbody tr:last-child td { border-bottom: 1px solid ${LINE}; }
        .rx-close { break-inside: avoid; }
        .rx-doc { display: flex; gap: 24px; }
        .rx-doc > div { flex: 1; min-width: 0; }
        .rx-sign { height: 38px; border-bottom: 1px solid #111; }
        .rx-sign-cap { text-align: center; margin-top: 3px; }
        .rx-disc { border: 1px solid ${LINE}; border-radius: 6px; background: #edf3f6; padding: 8px 12px; font-size: 10.5px; line-height: 1.4; }
        .rx-box.rx-doctor { margin-bottom: 8px; }
        @media print {
          html, body { background: #fff !important; }
          .rx-paper { width: auto; margin: 0; padding: 0; box-shadow: none; }
        }
      `}</style>

      <div className="rx-band">
        <h1>One Roof Pediatrics</h1>
        <p>Online Teleconsultation Prescription</p>
      </div>

      <section className="rx-box">
        <h3 className="rx-title">Patient details</h3>
        <div className="rx-row"><Field label="Child's name" value={info.childName} grow={2} /><Field label="Reg. no." value={info.regNo} /></div>
        <div className="rx-row"><Field label="Date of birth" value={info.dob} /><Field label="Age" value={info.age} /><Field label="Gender" value={info.gender} /></div>
        <div className="rx-row"><Field label="Date of consult" value={info.consultDate} /><Field label="Weight (kg)" value={info.weightKg} /><Field label="Height (cm)" value={info.heightCm} /></div>
        <div className="rx-row"><Field label="Parent's name" value={info.parentName} grow={1.2} /><Field label="Phone number" value={info.phone} /></div>
        <div className="rx-row"><Field label="Address" value={info.address} /></div>
        <div className="rx-row" style={{ marginBottom: 0 }}><Field label="Drug allergies" value={rx.allergies || info.allergies} /></div>
      </section>

      <Section title="Chief complaint" text={rx.chiefComplaint} />
      <Section title="History of present illness (HOPI)" text={rx.hopi} split={longText(rx.hopi)} />
      <Section title="Relevant examination findings" text={rx.examFindings} split={longText(rx.examFindings)} />
      <Section title="Assessment" text={rx.assessment} split={longText(rx.assessment)} />

      <table className="rx-table">
        <thead>
          <tr className="rx-tt"><th colSpan={7}>Medication (Rx)</th></tr>
          <tr className="rx-hd">
            <th style={{ width: '5%' }}>No.</th>
            <th style={{ width: '27%' }}>Medicine (generic name)</th>
            <th style={{ width: '13%' }}>Dosage</th>
            <th style={{ width: '15%' }}>Frequency</th>
            <th style={{ width: '10%' }}>Duration</th>
            <th style={{ width: '8%' }}>Meal</th>
            <th>Instructions</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((m, i) => (
            <tr key={i}>
              <td>{i + 1}</td>
              <td>{m.medicine}</td>
              <td>{m.dosage}</td>
              <td>{m.frequency}</td>
              <td>{m.duration}</td>
              <td>{m.meal === 'before' ? 'Before' : m.meal === 'after' ? 'After' : ''}</td>
              <td>{m.instructions}</td>
            </tr>
          ))}
          {Array.from({ length: blanks }).map((_, i) => (
            <tr key={`b${i}`}>
              <td>{rows.length + i + 1}</td>
              <td>&nbsp;</td><td /><td /><td /><td /><td />
            </tr>
          ))}
        </tbody>
      </table>

      <Section title="General advice and follow-up" text={rx.generalAdvice} split={longText(rx.generalAdvice)} />

      <div className="rx-close">
        <section className="rx-box rx-doctor">
          <div className="rx-doc">
            <div>
              <div className="rx-row"><Field label="Doctor's name" value={info.doctorName} /></div>
              <div className="rx-row"><Field label="Medical Council Reg. no." value={info.councilRegNo} /></div>
              <div className="rx-row" style={{ marginBottom: 0 }}>
                <span>Mode:</span>
                {(['video', 'audio', 'text'] as const).map((m) => (
                  <span key={m}>{rx.mode === m ? '☒' : '☐'} {m[0].toUpperCase() + m.slice(1)}</span>
                ))}
              </div>
            </div>
            <div>
              <div className="rx-sign" />
              <div className="rx-sign-cap">Doctor&apos;s signature / stamp</div>
            </div>
          </div>
        </section>
        <div className="rx-disc">
          <strong>Teleconsultation disclaimer:</strong> {DISCLAIMER}
        </div>
      </div>
    </article>
  )
}
