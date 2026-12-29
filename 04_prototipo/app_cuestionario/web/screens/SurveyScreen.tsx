import { useEffect, useRef, useState } from 'react'
import { firstPending, nextPosition, previousPosition, pruneAnswers, REVIEW, visibleQuestions } from '../../shared/flow.ts'
import { QUESTIONS } from '../../shared/questionnaire.ts'
import type { Answer, Answers, Survey } from '../../shared/types.ts'
import { navigate } from '../lib/router.tsx'
import { CONDITIONS, discardUnfinished, getSurvey, isPending, saveProgress } from '../lib/store.ts'
import { useSurveys } from '../lib/sync.ts'
import { Conditions } from './Conditions.tsx'
import { Message } from './Message.tsx'
import { OfflineNotice } from './Offline.tsx'
import { QuestionScreen } from './QuestionScreen.tsx'
import { Review } from './Review.tsx'

const goToSaved = () => navigate('/guardadas')

export function SurveyScreen({ id }: { id: string }) {
  // null: this phone does not have it.
  const [survey, setSurvey] = useState<Survey | null>()
  const [saveFailed, setSaveFailed] = useState(false)
  // Set while changing one answer from the review screen.
  const [editing, setEditing] = useState(false)
  const latest = useRef<Survey>(undefined)

  useEffect(() => {
    let active = true
    getSurvey(id).then((found) => {
      if (!active) return
      latest.current = found
      setSurvey(found ?? null)
    }, () => active && setSurvey(null))
    return () => { active = false }
  }, [id])

  function update(change: Partial<Survey>) {
    const next = { ...latest.current!, ...change }
    latest.current = next
    setSurvey(next)
    saveProgress(next).then((stored) => {
      setSaveFailed(false)
      if (stored.status === 'in_progress') return
      // Finished here or in another tab: either way, that version is the final one.
      latest.current = stored
      setSurvey(stored)
    }, () => setSaveFailed(true))
  }

  if (survey === undefined) return <main className="phone" aria-busy="true" />
  if (survey === null || survey.status === 'discarded') {
    return (
      <Message title="No encontramos esta encuesta" actions={<button className="btn" onClick={goToSaved}>Ver encuestas guardadas</button>}>
        <p>No está guardada en este teléfono.</p>
      </Message>
    )
  }

  const saveWarning = saveFailed && (
    <div className="warning" role="alert">
      <p>No se pudo guardar la última respuesta. No cierre esta página.</p>
      <button className="btn btn-quiet" onClick={() => update({})}>Guardar otra vez</button>
    </div>
  )

  if (survey.status === 'declined') {
    return (
      <Message
        title="Encuesta no realizada"
        actions={
          <>
            <button className="btn" onClick={() => navigate('/')}>Nueva encuesta</button>
            <button className="btn btn-quiet" onClick={goToSaved}>Ver encuestas guardadas</button>
          </>
        }
      >
        <UploadNotice id={id} />
        <p>Quedó registrado que la persona no está de acuerdo. No se guardó ningún otro dato.</p>
        <p>Código del registro:</p>
        <p className="code code-long">{survey.code}</p>
        <p>Agradezca a la persona por su tiempo.</p>
      </Message>
    )
  }

  if (survey.status === 'finished') {
    return (
      <Message
        title="Encuesta terminada"
        tone="app"
        actions={
          <>
            <button className="btn" onClick={() => navigate('/')}>Nueva encuesta</button>
            <button className="btn btn-quiet" onClick={goToSaved}>Ver encuestas guardadas</button>
          </>
        }
      >
        {saveWarning || <UploadNotice id={id} />}
        <p>Código de la encuesta:</p>
        <p className="code code-long">{survey.code}</p>
        <p>Agradezca a la persona por su tiempo.</p>
      </Message>
    )
  }

  if (survey.position === CONDITIONS) {
    return (
      <Conditions
        code={survey.code}
        onExit={goToSaved}
        onStart={() => update({ position: QUESTIONS[0]!.id })}
        onReject={() => discardUnfinished(id).then(() => navigate('/'), () => setSaveFailed(true))}
      />
    )
  }

  const warning = saveWarning || <OfflineNotice />
  const questions = visibleQuestions(survey.answers)
  const question = questions.find((q) => q.id === survey.position)

  if (!question) {
    return (
      <Review
        survey={survey}
        warning={warning}
        onExit={goToSaved}
        onBack={() => update({ position: previousPosition(REVIEW, survey.answers) })}
        onEdit={(position) => { setEditing(true); update({ position }) }}
        onFinish={() => {
          // Leaving in the middle of an edit can leave a question open.
          const pending = firstPending(survey.answers)
          if (pending) return update({ position: pending })
          update({ status: 'finished', finishedAt: new Date().toISOString(), answers: pruneAnswers(survey.answers) })
        }}
      />
    )
  }

  function goOn(answers: Answers) {
    if (!editing) return update({ answers, position: nextPosition(question!.id, answers) })
    // After an edit, stop only at questions the change opened; otherwise return to the review.
    const pending = firstPending(answers)
    if (!pending) setEditing(false)
    update({ answers, position: pending ?? REVIEW })
  }

  const back = previousPosition(question.id, survey.answers)
  return (
    <QuestionScreen
      key={question.id}
      question={question}
      questions={questions}
      answer={survey.answers[question.id]}
      code={survey.code}
      warning={warning}
      nextLabel={editing ? 'Guardar cambio' : 'Siguiente'}
      onExit={goToSaved}
      onChange={(answer: Answer) => update({ answers: { ...survey.answers, [question.id]: answer } })}
      onNext={() => goOn(survey.answers)}
      onSkip={() => goOn({ ...survey.answers, [question.id]: { skipped: true } })}
      onBack={back && !editing ? () => update({ position: back }) : undefined}
    />
  )
}

function UploadNotice({ id }: { id: string }) {
  const survey = useSurveys().surveys?.find((s) => s.id === id)
  if (survey && !survey.rejected && !isPending(survey)) return <p role="status"><b>Ya está sincronizada con la base de datos.</b></p>
  if (survey?.rejected) return <p className="warning" role="alert">El servidor no aceptó este registro. Sigue guardado en este teléfono: avise a coordinación.</p>
  return (
    <p className="notice" role="status">
      <b>Guardada en este teléfono.</b> Para enviarla, toque «Sincronizar» en las encuestas guardadas.
    </p>
  )
}
