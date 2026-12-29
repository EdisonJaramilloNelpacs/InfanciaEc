import { QUESTIONS } from './questionnaire.ts'
import type { Answer, Answers, ChoiceQuestion, Question } from './types.ts'

export const REVIEW = 'review'

export function visibleQuestions(answers: Answers): Question[] {
  return QUESTIONS.filter((q) => !q.when || q.when(answers))
}

export function isAnswered(question: Question, answer: Answer | undefined): boolean {
  if (!answer) return false
  if (answer.skipped) return !question.required
  if (question.kind === 'text') return Boolean(answer.text?.trim())
  return Boolean(answer.selected?.length)
}

/** Next position after a question: another question id, or the review screen. */
export function nextPosition(currentId: string, answers: Answers): string {
  const list = visibleQuestions(answers)
  const index = list.findIndex((q) => q.id === currentId)
  return list[index + 1]?.id ?? REVIEW
}

export function previousPosition(currentId: string, answers: Answers): string | undefined {
  const list = visibleQuestions(answers)
  if (currentId === REVIEW) return list.at(-1)?.id
  return list[list.findIndex((q) => q.id === currentId) - 1]?.id
}

/** Changing a routing answer can open questions the person has not seen yet. */
export function firstPending(answers: Answers): string | undefined {
  return visibleQuestions(answers).find((q) => !isAnswered(q, answers[q.id]))?.id
}

export function toggleOption(question: ChoiceQuestion, answer: Answer | undefined, optionId: string): Answer {
  if (question.kind === 'single') return withText(question, answer, [optionId])

  const current = answer?.selected ?? []
  if (current.includes(optionId)) return withText(question, answer, current.filter((id) => id !== optionId))

  const isExclusive = (id: string) => question.options.find((opt) => opt.id === id)?.exclusive
  const kept = isExclusive(optionId) ? [] : current.filter((id) => !isExclusive(id))
  return withText(question, answer, [...kept, optionId])
}

/** Keeps the "Otro" detail only while that option is selected. */
function withText(question: ChoiceQuestion, answer: Answer | undefined, selected: string[]): Answer {
  const specifies = question.options.some((opt) => opt.specify && selected.includes(opt.id))
  return specifies && answer?.text ? { selected, text: answer.text } : { selected }
}

/** Drops answers to questions that no longer apply, so stored data matches the final route. */
export function pruneAnswers(answers: Answers): Answers {
  return Object.fromEntries(visibleQuestions(answers).map((q) => [q.id, answers[q.id]]).filter(([, a]) => a))
}

export function describeAnswer(question: Question, answer: Answer | undefined): string {
  if (!answer) return 'Sin respuesta'
  if (answer.skipped) return 'Prefirió no responder'
  if (question.kind === 'text') return answer.text?.trim() || 'Sin respuesta'
  const labels = question.options
    .filter((opt) => answer.selected?.includes(opt.id))
    .map((opt) => (opt.specify && answer.text?.trim() ? `${opt.label}: ${answer.text.trim()}` : opt.label))
  return labels.join(', ') || 'Sin respuesta'
}
