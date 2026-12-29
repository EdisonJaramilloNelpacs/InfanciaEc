import { useRef, useState } from 'react'
import { keepStorage } from '../lib/device.ts'
import { Link, navigate } from '../lib/router.tsx'
import { isPending, newSurvey, saveProgress } from '../lib/store.ts'
import { useSurveys } from '../lib/sync.ts'
import { Message, TestBanner } from './Message.tsx'
import { InstallHelp, OfflineNotice } from './Offline.tsx'

/** The app opens here. The answer is stored either way; nothing else is stored after a "no". */
export function NewSurvey() {
  const [accepted, setAccepted] = useState<boolean>()
  const [failed, setFailed] = useState(false)
  const saving = useRef(false) // a double tap must not create two surveys
  const { surveys } = useSurveys()
  const unfinished = surveys?.filter((s) => s.status === 'in_progress').length ?? 0
  const pending = surveys?.filter(isPending).length ?? 0

  async function save() {
    if (saving.current || accepted === undefined) return
    saving.current = true
    keepStorage()
    const survey = newSurvey(accepted)
    try {
      await saveProgress(survey)
      navigate(`/encuesta/${survey.id}`)
    } catch {
      setFailed(true)
      saving.current = false
    }
  }

  return (
    <Message
      title="Nueva encuesta"
      actions={<button className="btn" disabled={accepted === undefined} onClick={save}>{accepted === false ? 'Guardar respuesta' : 'Continuar'}</button>}
    >
      <TestBanner />
      <OfflineNotice />
      {failed && <p className="warning" role="alert">No se pudo guardar en este teléfono. Abra la página en una ventana normal, no en modo privado.</p>}
      <h2>Lea este aviso a la persona</h2>
      <div className="read-aloud">
        <p>Queremos mejorar la aplicación InfanciaEc. Le haré entre 20 y 30 preguntas sobre su familia, su teléfono y la aplicación.</p>
        <p>No le pediré su nombre ni su número de cédula. Puede no responder alguna pregunta o detenerse cuando quiera. No hay respuestas buenas ni malas.</p>
        <p>Sus respuestas se guardan con un código y se envían al equipo que hace el estudio.</p>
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
