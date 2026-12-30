import cookie from '@fastify/cookie'
import Fastify, { type FastifyInstance } from 'fastify'
import { isSurveyCode } from '../shared/ids.ts'
import { OLDER_VERSIONS, QUESTIONNAIRE_VERSION } from '../shared/questionnaire.ts'
import { cleanAnswers, cleanOlderAnswers } from '../shared/validate.ts'
import { createAuth } from './auth.ts'
import { createStore, type Database } from './db.ts'
import { buildExcel } from './excel.ts'

export interface AppConfig {
  resultsPassword: string
  secret: string
  /** False only for local tests over plain HTTP. */
  secureCookie: boolean
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
const ROLE = 'results'
const COOKIE = 'resultados'
const COOKIE_PATH = '/api/results'
const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'

const fields = (body: unknown) => (typeof body === 'object' && body !== null ? body : {}) as Record<string, unknown>

/** Normalized ISO time, or undefined. The year range keeps values PostgreSQL and Excel can store. */
function isoTime(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined
  const date = new Date(value)
  const year = date.getUTCFullYear()
  return year >= 2000 && year < 2100 ? date.toISOString() : undefined
}

export function createApp(db: Database, config: AppConfig): FastifyInstance {
  const store = createStore(db)
  const auth = createAuth({ role: ROLE, password: config.resultsPassword, secret: config.secret, hours: 12 })

  // No request log: it would record the address of every phone.
  const app = Fastify({ logger: false, bodyLimit: 256 * 1024 })
  app.register(cookie)

  app.addHook('onSend', async (_request, reply) => {
    reply.header('cache-control', 'no-store')
  })
  app.setErrorHandler((error: { statusCode?: number; message: string }, _request, reply) => {
    const status = error.statusCode && error.statusCode < 500 ? error.statusCode : 500
    if (status === 500) console.error('[api]', error.message)
    reply.code(status).send({ error: status === 500 ? 'server' : 'invalid' })
  })
  app.setNotFoundHandler((_request, reply) => reply.code(404).send({ error: 'not_found' }))

  app.register(async (api) => {
    api.post('/api/login', async (request, reply) => {
      if (await store.tooManyAttempts(ROLE)) return reply.code(429).send({ error: 'too_many_attempts' })
      const { password } = fields(request.body)
      if (typeof password !== 'string' || !auth.checkPassword(password)) return reply.code(401).send({ error: 'wrong_password' })
      await store.clearAttempts(ROLE)
      reply.setCookie(COOKIE, auth.issue(), { path: COOKIE_PATH, httpOnly: true, sameSite: 'strict', secure: config.secureCookie, maxAge: auth.maxAge })
      return { ok: true }
    })

    api.post('/api/logout', async (_request, reply) => {
      reply.clearCookie(COOKIE, { path: COOKIE_PATH })
      return { ok: true }
    })

    // Both uploads are open for now: anyone who reaches the address can send.
    // Accepted for the test with fictitious data; give surveyors their own access before real use.
    api.post('/api/consents', async (request, reply) => {
      const { id, code, accepted, answeredAt } = fields(request.body)
      const answered = isoTime(answeredAt)
      if (typeof accepted !== 'boolean' || !answered || typeof id !== 'string' || !UUID.test(id) || typeof code !== 'string' || !isSurveyCode(code)) {
        return reply.code(400).send({ error: 'invalid' })
      }
      // Phones with an earlier version still send a "no": it is confirmed, so they let it go, but never stored.
      if (accepted) await store.addConsent({ id, code, answeredAt: answered })
      return { ok: true }
    })

    api.post('/api/surveys', async (request, reply) => {
      const { id, code, questionnaireVersion, answers, consentAt, finishedAt } = fields(request.body)
      // Its own status: the phone keeps the survey instead of giving it up.
      const older = OLDER_VERSIONS.find((version) => version === questionnaireVersion)
      if (!older && questionnaireVersion !== QUESTIONNAIRE_VERSION) return reply.code(422).send({ error: 'unknown_version' })
      const clean = older ? cleanOlderAnswers(answers) : cleanAnswers(answers)
      const consent = isoTime(consentAt)
      const finished = isoTime(finishedAt)
      if (!clean || !consent || !finished || typeof id !== 'string' || !UUID.test(id) || typeof code !== 'string' || !isSurveyCode(code)) {
        return reply.code(400).send({ error: 'invalid' })
      }
      await store.addSurvey({ id, code, questionnaireVersion: older ?? QUESTIONNAIRE_VERSION, answers: clean, consentAt: consent, finishedAt: finished })
      return { ok: true }
    })

    api.register(async (results) => {
      results.addHook('onRequest', async (request, reply) => {
        if (!auth.verify(request.cookies[COOKIE])) return reply.code(401).send({ error: 'signed_out' })
      })

      results.get('/surveys', () => store.summary())

      results.get('/export.xlsx', async (_request, reply) => {
        const file = await buildExcel(await store.exportRows(), await store.exportConsents())
        const name = `encuestas_${new Date().toISOString().slice(0, 10)}.xlsx`
        return reply.type(XLSX).header('content-disposition', `attachment; filename="${name}"`).send(file)
      })
    }, { prefix: '/api/results' })
  })

  return app
}
