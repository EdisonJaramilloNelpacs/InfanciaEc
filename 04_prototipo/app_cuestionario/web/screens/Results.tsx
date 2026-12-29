import QRCode from 'qrcode'
import { useEffect, useRef, useState } from 'react'
import type { ResultsSummary } from '../../shared/types.ts'
import { api, isSignedOut } from '../lib/api.ts'
import { Link } from '../lib/router.tsx'
import { Message, TestBanner } from './Message.tsx'
import { PasswordForm } from './PasswordForm.tsx'

const POLL_MS = 15_000
const EMPTY: ResultsSummary = { accepted: 0, declined: 0, surveys: [] }

const formatDate = (iso: string) =>
  new Intl.DateTimeFormat('es-EC', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(iso))

/** For coordination: what has arrived from every phone, the Excel file and the QR that opens the app. */
export function Results() {
  const [access, setAccess] = useState<'checking' | 'signed_out' | 'offline' | 'ready'>('checking')
  const [{ accepted, declined, surveys }, setResults] = useState(EMPTY)
  const [qr, setQr] = useState('')
  const projection = useRef<HTMLDialogElement>(null)
  const link = location.origin

  const load = () =>
    api<ResultsSummary>('/results/surveys').then(
      (found) => { setResults(found); setAccess('ready') },
      (error) => setAccess(isSignedOut(error) ? 'signed_out' : 'offline'),
    )

  useEffect(() => {
    void load()
    void QRCode.toDataURL(link, { width: 960, margin: 2, errorCorrectionLevel: 'M' }).then(setQr)
  }, [link])

  const live = access === 'ready' || access === 'offline'
  useEffect(() => {
    if (!live) return
    const timer = setInterval(load, POLL_MS)
    return () => clearInterval(timer)
  }, [live])

  if (access === 'checking') return <main className="desk" aria-busy="true" />
  if (access === 'signed_out') {
    return (
      <Message title="Resultados">
        <p>Esta parte es para coordinación.</p>
        <PasswordForm
          submitLabel="Ver resultados"
          onSubmit={async (data) => {
            await api('/login', { method: 'POST', body: { password: String(data.get('password')) } })
            await load()
          }}
        />
        <Link className="link" href="/">Ir a nueva encuesta</Link>
      </Message>
    )
  }

  const count = (group: string) => surveys.filter((s) => s.group === group).length
  const isLocal = ['localhost', '127.0.0.1'].includes(location.hostname)

  return (
    <main className="desk" data-section="ficha">
      <TestBanner />
      {access === 'offline' && <p className="notice" role="status">Sin conexión con el servidor. Se actualizará al volver la conexión.</p>}
      <Link href="/" className="back">Ir a nueva encuesta</Link>
      <h1>Resultados</h1>

      <div className="split">
        <section className="panel share">
          <h2>QR para los encuestadores</h2>
          {qr && <img src={qr} alt="Código QR que abre la aplicación de encuestas" width={300} height={300} />}
          <p className="url">{link}</p>
          {isLocal && <p className="hint">Este QR apunta a su propia computadora y no abre en un teléfono.</p>}
          <button className="btn" onClick={() => projection.current?.showModal()}>Mostrar el QR en grande</button>
        </section>

        <section>
          <h2>Participación</h2>
          <p>Personas consultadas: {accepted + declined}. De acuerdo: {accepted}. No están de acuerdo: {declined}.</p>
          <h2>Encuestas terminadas</h2>
          <p>{surveys.length === 0
            ? 'Todavía no llega ninguna.'
            : `Total: ${surveys.length}. Grupo A, de 0 a 23 meses: ${count('A')}. Grupo B, de 2 a 6 años: ${count('B')}.`}</p>
          {accepted + declined > 0 && <a className="btn btn-quiet" href="/api/results/export.xlsx" download>Descargar en Excel</a>}
          <ul className="rows">
            {surveys.map((s) => (
              <li key={s.id}>
                <div><b>{s.code}</b><span>Grupo {s.group}, {formatDate(s.finishedAt)}</span></div>
              </li>
            ))}
          </ul>
          <button className="link" onClick={() => api('/logout', { method: 'POST' }).then(() => { setResults(EMPTY); setAccess('signed_out') }, () => setAccess('offline'))}>
            Salir de resultados
          </button>
        </section>
      </div>

      <dialog ref={projection} className="projection" aria-label="Código QR en grande">
        <p>Apunte la cámara de su teléfono a este código</p>
        {qr && <img src={qr} alt="" />}
        <button className="btn btn-quiet" onClick={() => projection.current?.close()}>Cerrar</button>
      </dialog>
    </main>
  )
}
