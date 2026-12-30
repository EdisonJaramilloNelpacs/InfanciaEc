export type SectionId = 'ficha' | 'app' | 'general' | 'temas' | 'grupo'

export interface Option {
  id: string
  label: string
  /** Selecting it clears every other option ("Ninguna", "No sé"). */
  exclusive?: boolean
  /** Opens a text field: "¿Cuál?", or the given question with room for a longer answer. */
  specify?: true | string
  when?: Condition
}

/** Receives only the answers of the questions that apply so far. */
export type Condition = (answers: Answers) => boolean

interface QuestionBase {
  id: string
  section: SectionId
  text: string
  /** Instruction for the surveyor, not to be read aloud. */
  note?: string
  /** Text the surveyor reads before the question. */
  readAloud?: string
  /** What leaving it unanswered means, when it is not "Prefiere no responder". */
  skip?: string
  when?: Condition
  /** The interview stops here when this holds after the answer. */
  endsIf?: Condition
}

export interface ChoiceQuestion extends QuestionBase {
  kind: 'single' | 'multiple'
  options: Option[]
  /** Offers first the options chosen in that earlier question. */
  optionsFrom?: string
  max?: number
  /** Long lists open as a drop-down. */
  dropdown?: boolean
  /** Reverses the reading order in about half of the interviews. */
  alternate?: boolean
}

export interface TextQuestion extends QuestionBase {
  kind: 'text'
  /** Adds a "No sabe" button. */
  unknown?: boolean
}

export type Question = ChoiceQuestion | TextQuestion

export interface Answer {
  selected?: string[]
  /** What the person specified, by option id. */
  details?: Record<string, string>
  text?: string
  skipped?: boolean
}

export type Answers = Record<string, Answer | undefined>

/** Route chosen in F1r: pregnancy, 0 to 23 months, 2 to 6 years. */
export type Group = 'A-G' | 'A-I' | 'B'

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
  /** discarded: agreed but stopped, kept only until the server has the "yes". */
  status: 'in_progress' | 'finished' | 'discarded'
  answers: Answers
  /** A question id, 'review' or 'closed'. */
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
  surveys: SurveySummary[]
  /** Made with a previous questionnaire: stored, but not listed. */
  older: number
}

/** The answers only leave the server in the Excel file. */
export interface SurveySummary {
  id: string
  code: string
  group?: Group
  finishedAt: string
}
