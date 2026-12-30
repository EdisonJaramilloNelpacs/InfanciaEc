import { longestRoute, QUESTIONS } from './questionnaire.ts'
import type { Answer, Answers, ChoiceQuestion, Option, Question } from './types.ts'

export const REVIEW = 'review'
/** The person does not meet a condition to take the survey. */
export const CLOSED = 'closed'

/** The questions that apply, in order. Each condition sees only answers that still count,
    so an answer left over from a previous route never opens or closes anything. */
function routeOf(answers: Answers): { questions: Question[]; valid: Answers; closed: boolean } {
  const questions: Question[] = []
  const valid: Answers = {}
  for (const question of QUESTIONS) {
    if (question.when && !question.when(valid)) continue
    questions.push(question)
    const answer = answers[question.id]
    if (!isAnswered(question, answer, valid)) continue
    valid[question.id] = answer
    if (question.endsIf?.(valid)) return { questions, valid, closed: true }
  }
  return { questions, valid, closed: false }
}

export const visibleQuestions = (answers: Answers): Question[] => routeOf(answers).questions
export const isClosed = (answers: Answers): boolean => routeOf(answers).closed

/** Drops answers to questions that no longer apply, so stored data matches the final route. */
export const pruneAnswers = (answers: Answers): Answers => routeOf(answers).valid

export function optionsFor(question: ChoiceQuestion, answers: Answers): Option[] {
  const own = question.options.filter((opt) => !opt.when || opt.when(answers))
  const source = QUESTIONS.find((q) => q.id === question.optionsFrom)
  if (!source || source.kind === 'text') return own
  const { selected = [], details = {} } = answers[source.id] ?? {}
  const chosen = source.options
    .filter((opt) => selected.includes(opt.id) && !opt.exclusive)
    .map(({ id, label }) => ({ id, label: details[id]?.trim() ? `${label}: ${details[id].trim()}` : label }))
  return [...chosen, ...own]
}

export function isAnswered(question: Question, answer: Answer | undefined, answers: Answers): boolean {
  if (!answer) return false
  if (answer.skipped) return true
  if (question.kind === 'text') return Boolean(answer.text?.trim())
  const options = optionsFor(question, answers)
  return Boolean(answer.selected?.length) && answer.selected!.every((id) => options.some((opt) => opt.id === id))
}

/** Place in the section and its length. The length assumes the longest route still possible,
    so it can shrink as the person answers but never grows. */
export function progressOf(question: Question, answers: Answers): { position: number; total: number } {
  // Without its own answer, the count stays still while an option is being chosen.
  const { [question.id]: _own, ...others } = answers
  const section = visibleQuestions({ ...longestRoute(others), ...others }).filter((q) => q.section === question.section)
  return { position: section.findIndex((q) => q.id === question.id) + 1, total: section.length }
}

/** Next position after a question: another question id, the review screen, or the end for people who do not qualify. */
export function nextPosition(currentId: string, answers: Answers): string {
  const { questions, closed } = routeOf(answers)
  return questions[questions.findIndex((q) => q.id === currentId) + 1]?.id ?? (closed ? CLOSED : REVIEW)
}

export function previousPosition(currentId: string, answers: Answers): string | undefined {
  const list = visibleQuestions(answers)
  if (currentId === REVIEW || currentId === CLOSED) return list.at(-1)?.id
  return list[list.findIndex((q) => q.id === currentId) - 1]?.id
}

/** Changing a routing answer can open questions the person has not seen yet. */
export function firstPending(answers: Answers): string | undefined {
  const { questions, valid } = routeOf(answers)
  return questions.find((q) => !valid[q.id])?.id
}

export function toggleOption(question: ChoiceQuestion, answer: Answer | undefined, optionId: string): Answer {
  if (question.kind === 'single') return withDetails(question, answer, [optionId])

  const current = answer?.selected ?? []
  if (current.includes(optionId)) return withDetails(question, answer, current.filter((id) => id !== optionId))

  const isExclusive = (id: string) => question.options.find((opt) => opt.id === id)?.exclusive
  if (isExclusive(optionId)) return { selected: [optionId] }
  const kept = current.filter((id) => !isExclusive(id))
  if (question.max && kept.length >= question.max) return answer!
  return withDetails(question, answer, [...kept, optionId])
}

/** Keeps each specified text only while its option is selected. */
function withDetails(question: ChoiceQuestion, answer: Answer | undefined, selected: string[]): Answer {
  const kept = Object.entries(answer?.details ?? {}).filter(([id]) =>
    selected.includes(id) && question.options.some((opt) => opt.id === id && opt.specify))
  return kept.length ? { selected, details: Object.fromEntries(kept) } : { selected }
}

export function describeAnswer(question: Question, answer: Answer | undefined, answers: Answers): string {
  if (!answer) return 'Sin respuesta'
  if (answer.skipped) return question.skip ?? 'Prefirió no responder'
  if (question.kind === 'text') return answer.text?.trim() || 'Sin respuesta'
  const labels = optionsFor(question, answers)
    .filter((opt) => answer.selected?.includes(opt.id))
    .map((opt) => (answer.details?.[opt.id]?.trim() ? `${opt.label}: ${answer.details[opt.id]!.trim()}` : opt.label))
  return labels.join(', ') || 'Sin respuesta'
}
