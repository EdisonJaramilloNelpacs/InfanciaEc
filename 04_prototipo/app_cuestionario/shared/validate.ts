import { firstPending, isClosed, optionsFor, visibleQuestions } from './flow.ts'
import type { Answer, Answers, Question } from './types.ts'

export const MAX_TEXT = 2000

// Control characters are not valid inside an .xlsx file.
const cleanText = (text: string) => text.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '').trim()
const isText = (value: unknown): value is string => typeof value === 'string' && value.length <= MAX_TEXT

function cleanAnswer(question: Question, raw: unknown, answers: Answers): Answer | undefined {
  if (typeof raw !== 'object' || raw === null) return undefined
  const { skipped, text, selected, details = {} } = raw as Record<string, unknown>
  if (skipped === true) return { skipped: true }

  if (question.kind === 'text') {
    const clean = isText(text) ? cleanText(text) : ''
    return clean ? { text: clean } : undefined
  }

  if (!Array.isArray(selected) || selected.length === 0 || new Set(selected).size !== selected.length) return undefined
  const available = optionsFor(question, answers)
  const options = selected.map((id) => available.find((opt) => opt.id === id))
  if (options.some((opt) => !opt)) return undefined
  if (selected.length > 1 && (question.kind === 'single' || options.some((opt) => opt!.exclusive))) return undefined
  if (question.max && selected.length > question.max) return undefined

  if (typeof details !== 'object' || details === null || Array.isArray(details)) return undefined
  const clean: Record<string, string> = {}
  for (const [id, value] of Object.entries(details)) {
    if (!isText(value) || !options.some((opt) => opt!.id === id && opt!.specify)) return undefined
    if (cleanText(value)) clean[id] = cleanText(value)
  }
  return Object.keys(clean).length ? { selected, details: clean } : { selected }
}

/** Continues a paused survey after the questions changed: keeps every answer that is still valid. */
export function carryOver(old: Answers): Answers {
  const answers: Answers = {}
  // A kept answer can only open questions further on, so the ones already seen do not move.
  for (let i = 0, question; (question = visibleQuestions(answers)[i]); i++) {
    const answer = cleanAnswer(question, old[question.id], answers)
    if (answer) answers[question.id] = answer
  }
  return answers
}

const isShort = (value: unknown): value is string => typeof value === 'string' && value.length <= 60

/** For a previous questionnaire, whose questions are no longer known here: checks only the shape and the size. */
export function cleanOlderAnswers(raw: unknown): Answers | undefined {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return undefined
  const entries = Object.entries(raw)
  if (entries.length === 0 || entries.length > 200) return undefined
  const answers: Answers = {}
  for (const [id, value] of entries) {
    if (!isShort(id) || typeof value !== 'object' || value === null) return undefined
    const { skipped, text, selected, details } = value as Record<string, unknown>
    const answer: Answer = {}
    if (skipped === true) answer.skipped = true
    if (text !== undefined) {
      if (!isText(text)) return undefined
      answer.text = cleanText(text)
    }
    if (selected !== undefined) {
      if (!Array.isArray(selected) || selected.length > 50 || !selected.every(isShort)) return undefined
      answer.selected = selected
    }
    if (details !== undefined) {
      if (typeof details !== 'object' || details === null || !Object.entries(details).every(([key, item]) => isShort(key) && isText(item))) return undefined
      answer.details = Object.fromEntries(Object.entries(details).map(([key, item]) => [key, cleanText(item)]))
    }
    answers[id] = answer
  }
  return answers
}

/** Rebuilds a finished questionnaire from untrusted input. Undefined when it is not a complete, valid route. */
export function cleanAnswers(raw: unknown): Answers | undefined {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return undefined
  const source = raw as Record<string, unknown>
  const answers: Answers = {}
  // Routing questions come before the ones they open, so the visible list is final when each one is reached.
  for (let pending = firstPending(answers); pending; pending = firstPending(answers)) {
    const question = visibleQuestions(answers).find((q) => q.id === pending)!
    const answer = Object.hasOwn(source, pending) ? cleanAnswer(question, source[pending], answers) : undefined
    if (!answer) return undefined
    answers[pending] = answer
  }
  if (isClosed(answers)) return undefined
  return Object.keys(source).every((id) => Object.hasOwn(answers, id)) ? answers : undefined
}
