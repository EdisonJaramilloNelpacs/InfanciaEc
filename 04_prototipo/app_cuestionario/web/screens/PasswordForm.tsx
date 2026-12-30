import { useState, type FormEvent, type ReactNode } from 'react'
import { ApiError } from '../lib/api.ts'

/** Password field, busy state and error messages. `children` adds fields before the password. */
export function PasswordForm({ children, submitLabel, onSubmit }: {
  children?: ReactNode
  submitLabel: string
  onSubmit: (data: FormData) => Promise<void>
}) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      await onSubmit(new FormData(event.currentTarget))
    } catch (failure) {
      const status = failure instanceof ApiError ? failure.status : 0
      setError(
        status === 401 ? 'La contraseña no es correcta.'
        : status === 429 ? 'Hubo demasiados intentos. Espere 15 minutos y vuelva a probar.'
        : navigator.onLine ? 'El servidor no responde. Vuelva a probar en unos minutos.'
        : 'Sin conexión a internet. Conéctese y vuelva a probar.',
      )
    }
    setBusy(false)
  }

  return (
    <form className="stack" onSubmit={submit}>
      {children}
      <label>
        Contraseña
        <input name="password" type="password" autoComplete="current-password" required aria-invalid={Boolean(error)} aria-describedby={error ? 'password-error' : undefined} />
      </label>
      {error && <p id="password-error" className="error" role="alert">{error}</p>}
      <button className="btn" disabled={busy}>{busy ? 'Un momento…' : submitLabel}</button>
    </form>
  )
}
