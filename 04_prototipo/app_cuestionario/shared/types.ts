export type SectionId = 'ficha' | 'app' | 'general' | 'grupo'

export interface Option {
  id: string
  label: string
  /** Selecting it clears every other option ("Ninguna", "Nada"). */
  exclusive?: boolean
  /** Opens a short text field so the person can specify. */
  specify?: boolean
}

interface QuestionBase {
  id: string
  section: SectionId
  text: string
  /** Routing questions cannot be skipped: the next questions depend on them. */
  required?: boolean
  when?: (answers: Answers) => boolean
}

export interface ChoiceQuestion extends QuestionBase {
  kind: 'single' | 'multiple'
  options: Option[]
}

export interface TextQuestion extends QuestionBase {
  kind: 'text'
}

export type Question = ChoiceQuestion | TextQuestion

export interface Answer {
  selected?: string[]
  text?: string
  skipped?: boolean
}

export type Answers = Record<string, Answer | undefined>

export type Group = 'A' | 'B'

/** One interview, as kept on the surveyor's phone. */
export interface Survey {
  /** Unique across devices, so a repeated upload never creates a duplicate. */
  id: string
  /** What people read: ENC-20261229143005-7K3F. Never a personal identifier. */
  code: string
  questionnaireVersion: string
  /** Whether the person agreed to take part. */
  accepted?: boolean
  consentSyncedAt?: string
  /** declined: said no. discarded: agreed but stopped, kept only until the server has the "yes". */
  status: 'in_progress' | 'finished' | 'declined' | 'discarded'
  answers: Answers
  /** 'conditions', a question id, or 'review'. */
  position: string
  consentAt: string
  finishedAt?: string
  /** When the server confirmed it. From then on, `answers` is empty on the device. */
  syncedAt?: string
  /** The server found the data invalid and will never accept it. */
  rejected?: boolean
}

/** What the results screen shows. */
export interface ResultsSummary {
  accepted: number
  declined: number
  surveys: SurveySummary[]
}

/** The answers only leave the server in the Excel file. */
export interface SurveySummary {
  id: string
  code: string
  group?: Group
  finishedAt: string
}
