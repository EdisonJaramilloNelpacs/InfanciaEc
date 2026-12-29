import { describe, expect, it } from 'vitest'
import { firstPending, isAnswered, nextPosition, previousPosition, pruneAnswers, REVIEW, toggleOption, visibleQuestions } from './flow.ts'
import { groupOf, QUESTIONS } from './questionnaire.ts'
import type { Answers, ChoiceQuestion } from './types.ts'

const pick = (...selected: string[]) => ({ selected })
const route = (answers: Answers, prefix: string) =>
  visibleQuestions(answers).map((q) => q.id).filter((id) => id.startsWith(prefix))
const question = (id: string) => QUESTIONS.find((q) => q.id === id) as ChoiceQuestion

describe('questionnaire data', () => {
  it('has unique question ids and unique option ids', () => {
    expect(new Set(QUESTIONS.map((q) => q.id)).size).toBe(QUESTIONS.length)
    for (const q of QUESTIONS) {
      if (q.kind === 'text') continue
      expect(new Set(q.options.map((opt) => opt.id)).size, q.id).toBe(q.options.length)
    }
  })
})

describe('routing', () => {
  it.each([
    ['la_usa', ['I1', 'I2', 'I3', 'I4', 'I5', 'I6', 'I7', 'I10']],
    ['la_dejo', ['I1', 'I2', 'I3', 'I4', 'I5', 'I6', 'I7', 'I8', 'I10']],
    ['nunca_instalo', ['I1', 'I2', 'I9', 'I10']],
    ['no_conoce', ['I1']],
  ])('I1 = %s shows the matching app questions', (choice, expected) => {
    expect(route({ I1: pick(choice) }, 'I')).toEqual(expected)
  })

  it.each([
    ['0_6m', 'A'], ['7_12m', 'A'], ['13_23m', 'A'], ['2_3a', 'B'], ['4_6a', 'B'],
  ])('F1 = %s belongs to group %s', (age, group) => {
    const answers = { F1: pick(age) }
    expect(groupOf(answers)).toBe(group)
    expect(route(answers, 'A')).toHaveLength(group === 'A' ? 4 : 0)
    expect(route(answers, 'B')).toHaveLength(group === 'B' ? 5 : 0)
  })

  it('jumps from I1 to the general questions when the app is unknown', () => {
    expect(nextPosition('I1', { I1: pick('no_conoce') })).toBe('G1')
  })

  it('does not ask about phone problems without a phone', () => {
    expect(nextPosition('G1', { G1: pick('sin_telefono') })).toBe('G3')
  })

  it('ends in the review screen and can go back from it', () => {
    const answers = { F1: pick('4_6a') }
    expect(nextPosition('B5', answers)).toBe(REVIEW)
    expect(previousPosition(REVIEW, answers)).toBe('B5')
    expect(previousPosition('F1', answers)).toBeUndefined()
  })
})

describe('answers', () => {
  it('replaces the choice in single questions', () => {
    expect(toggleOption(question('F2'), pick('madre'), 'padre')).toEqual(pick('padre'))
  })

  it('clears the rest when an exclusive option is chosen, and the reverse', () => {
    expect(toggleOption(question('G2'), pick('compartido', 'sin_luz'), 'ninguna')).toEqual(pick('ninguna'))
    expect(toggleOption(question('G2'), pick('ninguna'), 'sin_luz')).toEqual(pick('sin_luz'))
  })

  it('keeps the "Otro" detail only while "Otro" is selected', () => {
    const answer = { selected: ['redes', 'otro'], text: 'La radio' }
    expect(toggleOption(question('I2'), answer, 'tienda').text).toBe('La radio')
    expect(toggleOption(question('I2'), answer, 'otro')).toEqual(pick('redes'))
  })

  it('does not accept a skipped routing question', () => {
    expect(isAnswered(question('I1'), { skipped: true })).toBe(false)
    expect(isAnswered(question('I2'), { skipped: true })).toBe(true)
  })

  it('finds new questions opened by a changed answer and drops the old ones', () => {
    const answers: Answers = {}
    const base: Answers = { F1: pick('0_6m'), I1: pick('nunca_instalo') }
    for (const q of visibleQuestions(base)) answers[q.id] = base[q.id] ?? { skipped: true }
    expect(firstPending(answers)).toBeUndefined()

    const changed = { ...answers, I1: pick('la_usa') }
    expect(firstPending(changed)).toBe('I3')
    expect(pruneAnswers(changed)).not.toHaveProperty('I9')
  })
})
