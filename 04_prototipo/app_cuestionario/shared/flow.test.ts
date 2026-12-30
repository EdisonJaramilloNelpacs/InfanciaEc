import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { CLOSED, firstPending, isAnswered, isClosed, nextPosition, optionsFor, previousPosition, progressOf, pruneAnswers, REVIEW, toggleOption, visibleQuestions } from './flow.ts'
import { groupOf, OLDER_VERSIONS, QUESTIONNAIRE_VERSION, QUESTIONS } from './questionnaire.ts'
import type { Answer, Answers, ChoiceQuestion } from './types.ts'
import { carryOver, cleanAnswers } from './validate.ts'

const pick = (...selected: string[]): Answer => ({ selected })
const skipped: Answer = { skipped: true }
const question = (id: string) => QUESTIONS.find((q) => q.id === id) as ChoiceQuestion

const pregnant: Answers = { P1: pick('si'), P2: pick('si'), P3a: pick('si'), P3b: pick('no'), F1r: pick('A-G') }
const caring = (age: string, extra: Answers = {}): Answers => ({ P1: pick('si'), P2: pick('si'), P3a: pick('no'), P3b: pick('si'), F1i: pick(age), ...extra })
/** Skips every open question except the given ones. */
function complete(given: Answers): Answers {
  const answers: Answers = {}
  for (let id = firstPending(answers); id; id = firstPending(answers)) answers[id] = given[id] ?? skipped
  return answers
}
const route = (given: Answers, prefix: RegExp) => visibleQuestions(complete(given)).map((q) => q.id).filter((id) => prefix.test(id))
const appRoute = (given: Answers) => route({ ...pregnant, ...given }, /^[ITDC]\d/)

describe('questionnaire data', () => {
  it('has unique question ids and unique option ids', () => {
    expect(new Set(QUESTIONS.map((q) => q.id)).size).toBe(QUESTIONS.length)
    for (const q of QUESTIONS) {
      if (q.kind === 'text') continue
      expect(new Set(q.options.map((opt) => opt.id)).size, q.id).toBe(q.options.length)
    }
  })
})

it('raises the version when questions or options change', () => {
  // If this fails: raise QUESTIONNAIRE_VERSION, add the previous one to OLDER_VERSIONS and write the new pair here.
  // Otherwise the server would reject surveys that phones made before updating.
  const shape = QUESTIONS.map((q) => (q.kind === 'text' ? [q.id] : [q.id, q.kind, q.max ?? 0, ...q.options.map((opt) => opt.id)]))
  const hash = createHash('sha256').update(JSON.stringify(shape)).digest('hex').slice(0, 12)
  expect([QUESTIONNAIRE_VERSION, hash]).toEqual(['v05', '50e38de6717f'])
  expect(OLDER_VERSIONS).not.toContain(QUESTIONNAIRE_VERSION)
})

describe('who can take the survey', () => {
  it.each<[string, Answers, string]>([
    ['under 18', { P1: pick('no') }, 'P1'],
    ['age not confirmed', { P1: pick('no_confirma') }, 'P1'],
    ['age not answered', { P1: skipped }, 'P1'],
    ['lives abroad', { P1: pick('si'), P2: pick('no') }, 'P2'],
    ['neither pregnant nor caring', { P1: pick('si'), P2: pick('si'), P3a: pick('no'), P3b: pick('no') }, 'P3b'],
    ['no answer on both', { P1: pick('si'), P2: pick('si'), P3a: skipped, P3b: skipped }, 'P3b'],
    ['no stage confirmed', { ...pregnant, F1r: skipped }, 'F1r'],
  ])('stops: %s', (_name, given, last) => {
    const answers = complete(given)
    expect(isClosed(answers)).toBe(true)
    expect(visibleQuestions(answers).at(-1)!.id).toBe(last)
    expect(nextPosition(last, answers)).toBe(CLOSED)
    expect(previousPosition(CLOSED, answers)).toBe(last)
    expect(cleanAnswers(answers)).toBeUndefined()
  })
})

