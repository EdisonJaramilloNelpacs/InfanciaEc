import type { Answers, ResultsSummary, Survey, SurveySummary } from '../shared/types.ts'
import { groupOf, QUESTIONNAIRE_VERSION } from '../shared/questionnaire.ts'

/** The part that pg (published) and PGlite (local) have in common. */
export interface Database {
  query(sql: string, params?: unknown[]): Promise<{ rows: any[] }>
}

export type StoredSurvey = Pick<Survey, 'id' | 'code' | 'questionnaireVersion' | 'answers' | 'consentAt'> & {
  finishedAt: string
}

const LOGIN_WINDOW = "interval '15 minutes'"
const MAX_ATTEMPTS = 20

/** Results cover the current questionnaire only: the same code can be another question in an older one. */
export function createStore(db: Database) {
  return {
    /** The first answer stays: uploading again changes nothing. */
    async addConsent(c: { id: string; code: string; answeredAt: string }): Promise<void> {
      await db.query(
        'insert into consents (id, code, accepted, answered_at) values ($1, $2, true, $3) on conflict (id) do nothing',
        [c.id, c.code, c.answeredAt],
      )
    },

    /** Uploading the same survey again is a success that changes nothing. */
    async addSurvey(s: StoredSurvey): Promise<void> {
      await db.query(
        `insert into surveys (id, code, questionnaire_version, answers, consent_at, finished_at)
         values ($1, $2, $3, $4, $5, $6) on conflict (id) do nothing`,
        [s.id, s.code, s.questionnaireVersion, JSON.stringify(s.answers), s.consentAt, s.finishedAt],
      )
    },

    async summary(): Promise<ResultsSummary> {
      const { rows: [consents] } = await db.query('select count(*)::int as accepted from consents where accepted')
      const { rows: [others] } = await db.query('select count(*)::int as older from surveys where questionnaire_version <> $1', [QUESTIONNAIRE_VERSION])
      const { rows } = await db.query(
        'select id, code, answers, finished_at from surveys where questionnaire_version = $1 order by finished_at desc', [QUESTIONNAIRE_VERSION],
      )
      const surveys: SurveySummary[] = rows.map((row) => ({
        id: row.id as string,
        code: row.code as string,
        group: groupOf(row.answers),
        finishedAt: row.finished_at.toISOString() as string,
      }))
      return { accepted: consents.accepted, surveys, older: others.older }
    },

    async exportRows() {
      const { rows } = await db.query('select * from surveys where questionnaire_version = $1 order by finished_at', [QUESTIONNAIRE_VERSION])
      return rows.map((row) => ({
        code: row.code as string,
        version: row.questionnaire_version as string,
        answers: row.answers as Answers,
        consentAt: row.consent_at as Date,
        finishedAt: row.finished_at as Date,
        receivedAt: row.received_at as Date,
      }))
    },

    async exportConsents() {
      const { rows } = await db.query(
        `select c.code, c.answered_at, s.id is not null as finished
         from consents c left join surveys s on s.id = c.id where c.accepted order by c.answered_at`,
      )
      return rows.map((row) => ({
        code: row.code as string,
        answeredAt: row.answered_at as Date,
        finished: row.finished as boolean,
      }))
    },

    /** Counted in the database because serverless functions do not share memory. */
    async tooManyAttempts(role: string): Promise<boolean> {
      await db.query(`delete from access_attempts where at < now() - ${LOGIN_WINDOW}`)
      await db.query('insert into access_attempts (role) values ($1)', [role])
      const { rows } = await db.query('select count(*)::int as total from access_attempts where role = $1', [role])
      return rows[0].total > MAX_ATTEMPTS
    },

    clearAttempts: (role: string) => db.query('delete from access_attempts where role = $1', [role]),
  }
}

export type Store = ReturnType<typeof createStore>
