import writeExcelFile from 'write-excel-file/node'
import { describeAnswer, visibleQuestions } from '../shared/flow.ts'
import { groupOf, QUESTIONS } from '../shared/questionnaire.ts'
import type { Store } from './db.ts'

type Row = Awaited<ReturnType<Store['exportRows']>>[number]
type Consent = Awaited<ReturnType<Store['exportConsents']>>[number]

const header = (value: string) => ({ value, fontWeight: 'bold' as const, wrap: true, alignVertical: 'top' as const, backgroundColor: '#DCECF8' })
const cell = (value: string) => ({ value, type: String, wrap: true, alignVertical: 'top' as const })
// Excel has no time zones: shift to Ecuador time (UTC-5 all year, Galápagos aside) before writing.
const time = (value: Date) => ({ value: new Date(value.getTime() - 5 * 3_600_000), type: Date, format: 'dd/mm/yyyy hh:mm', alignVertical: 'top' as const })

const common = (r: Row) => [cell(r.code), cell(groupOf(r.answers) ?? '')]
const COMMON = ['Código de encuesta', 'Grupo'].map(header)
const COMMON_WIDTHS = [{ width: 26 }, { width: 8 }]

/** "Respuestas": one row per survey. "Detalle": one row per chosen option, ready for a pivot table.
    "Participación": one row per person asked, whether they agreed or not. */
export async function buildExcel(rows: Row[], consents: Consent[]): Promise<Buffer> {
  const summary = [
    [...COMMON, ...['Inicio (hora de Ecuador)', 'Fin (hora de Ecuador)', 'Recibida (hora de Ecuador)', 'Versión'].map(header),
      ...QUESTIONS.map((q) => header(`${q.id}. ${q.text}`))],
    ...rows.map((r) => {
      const visible = new Set(visibleQuestions(r.answers))
      return [...common(r), time(r.consentAt), time(r.finishedAt), time(r.receivedAt), cell(r.version),
        ...QUESTIONS.map((q) => cell(visible.has(q) ? describeAnswer(q, r.answers[q.id]) : 'No aplica'))]
    }),
  ]

  const detail = [
    [...COMMON, ...['Código de pregunta', 'Pregunta', 'Respuesta', 'Detalle de «Otro»'].map(header)],
    ...rows.flatMap((r) => visibleQuestions(r.answers).flatMap((q) => {
      const answer = r.answers[q.id]
      const line = (value: string, extra = '') => [...common(r), cell(q.id), cell(q.text), cell(value), cell(extra)]
      if (q.kind === 'text' || !answer?.selected) return [line(describeAnswer(q, answer))]
      return q.options.filter((opt) => answer.selected!.includes(opt.id)).map((opt) => line(opt.label, opt.specify ? answer.text : ''))
    })),
  ]

  const participation = [
    ['Código de encuesta', '¿Está de acuerdo con realizar la encuesta?', 'Fecha (hora de Ecuador)', 'Encuesta'].map(header),
    ...consents.map((c) => [
      cell(c.code), cell(c.accepted ? 'Sí' : 'No'), time(c.answeredAt),
      cell(!c.accepted ? 'No realizada' : c.finished ? 'Terminada' : 'Sin terminar o por sincronizar'),
    ]),
  ]

  return writeExcelFile([
    { sheet: 'Respuestas', data: summary, stickyRowsCount: 1, columns: [...COMMON_WIDTHS, { width: 17 }, { width: 17 }, { width: 17 }, { width: 9 }, ...QUESTIONS.map(() => ({ width: 32 }))] },
    { sheet: 'Detalle', data: detail, stickyRowsCount: 1, columns: [...COMMON_WIDTHS, { width: 10 }, { width: 60 }, { width: 45 }, { width: 30 }] },
    { sheet: 'Participación', data: participation, stickyRowsCount: 1, columns: [{ width: 26 }, { width: 24 }, { width: 17 }, { width: 26 }] },
  ]).toBuffer()
}