describe('stage', () => {
  const stages = (given: Answers) => optionsFor(question('F1r'), given).map((opt) => opt.id)

  it('offers only the stages of the person', () => {
    expect(stages(pregnant)).toEqual(['A-G'])
    for (const age of ['0_5m', '6_11m', '12_23m']) expect(stages(caring(age))).toEqual(['A-I'])
    for (const age of ['2_3a', '4_6a']) expect(stages(caring(age))).toEqual(['B'])
    expect(stages(caring('ns'))).toEqual(['A-I', 'B'])
    expect(stages({ ...caring('4_6a'), P3a: pick('si') })).toEqual(['A-G', 'B'])
  })

  it('asks again when the age no longer matches the stage', () => {
    const answers = complete(caring('0_5m', { F1r: pick('A-I') }))
    expect(firstPending({ ...answers, F1i: pick('4_6a') })).toBe('F1r')
  })

  it('opens a single route', () => {
    const last = /^([GAB]\d.*|P4)$/
    expect(route(pregnant, last)).toEqual(['G1', 'G2', 'G3', 'G4', 'G5', 'G6', 'G7', 'G8', 'P4'])
    expect(route(caring('0_5m', { F1r: pick('A-I') }), last)).toEqual(['A1', 'A1b', 'A2', 'A3', 'A4', 'A5', 'A6', 'A7', 'A8', 'A9a', 'A9b', 'A9c', 'P4'])
    const b = (age: string, extra: Answers = {}) => route(caring(age, { F1r: pick('B'), ...extra }), last).slice(5)
    expect(b('2_3a', { F1i2: pick('2a') })).toEqual(['B6', 'B7', 'P4'])
    expect(b('2_3a', { F1i2: pick('3a') })).toEqual(['B8', 'B9', 'P4'])
    expect(b('4_6a')).toEqual(['B8', 'B9', 'P4'])
    expect(b('2_3a', { F1i2: skipped })).toEqual(['P4'])
    expect(b('ns')).toEqual(['P4'])
  })
})

describe('experience with the app', () => {
  const used = ['I3', 'I3b', 'I4', 'I4a', 'I5', 'I6', 'I7', 'T1', 'D0', 'C0']

  it.each<[string, Answers, string[]]>([
    ['1 uses it', { I1: pick('1') }, ['I1', 'I2', ...used, 'I10']],
    ['4 stopped', { I1: pick('4') }, ['I1', 'I2', 'I3', 'I3a', ...used.slice(1), 'I8', 'I10']],
    ['7 guest', { I1: pick('7') }, ['I1', 'I2', ...used, 'I10']],
    ['5 never installed', { I1: pick('5') }, ['I1', 'I2', 'I9', 'I10']],
    ['6 did not know it', { I1: pick('6') }, ['I1']],
    ['NS', { I1: pick('ns') }, ['I1']],
    ['NR', { I1: skipped }, ['I1']],
    ['2 and did use it', { I1: pick('2'), I1a: pick('si') }, ['I1', 'I1a', 'I2', 'I3', 'I3a', ...used.slice(1), 'I8', 'I10']],
    ['2 and never used it', { I1: pick('2'), I1a: pick('no') }, ['I1', 'I1a', 'I2', 'I9', 'I10']],
    ['2 and does not remember', { I1: pick('2'), I1a: pick('no_recuerda') }, ['I1', 'I1a', 'I2', 'I10']],
    ['8 and no answer', { I1: pick('8'), I1a: skipped }, ['I1', 'I1a', 'I2', 'I10']],
    ['3 failed sign-up, does not remember', { I1: pick('3'), I1a: pick('no_recuerda') }, ['I1', 'I1a', 'I2', 'I9', 'I9a', 'I10']],
    ['3 failed sign-up, used as guest', { I1: pick('3'), I1a: pick('si') }, ['I1', 'I1a', 'I2', ...used, 'I9', 'I9a', 'I10']],
    ['1 but no days this month', { I1: pick('1'), I3: pick('ninguno') }, ['I1', 'I2', 'I3', 'I3a', ...used.slice(1), 'I8', 'I10']],
  ])('I1 = %s', (_name, given, expected) => {
    expect(appRoute(given)).toEqual(expected)
  })

  it('goes from an unknown app to the common questions', () => {
    expect(nextPosition('I1', complete({ ...pregnant, I1: pick('6') }))).toBe('U1')
  })

  it('asks only the question of the chosen task', () => {
    const tasks = (T1: Answer) => appRoute({ I1: pick('1'), T1 }).filter((id) => /^[TD]/.test(id))
    for (let n = 1; n <= 9; n++) expect(tasks(pick(`D${n}`))).toEqual(['T1', 'T2', 'T3', 'T4', 'D0', `D${n}`])
    expect(tasks(pick('otro'))).toEqual(['T1', 'T2', 'T3', 'T4', 'D0'])
    expect(tasks(pick('no_recuerda'))).toEqual(['T1', 'D0'])
    expect(tasks(skipped)).toEqual(['T1', 'D0'])
  })

  it('asks about the content only when the person read any', () => {
    const content = (given: Answers) => appRoute({ I1: pick('1'), ...given }).filter((id) => id.startsWith('C'))
    for (const when of ['reciente', 'antes']) expect(content({ C0: pick(when), C1: pick('4') })).toEqual(['C0', 'C1', 'C2', 'C3', 'C4', 'C5', 'C6'])
    expect(content({ C0: pick('antes'), C1: skipped })).toEqual(['C0', 'C1', 'C3', 'C4', 'C5', 'C6'])
    for (const C0 of [pick('ninguno'), pick('no_recuerda'), skipped]) expect(content({ C0 })).toEqual(['C0'])
  })

  it('follows up on the other tool and on a failed installation', () => {
    expect(appRoute({ I1: pick('5'), I9: pick('otra_herramienta') })).toEqual(['I1', 'I2', 'I9', 'I9b', 'I10'])
    expect(appRoute({ I1: pick('5'), I9: pick('registro') })).toEqual(['I1', 'I2', 'I9', 'I9a', 'I10'])
  })

  it('asks for the first source only when there are several', () => {
    expect(appRoute({ I1: pick('5'), I2: pick('redes') })).not.toContain('I2a')
    const answers = { ...pregnant, I1: pick('5'), I2: { selected: ['redes', 'otro'], details: { otro: 'La iglesia' } } }
    expect(appRoute(answers)).toContain('I2a')
    expect(optionsFor(question('I2a'), answers).map((opt) => opt.label)).toEqual(['Redes sociales', 'Otro medio: La iglesia', 'No recuerdo'])
  })
})

