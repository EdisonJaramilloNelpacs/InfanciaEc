import { useState } from 'react'
import { SurveyBar } from './QuestionScreen.tsx'
import { Message } from './Message.tsx'

const CONDITIONS = ['Es mayor de 18 años', 'Tiene a su cargo a una niña o un niño de 0 a 6 años']

/** Shown after a "yes", before the first question. */
export function Conditions({ code, onStart, onReject, onExit }: {
  code: string
  onStart: () => void
  onReject: () => void
  onExit: () => void
}) {
  const [checked, setChecked] = useState<string[]>([])
  return (
    <Message
      title="Confirme con la persona"
      actions={
        <>
          <button className="btn" disabled={checked.length < CONDITIONS.length} onClick={onStart}>Empezar preguntas</button>
          <button className="link" onClick={onReject}>No cumple, terminar aquí</button>
        </>
      }
    >
      <SurveyBar code={code} onExit={onExit} />
      <div className="checks">
        {CONDITIONS.map((label) => (
          <label key={label} className="option">
            <input
              type="checkbox"
              checked={checked.includes(label)}
              onChange={() => setChecked(checked.includes(label) ? checked.filter((c) => c !== label) : [...checked, label])}
            />
            <span>{label}</span>
          </label>
        ))}
      </div>
      <p className="hint">Si no cumple alguna condición, agradezca y termine aquí. Solo queda registrado que estuvo de acuerdo.</p>
    </Message>
  )
}
