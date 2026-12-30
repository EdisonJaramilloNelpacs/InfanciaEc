import type { ReactNode } from 'react'
import { describeAnswer, visibleQuestions } from '../../shared/flow.ts'
import { SECTIONS } from '../../shared/questionnaire.ts'
import type { SectionId, Survey } from '../../shared/types.ts'
import { useHeadingFocus } from '../lib/useHeadingFocus.ts'
import { SurveyBar } from './QuestionScreen.tsx'

export function Review({ survey, warning, onBack, onEdit, onFinish, onExit }: {
  survey: Survey
  warning: ReactNode
  onBack: () => void
  onEdit: (id: string) => void
  onFinish: () => void
  onExit: () => void
}) {
  const heading = useHeadingFocus('review')
  const questions = visibleQuestions(survey.answers)
  return (
    <main className="phone" data-section="app">
      <header className="hero">
        <SurveyBar code={survey.code} onExit={onExit} />
        <h1 ref={heading} tabIndex={-1}>Revise las respuestas</h1>
        <p>Toque una respuesta para cambiarla. Al terminar la encuesta, ya no se podrá modificar.</p>
      </header>
      <div className="body">
        {warning}
        {(Object.keys(SECTIONS) as SectionId[]).map((section) => (
          <section key={section} data-section={section} className="summary">
            <h2>{SECTIONS[section]}</h2>
            {questions.filter((q) => q.section === section).map((q) => (
              <button key={q.id} type="button" onClick={() => onEdit(q.id)}>
                <span>{q.text}</span>
                <b>{describeAnswer(q, survey.answers[q.id], survey.answers)}</b>
              </button>
            ))}
          </section>
        ))}
      </div>
      <footer className="actions">
        <div className="pair">
          <button className="btn btn-quiet" onClick={onBack}>Atrás</button>
          <button className="btn" onClick={onFinish}>Terminar encuesta</button>
        </div>
      </footer>
    </main>
  )
}