describe('common questions', () => {
  it('goes from U1 to U3 without a phone', () => {
    expect(nextPosition('U1', complete({ ...pregnant, U1: pick('no_usa') }))).toBe('U3')
    expect(nextPosition('U1', complete({ ...pregnant, U1: pick('basico') }))).toBe('U1a')
  })

  it('asks for a priority among the chosen topics, and a question about it', () => {
    const topics = (given: Answers) => route({ ...pregnant, ...given }, /^N/)
    expect(topics({ N1: pick('ninguno') })).toEqual(['N1', 'N4', 'N5'])
    expect(topics({ N1: skipped })).toEqual(['N1', 'N4', 'N5'])
    expect(topics({ N1: pick('agua', 'vacunas'), N2: pick('agua') })).toEqual(['N1', 'N2', 'N3', 'N4', 'N5'])
    expect(topics({ N1: pick('agua'), N2: pick('sin_preferencia') })).toEqual(['N1', 'N2', 'N4', 'N5'])
    expect(isAnswered(question('N2'), pick('higiene'), { N1: pick('agua') })).toBe(false)
  })

  it('ends in the review screen and can go back from it', () => {
    const answers = complete(pregnant)
    expect(nextPosition('P4', answers)).toBe(REVIEW)
    expect(previousPosition(REVIEW, answers)).toBe('P4')
    expect(previousPosition('P1', answers)).toBeUndefined()
  })
})

