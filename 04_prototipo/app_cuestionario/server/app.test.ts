// @vitest-environment node
import { writeFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { firstPending, optionsFor, visibleQuestions } from '../shared/flow.ts'
import { isSurveyCode, surveyCode } from '../shared/ids.ts'
import type { Answers } from '../shared/types.ts'
import { createApp } from './app.ts'
import { createAuth } from './auth.ts'
import { SCHEMA } from './schema.ts'

const HOUR = 3_600_000
const config = { resultsPassword: 'results-password', secret: 'x'.repeat(32), secureCookie: true }
const db = new PGlite()
const app = createApp(db, config)
let cookie = ''

/** Answers every question with its first option, except the ones given. */
function complete(given: Answers = {}): Answers {
  const answers: Answers = {}
  for (let id = firstPending(answers); id; id = firstPending(answers)) {
    const question = visibleQuestions(answers).find((q) => q.id === id)!
    answers[id] = given[id] ?? (question.kind === 'text' ? { text: 'Texto de prueba' } : { selected: [optionsFor(question, answers)[0]!.id] })
  }
  return answers
}

const survey = (extra: object = {}) => ({
  id: crypto.randomUUID(), code: surveyCode(), questionnaireVersion: 'v05', answers: complete(),
  consentAt: new Date(Date.now() - HOUR).toISOString(), finishedAt: new Date().toISOString(), ...extra,
})

const login = (password: string) => app.inject({ method: 'POST', url: '/api/login', payload: { password } })
const send = (payload: object) => app.inject({ method: 'POST', url: '/api/surveys', payload })
const consent = (payload: object) => app.inject({ method: 'POST', url: '/api/consents', payload })
const results = (path: string, given = cookie) => app.inject({ url: `/api/results/${path}`, headers: { cookie: given } })

beforeAll(async () => {
  await db.exec(SCHEMA)
  await db.exec(SCHEMA) // running it twice must be harmless
  await app.ready()
})
beforeEach(async () => {
  await db.exec('delete from surveys; delete from consents; delete from access_attempts')
  cookie = String((await login(config.resultsPassword)).headers['set-cookie']).split(';')[0]!
})

describe('survey code', () => {
  it('uses the date and time of the phone plus four random characters', () => {
    const code = surveyCode(new Date(2026, 11, 29, 4, 30, 5))
    expect(code).toMatch(/^ENC-20261229043005-[2-9A-Z]{4}$/)
    expect(isSurveyCode(code)).toBe(true)
    for (const bad of ['1712345678', 'ENC-0001-7K3F', `${code}X`, code.toLowerCase(), 'ENC-20261229043005-7K3O']) expect(isSurveyCode(bad)).toBe(false)
  })
})

describe('access to results', () => {
  it('rejects anyone without a valid cookie', async () => {
    for (const bad of ['', 'resultados=', `resultados=${Date.now() + HOUR}.${'0'.repeat(64)}`]) {
      expect((await results('surveys', bad)).statusCode).toBe(401)
      expect((await results('export.xlsx', bad)).statusCode).toBe(401)
    }
    expect((await results('surveys')).json()).toEqual({ accepted: 0, surveys: [], older: 0 })
  })

  it('sets a protected cookie only with the right password', async () => {
    const wrong = await login('wrong')
    expect(wrong.statusCode).toBe(401)
    expect(wrong.headers['set-cookie']).toBeUndefined()
    const header = String((await login(config.resultsPassword)).headers['set-cookie'])
    for (const flag of ['HttpOnly', 'Secure', 'SameSite=Strict', 'Path=/api/results']) expect(header).toContain(flag)
  })

  it('stops password guessing, even with the right password', async () => {
    for (let i = 0; i < 20; i++) expect((await login('wrong')).statusCode).toBe(401)
    expect((await login(config.resultsPassword)).statusCode).toBe(429)
  })

  it('expires the cookie and invalidates it when the password changes', () => {
    const base = { role: 'results', password: config.resultsPassword, secret: config.secret, hours: 12 }
    const auth = createAuth(base)
    const token = auth.issue()
    expect(auth.verify(token)).toBe(true)
    expect(auth.verify(token, Date.now() + 13 * HOUR)).toBe(false)
    expect(createAuth({ ...base, password: 'another-password' }).verify(token)).toBe(false)
  })

  it('refuses weak configuration', () => {
    for (const bad of [{ resultsPassword: 'short' }, { secret: 'short' }]) expect(() => createApp(db, { ...config, ...bad })).toThrow()
  })
})

describe('agreement', () => {
  const answer = (accepted: unknown, extra: object = {}) => ({ id: crypto.randomUUID(), code: surveyCode(), accepted, answeredAt: new Date().toISOString(), ...extra })

  it('stores a yes once, and never a no', async () => {
    const yes = answer(true)
    for (const payload of [yes, yes, answer(false)]) expect((await consent(payload)).statusCode).toBe(200)
    expect((await results('surveys')).json()).toEqual({ accepted: 1, surveys: [], older: 0 })
    expect((await db.query('select id from consents')).rows).toEqual([{ id: yes.id }])
  })

  it('rejects anything that is not a clear yes or no', async () => {
    for (const bad of [answer('si'), answer(undefined), answer(true, { id: 'x' }), answer(true, { code: 'x' }), answer(true, { answeredAt: 'x' })]) {
      expect((await consent(bad)).statusCode).toBe(400)
    }
  })

  it('counts surveys stored before agreements existed', async () => {
    await send(survey())
    await db.exec(SCHEMA)
    expect((await results('surveys')).json()).toMatchObject({ accepted: 1 })
  })
})

describe('surveys', () => {
  it('stores a survey once, even if the phone sends it twice', async () => {
    const s = survey()
    expect((await send(s)).statusCode).toBe(200)
    expect((await send(s)).statusCode).toBe(200)
    expect((await results('surveys')).json().surveys).toMatchObject([{ code: s.code, group: 'A-G' }])
  })

  it('rejects data that does not match the questionnaire', async () => {
    const good = complete()
    const cases: object[] = [
      { answers: { ...good, F2: { selected: ['no_existe'] } } },
      { answers: { ...good, F2: { selected: ['madre', 'padre'] } } },
      { answers: { ...good, F1r: { selected: ['B'] } } }, // not the age given
      { answers: { ...good, F2: { selected: ['madre'], details: { madre: 'x' } } } },
      { answers: { ...good, N1: { selected: ['agua', 'higiene', 'vacunas', 'recetas'] } } },
      { answers: { ...good, P1: { selected: ['no'] } } }, { answers: { P1: { selected: ['no'] } } },
      { answers: { ...good, F2: undefined } },
      { answers: { ...good, extra: { text: 'x' } } },
      { answers: [] }, { answers: null }, { id: 'x' }, { code: '1712345678' },
      { consentAt: undefined }, { finishedAt: '9999999' },
    ]
    for (const bad of cases) expect((await send(survey(bad))).statusCode, JSON.stringify(bad).slice(0, 80)).toBe(400)
    expect((await results('surveys')).json().surveys).toEqual([])
  })

  it('keeps surveys made with an older questionnaire, apart from the results', async () => {
    const old = survey({ questionnaireVersion: 'v03', answers: { F1: { selected: ['0_6m'] }, I7: { text: 'Texto' }, G9: { skipped: true } } })
    expect((await send(old)).statusCode).toBe(200)
    expect((await results('surveys')).json()).toMatchObject({ surveys: [], older: 1 })
    expect((await db.query('select questionnaire_version as v, answers from surveys')).rows).toEqual([{ v: 'v03', answers: old.answers }])
    expect((await results('export.xlsx')).statusCode).toBe(200)
    for (const answers of [null, [], {}, { F1: 'x' }, { F1: { text: 'x'.repeat(2001) } }, { F1: { selected: [1] } }]) {
      expect((await send(survey({ questionnaireVersion: 'v03', answers }))).statusCode, JSON.stringify(answers).slice(0, 40)).toBe(400)
    }
  })

  it('tells an unknown questionnaire version apart, so the phone keeps the survey', async () => {
    expect((await send(survey({ questionnaireVersion: 'v99' }))).statusCode).toBe(422)
  })
})

it('exports the surveys to Excel', async () => {
  await consent({ id: crypto.randomUUID(), code: surveyCode(), accepted: true, answeredAt: new Date().toISOString() })
  await send(survey({ answers: complete({ I5: { selected: ['letras', 'otro'], details: { otro: '=1+1' } }, I7: { skipped: true } }) }))
  await send(survey({ answers: complete({ P3a: { selected: ['no'] }, F1i: { selected: ['4_6a'] }, I1: { selected: ['6'] } }) }))
  const file = await results('export.xlsx')
  expect(file.statusCode).toBe(200)
  expect(file.headers['content-disposition']).toContain('encuestas_')
  expect(file.rawPayload.subarray(0, 2).toString()).toBe('PK')
  if (process.env.EXPORT_SAMPLE) writeFileSync(process.env.EXPORT_SAMPLE, file.rawPayload)
})
