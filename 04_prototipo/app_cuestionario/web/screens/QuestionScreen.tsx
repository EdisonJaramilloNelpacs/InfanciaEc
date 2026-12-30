import type { ReactNode } from 'react'
import { isAnswered, optionsFor, toggleOption } from '../../shared/flow.ts'
import { QUESTIONS, SECTIONS } from '../../shared/questionnaire.ts'
import type { Answer, Answers, ChoiceQuestion, Option, Question, SectionId } from '../../shared/types.ts'
import { useHeadingFocus } from '../lib/useHeadingFocus.ts'

interface Props {
  question: Question
  questions: Question[]
  answers: Answers
  code: string
  warning: ReactNode
  nextLabel: string
  onChange: (answer: Answer) => void
  onNext: () => void
  onUnknown: () => void
  onSkip: () => void
  onBack?: () => void
  onExit: () => void
}

export function QuestionScreen({ question, questions, answers, code, warning, nextLabel, onChange, onNext, onUnknown, onSkip, onBack, onExit }: Props) {
  const heading = useHeadingFocus(question.id)
  const answer = answers[question.id]
  const ready = isAnswered(question, answer, answers) && !answer?.skipped

  return (
    <main className="phone" data-section={question.section}>
      <form className="screen" onSubmit={(event) => { event.preventDefault(); if (ready) onNext() }}>
        <header className="hero">
          <SurveyBar code={code} onExit={onExit} />
          <Progress question={question} questions={questions} />
          {question.readAloud && <p>«{question.readAloud}»</p>}
          <h1 ref={heading} tabIndex={-1} id="question">{question.text}</h1>
        </header>

        <div className="body">
          {warning}
          {question.note && <p className="note"><b>Para usted:</b> {question.note}</p>}
          {question.kind === 'text' ? (
            <>
              <p id="hint" className="hint">Escriba lo que responde la persona, con sus palabras. No incluya nombres ni números de cédula.</p>
              <textarea
                rows={5}
                maxLength={1000}
                aria-labelledby="question"
                aria-describedby="hint"
                value={answer?.text ?? ''}
                onChange={(event) => onChange({ text: event.target.value })}
              />
            </>
          ) : (
            <Choices question={question} answers={answers} code={code} onChange={onChange} />
          )}
        </div>

        <footer className="actions">
          <div className="pair">
            {onBack && <button type="button" className="btn btn-quiet" onClick={onBack}>Atrás</button>}
            <button className="btn" disabled={!ready}>{nextLabel}</button>
          </div>
          <div className="pair">
            {question.kind === 'text' && question.unknown && <button type="button" className="link" onClick={onUnknown}>No sabe</button>}
            <button type="button" className="link" onClick={onSkip}>{question.skip ?? 'Prefiere no responder'}</button>
          </div>
        </footer>
      </form>
    </main>
  )
}

export function SurveyBar({ code, onExit }: { code: string; onExit: () => void }) {
  return (
    <div className="survey-bar">
      <span className="survey-id"><img className="logo" src="/logo.png" alt="" width={36} height={36} />{code}</span>
      <button type="button" className="link" onClick={onExit}>Pausar</button>
    </div>
  )
}

function Choices({ question, answers, code, onChange }: {
  question: ChoiceQuestion
  answers: Answers
  code: string
  onChange: (answer: Answer) => void
}) {
  const answer = answers[question.id]
  const selected = answer?.selected ?? []
  const options = inReadingOrder(question, optionsFor(question, answers), code)
  const toggle = (id: string) => onChange(toggleOption(question, answer, id))

  if (question.dropdown) {
    return (
      <select aria-labelledby="question" value={selected[0] ?? ''} onChange={(event) => toggle(event.target.value)}>
        <option value="" disabled>Elija de la lista</option>
        {options.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
      </select>
    )
  }

  const full = question.max !== undefined && selected.length >= question.max
  const hint = question.kind === 'single' ? 'Marque una respuesta.' : question.max ? `Puede marcar hasta ${question.max} respuestas.` : 'Puede marcar varias respuestas.'
  return (
    <fieldset aria-labelledby="question">
      <p className="hint">{hint}</p>
      {options.map((option) => {
        const checked = selected.includes(option.id)
        return (
          <div key={option.id} className="choice">
            <label className="option">
              <input
                type={question.kind === 'single' ? 'radio' : 'checkbox'}
                name={question.id}
                checked={checked}
                disabled={full && !checked && !option.exclusive}
                onChange={() => toggle(option.id)}
              />
              <span>{option.label}</span>
            </label>
            {checked && option.specify && (
              <Specify
                label={option.specify}
                value={answer?.details?.[option.id] ?? ''}
                onChange={(text) => onChange({ selected, details: { ...answer?.details, [option.id]: text } })}
              />
            )}
          </div>
        )
      })}
    </fieldset>
  )
}

function Specify({ label, value, onChange }: { label: true | string; value: string; onChange: (text: string) => void }) {
  return (
    <label className="specify">
      <span>{label === true ? '¿Cuál?' : label} <small>(opcional, sin nombres)</small></span>
      {label === true
        ? <input type="text" maxLength={120} autoComplete="off" value={value} onChange={(event) => onChange(event.target.value)} />
        : <textarea rows={3} maxLength={1000} value={value} onChange={(event) => onChange(event.target.value)} />}
    </label>
  )
}

/** The random end of the code decides the order, so it stays the same when the question is opened again. */
function inReadingOrder(question: ChoiceQuestion, options: Option[], code: string): Option[] {
  if (!question.alternate || code.charCodeAt(code.length - 1) % 2 === 0) return options
  const isLast = (opt: Option) => Boolean(opt.exclusive || opt.specify)
  return [...options.filter((opt) => !isLast(opt)).reverse(), ...options.filter(isLast)]
}

/** No total: it changes with the answers. The bar uses the place in the whole section, so it never goes back. */
function Progress({ question, questions }: { question: Question; questions: Question[] }) {
  const position = questions.filter((q) => q.section === question.section).indexOf(question) + 1
  const whole = QUESTIONS.filter((q) => q.section === question.section)
  const sections = Object.keys(SECTIONS) as SectionId[]
  const current = sections.indexOf(question.section)
  return (
    <div className="progress">
      <div className="track" aria-hidden="true">
        {sections.map((id, index) => (
          <span key={id}>
            <i style={{ width: index < current ? '100%' : index > current ? 0 : `${((whole.indexOf(question) + 1) / whole.length) * 100}%` }} />
          </span>
        ))}
      </div>
      <p>
        <b>{SECTIONS[question.section]}</b>
        <span>Pregunta {position}</span>
      </p>
    </div>
  )
}