describe('answers', () => {
  it('replaces the choice in single questions', () => {
    expect(toggleOption(question('F2'), pick('madre'), 'padre')).toEqual(pick('padre'))
  })

  it('clears the rest when an exclusive option is chosen, and the reverse', () => {
    expect(toggleOption(question('U2'), pick('compartido', 'luz'), 'ninguna')).toEqual(pick('ninguna'))
    expect(toggleOption(question('U2'), pick('ninguna'), 'luz')).toEqual(pick('luz'))
  })

  it('respects the maximum number of answers', () => {
    const full = pick('agua', 'higiene', 'vacunas')
    expect(toggleOption(question('N1'), full, 'recetas')).toEqual(full)
    expect(toggleOption(question('N1'), full, 'agua')).toEqual(pick('higiene', 'vacunas'))
    expect(toggleOption(question('N1'), full, 'ninguno')).toEqual(pick('ninguno'))
  })

  it('keeps each specified text only while its option is selected', () => {
    const answer = { selected: ['idioma', 'otro'], details: { idioma: 'Kichwa', otro: 'Una lupa' } }
    expect(toggleOption(question('U4a'), answer, 'voz').details).toEqual(answer.details)
    expect(toggleOption(question('U4a'), answer, 'otro')).toEqual({ selected: ['idioma'], details: { idioma: 'Kichwa' } })
  })

  it('ignores and drops answers left over from another route', () => {
    const before = complete({ ...pregnant, I1: pick('2'), I1a: pick('si') })
    const changed = { ...before, I1: pick('6') }
    expect(firstPending(changed)).toBeUndefined()
    expect(Object.keys(pruneAnswers(changed)).filter((id) => /^[ITDC]\d/.test(id))).toEqual(['I1'])
    expect(firstPending({ ...changed, I1: pick('5') })).toBe('I9')
  })
})

it('continues a paused survey with the answers that are still valid', () => {
  const answers = complete({ ...pregnant, F4: pick('kichwa'), I1: pick('5') })
  expect(carryOver(answers)).toEqual(answers)
  const paused = { ...answers, REMOVED: { text: 'x' }, F4: pick('gone'), F2: pick('madre'), N1: pick('agua', 'higiene', 'vacunas', 'recetas') }
  const kept = carryOver(paused)
  expect(firstPending(kept)).toBe('F4')
  for (const id of ['REMOVED', 'F4', 'F2', 'N1']) expect(kept).not.toHaveProperty(id)
  expect(kept.I1).toEqual(pick('5'))
})

it('every random interview reaches an end that the server accepts', () => {
  let seed = 7
  const random = (n: number) => (seed = (seed * 48271) % 2147483647) % n
  const seen = new Set<string>()
  for (let i = 0; i < 600; i++) {
    const answers: Answers = {}
    const order: string[] = []
    const last: Record<string, { position: number; total: number }> = {}
    for (let id: string | undefined = 'P1'; id && id !== REVIEW && id !== CLOSED; id = nextPosition(id, answers)) {
      const q = visibleQuestions(answers).find((item) => item.id === id)!
      order.push(id)
      // The count moves one by one and its total never grows.
      const progress = progressOf(q, answers)
      const before = last[q.section]
      expect(progress.position, id).toBe((before?.position ?? 0) + 1)
      if (before) expect(progress.total, `${id} after ${order.at(-2)}`).toBeLessThanOrEqual(before.total)
      if (['F6', 'I10', 'U8', 'N5', 'P4'].includes(id)) expect(progress.position, id).toBe(progress.total)
      last[q.section] = progress
      seen.add(id)
      // Mostly people who qualify, or few interviews would go past the filter.
      if (['P1', 'P2'].includes(id) && random(20)) answers[id] = pick('si')
      else if (random(12) === 0) answers[id] = skipped
      else if (q.kind === 'text') answers[id] = { text: 'Texto' }
      else {
        const options = optionsFor(q, answers)
        expect(options.length, id).toBeGreaterThan(0)
        let answer: Answer = { selected: [] }
        for (let n = 0; n < 1 + random(4); n++) {
          const next = options[random(options.length)]!.id
          if (!answer.selected!.includes(next)) answer = toggleOption(q, answer, next)
        }
        answers[id] = answer
      }
    }
    expect(order).toEqual(visibleQuestions(answers).map((q) => q.id))
    expect(cleanAnswers(answers)).toEqual(isClosed(answers) ? undefined : answers)
    if (!isClosed(answers)) expect(['A-G', 'A-I', 'B']).toContain(groupOf(answers))
  }
  expect(QUESTIONS.map((q) => q.id).filter((id) => !seen.has(id))).toEqual([])
}, 30_000)
