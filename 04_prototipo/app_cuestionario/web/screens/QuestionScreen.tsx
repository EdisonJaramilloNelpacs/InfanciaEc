import type { ReactNode } from 'react'
import { isAnswered, toggleOption } from '../../shared/flow.ts'
import { SECTIONS } from '../../shared/questionnaire.ts'
import type { Answer, Question, SectionId } from '../../shared/types.ts'
import { useHeadingFocus } from '../lib/useHeadingFocus.ts'

interface Props {
  question: Question
  questions: Question[]
  answer: Answer | undefined
  code: string
  warning: ReactNode
  nextLabel: string
  onChange: (answer: Answer) => void
  onNext: () => void
  onSkip: () => void
  onBack?: () => void
  onExit: () => void
}

export function QuestionScreen({ question, questions, answer, code, warning, nextLabel, onChange, onNext, onSkip, onBack, onExit }: Props) {
  const heading = useHeadingFocus(question.id)
  const ready = isAnswered(question, answer) && !answer?.skipped
  const specify = question.kind !== 'text' && question.options.find((opt) => opt.specify && answer?.selected?.includes(opt.id))

  return (
    <main className="phone" data-section={question.section}>
      <form className="screen" onSubmit={(event) => { event.preventDefault(); if (ready) onNext() }}>
        <header className="hero">
          <SurveyBar code={code} onExit={onExit} />
          <Progress question={question} questions={questions} />
          <h1 ref={heading} tabIndex={-1} id="question">{question.text}</h1>
        </header>

        <div className="body">
          {warning}
          {question.kind === 'text' ? (
            <>
              <p id="hint" className="hint">Escriba lo que responde la persona. No incluya nombres ni números de cédula.</p>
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
            <fieldset aria-labelledby="question">
              <p className="hint">{question.kind === 'single' ? 'Marque una respuesta.' : 'Puede marcar varias respuestas.'}</p>
              {question.options.map((option) => (
                <label key={option.id} className="option">
                  <input
                    type={question.kind === 'single' ? 'radio' : 'checkbox'}
                    name={question.id}
                    checked={answer?.selected?.includes(option.id) ?? false}
                    onChange={() => onChange(toggleOption(question, answer, option.id))}
                  />
                  <span>{option.label}</span>
                </label>
              ))}
              {specify && (
                <label className="specify">
                  ¿Cuál? <small>(opcional)</small>
                  <input
                    type="text"
                    maxLength={120}
                    autoComplete="off"
                    value={answer?.text ?? ''}
                    onChange={(event) => onChange({ ...answer, text: event.target.value })}
                  />
                </label>
              )}
            </fieldset>
          )}
        </div>

        <footer className="actions">
          <div className="pair">
            {onBack && <button type="button" className="btn btn-quiet" onClick={onBack}>Atrás</button>}
            <button className="btn" disabled={!ready}>{nextLabel}</button>
          </div>
          {!question.required && <button type="button" className="link" onClick={onSkip}>Prefiere no responder</button>}
        </footer>
      </form>
    </main>
  )
}

export function SurveyBar({ code, onExit }: { code: string; onExit: () => void }) {
  return (
    <div className="survey-bar">
      <span>{code}</span>
      <button type="button" className="link" onClick={onExit}>Pausar</button>
    </div>
  )
}

/** Progress by section: the total changes with the answers, so a single "5 de 28" would jump around. */
function Progress({ question, questions }: { question: Question; questions: Question[] }) {
  const inSection = questions.filter((q) => q.section === question.section)
  const position = inSection.indexOf(question) + 1
  const sections = Object.keys(SECTIONS) as SectionId[]
  const current = sections.indexOf(question.section)
  // Until I1 is answered, the length of the app section is unknown.
  const open = question.id === 'I1'
  return (
    <div className="progress">
      <div className="track" aria-hidden="true">
        {sections.map((id, index) => (
          <span key={id}>
            <i style={{ width: index < current ? '100%' : index > current ? 0 : `${(position / (open ? 8 : inSection.length)) * 100}%` }} />
          </span>
        ))}
      </div>
      <p>
        <b>{SECTIONS[question.section]}</b>
        <span>{open ? 'Pregunta 1' : `Pregunta ${position} de ${inSection.length}`}</span>
      </p>
    </div>
  )
}
