import { useRef, useState } from 'react'
import { keepStorage } from '../lib/device.ts'
import { Link, navigate } from '../lib/router.tsx'
import { isPending, newSurvey, saveProgress } from '../lib/store.ts'
import { useSurveys } from '../lib/sync.ts'
import { Message } from './Message.tsx'
import { InstallHelp, OfflineNotice, UpdateNotice } from './Offline.tsx'

/** The app opens here. After a "no", nothing is stored on the phone or the server. */
export function NewSurvey() {
  const [accepted, setAccepted] = useState<boolean>()
  const [refused, setRefused] = useState(false)
  const [failed, setFailed] = useState(false)
  const saving = useRef(false) // a double tap must not create two surveys
  const { surveys } = useSurveys()
  const unfinished = surveys?.filter((s) => s.status === 'in_progress').length ?? 0
  const pending = surveys?.filter(isPending).length ?? 0

  async function save() {
    if (accepted === false) return setRefused(true)
    if (saving.current || !accepted) return
    saving.current = true
    keepStorage()
    const survey = newSurvey()
    try {
      await saveProgress(survey)
      navigate(`/encuesta/${survey.id}`)
    } catch {
      setFailed(true)
      saving.current = false
    }
  }

  if (refused) {
    return (
      <Message
        title="Encuesta no realizada"
        actions={<button className="btn" onClick={() => { setAccepted(undefined); setRefused(false) }}>Nueva encuesta</button>}
      >
        <p>Agradezca a la persona por su tiempo.</p>
        <p>No se guardó ningún dato.</p>
      </Message>
    )
  }

  return (
    <Message
      title="Nueva encuesta"
      actions={<button className="btn" disabled={accepted === undefined} onClick={save}>Continuar</button>}
    >
      <UpdateNotice />
      <OfflineNotice />
      {failed && <p className="warning" role="alert">No se pudo guardar en este teléfono. Abra la página en una ventana normal, no en modo privado.</p>}
      <p className="note"><b>Para usted:</b> Haga la encuesta en privado. Verifique que nadie más de ese hogar haya participado. Lea también la hoja informativa y resuelva las dudas.</p>
      <h2>Lea este aviso a la persona</h2>
      <div className="read-aloud">
        <p>Queremos mejorar InfanciaEc. Su opinión cuenta aunque nunca haya usado la aplicación. La encuesta dura entre 20 y 30 minutos.</p>
        <p>Puede omitir preguntas o retirarse sin que esto afecte sus servicios. Analizaremos las respuestas en conjunto. Después podrá elegir si participa en una conversación de 40 minutos con otras familias.</p>
        <p>No le pediré su nombre ni su número de cédula. Sus respuestas se guardan con un código y se envían al equipo que hace el estudio.</p>
      </div>
      <h2 id="agree">¿Está de acuerdo con realizar la encuesta?</h2>
      <fieldset aria-labelledby="agree">
        {[true, false].map((value) => (
          <label key={String(value)} className="option">
            <input type="radio" name="accepted" checked={accepted === value} onChange={() => setAccepted(value)} />
            <span>{value ? 'Sí, está de acuerdo' : 'No está de acuerdo'}</span>
          </label>
        ))}
      </fieldset>
      <Link className="link" href="/guardadas">
        Encuestas de este teléfono{unfinished > 0 && `, ${unfinished} sin terminar`}{pending > 0 && `, ${pending} por sincronizar`}
      </Link>
      <InstallHelp />
    </Message>
  )
}
