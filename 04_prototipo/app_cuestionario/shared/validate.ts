import { firstPending, visibleQuestions } from './flow.ts'
import type { Answer, Answers, Question } from './types.ts'

export const MAX_TEXT = 2000

// Control characters are not valid inside an .xlsx file.
const cleanText = (text: string) => text.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '').trim()

function cleanAnswer(question: Question, raw: unknown): Answer | undefined {
  if (typeof raw !== 'object' || raw === null) return undefined
  const { skipped, text, selected } = raw as Record<string, unknown>
  if (skipped === true) return question.required ? undefined : { skipped: true }
  if (text !== undefined && (typeof text !== 'string' || text.length > MAX_TEXT)) return undefined
  const detail = text === undefined ? '' : cleanText(text)

  if (question.kind === 'text') return detail ? { text: detail } : undefined

  if (!Array.isArray(selected) || selected.length === 0 || new Set(selected).size !== selected.length) return undefined
  const options = selected.map((id) => question.options.find((opt) => opt.id === id))
  if (options.some((opt) => !opt)) return undefined
  if (selected.length > 1 && (question.kind === 'single' || options.some((opt) => opt!.exclusive))) return undefined
  return detail && options.some((opt) => opt!.specify) ? { selected, text: detail } : { selected }
}

/** Rebuilds a finished questionnaire from untrusted input. Undefined when it is not a complete, valid route. */
export function cleanAnswers(raw: unknown): Answers | undefined {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return undefined
  const source = raw as Record<string, unknown>
  const answers: Answers = {}
  // Routing questions come before the ones they open, so the visible list is final when each one is reached.
  for (let pending = firstPending(answers); pending; pending = firstPending(answers)) {
    const question = visibleQuestions(answers).find((q) => q.id === pending)!
    const answer = Object.hasOwn(source, pending) ? cleanAnswer(question, source[pending]) : undefined
    if (!answer) return undefined
    answers[pending] = answer
  }
  return Object.keys(source).every((id) => Object.hasOwn(answers, id)) ? answers : undefined
}
