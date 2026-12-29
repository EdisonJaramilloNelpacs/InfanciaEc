import { useState } from 'react'
import type { Survey } from '../../shared/types.ts'
import { Link, navigate } from '../lib/router.tsx'
import { discardUnfinished, isPending } from '../lib/store.ts'
import { syncSurveys, useSurveys, type SyncResult } from '../lib/sync.ts'
import { Message } from './Message.tsx'
import { InstallHelp, OfflineNotice, OfflineReady } from './Offline.tsx'

function uploadLabel(s: Survey): string {
  const upload = s.rejected ? 'no se pudo sincronizar' : isPending(s) ? 'por sincronizar' : 'sincronizada'
  return s.status === 'declined' ? `No está de acuerdo, ${upload}` : `Terminada, ${upload}`
}

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

function describe({ sent, failed, stopped }: SyncResult): { ok: boolean; text: string } {
  const parts: string[] = []
  if (sent) parts.push(`${count(sent, 'registro sincronizado', 'registros sincronizados')}.`)
  if (failed) parts.push(`${count(failed, 'registro no se pudo guardar en el servidor. Sigue', 'registros no se pudieron guardar en el servidor. Siguen')} en este teléfono.`)
  if (stopped === 'no_internet') parts.push('No hay internet. Conéctese y vuelva a tocar «Sincronizar». No se perdió nada.')
  if (stopped === 'no_server') parts.push('Hay conexión, pero el servidor no responde. Pruebe de nuevo en unos minutos. No se perdió nada.')
  return { ok: !failed && !stopped, text: parts.join(' ') }
}

/** Everything on this phone: paused surveys to continue, and finished ones with their upload state. */
export function SavedSurveys() {
  const { surveys, failed, reload } = useSurveys()
  const [deleting, setDeleting] = useState('')
  const [syncing, setSyncing] = useState(false)
  const [result, setResult] = useState<ReturnType<typeof describe>>()

  const unfinished = surveys?.filter((s) => s.status === 'in_progress') ?? []
  const pending = surveys?.filter(isPending) ?? []
  const done = surveys?.filter((s) => s.status === 'finished' || s.status === 'declined') ?? []

  async function sync() {
    setSyncing(true)
    setResult(undefined)
    try {
      setResult(describe(await syncSurveys()))
    } catch {
      setResult({ ok: false, text: 'No se pudo leer lo guardado en este teléfono. Cierre la aplicación y vuelva a abrirla.' })
    }
    setSyncing(false)
  }

  async function remove(id: string) {
    await discardUnfinished(id).catch(() => {})
    setDeleting('')
    reload()
  }

  return (
    <Message title="Encuestas de este teléfono" actions={
      <>
        {syncing && <p className="hint" role="status">Puede tardar hasta un minuto. No cierre esta pantalla.</p>}
        {result && <p className={result.ok ? 'sync-ok' : 'warning'} role="status">{result.text}</p>}
        <button className="btn" disabled={syncing || pending.length === 0} onClick={sync}>
          {syncing ? 'Sincronizando…' : pending.length ? `Sincronizar (${pending.length})` : 'Todo está sincronizado'}
        </button>
        <button className="btn btn-quiet" onClick={() => navigate('/')}>Nueva encuesta</button>
      </>
    }>
      <OfflineNotice />
      {failed && <p className="warning" role="alert">El navegador no permite guardar datos. Abra esta página en una ventana normal, no en modo privado.</p>}
      {pending.length > 0 && (
        <p className="notice">Por sincronizar: {pending.length}. Hasta que toque «Sincronizar», están solo en este teléfono.</p>
      )}

      {unfinished.length > 0 && (
        <section className="stack">
          <h2>Sin terminar</h2>
          <ul className="rows">
            {unfinished.map((s) => (
              <li key={s.id}>
                {deleting === s.id ? (
                  <section className="warning" role="alert">
                    <p>Se borrarán las respuestas de {s.code}. No se pueden recuperar.</p>
                    <span className="pair">
                      <button className="btn btn-quiet" onClick={() => setDeleting('')}>Cancelar</button>
                      <button className="btn" onClick={() => remove(s.id)}>Borrar</button>
                    </span>
                  </section>
                ) : (
                  <div>
                    <Link className="resume" href={`/encuesta/${s.id}`}>Continuar {s.code}</Link>
                    <button className="link" onClick={() => setDeleting(s.id)} aria-label={`Borrar ${s.code}`}>Borrar</button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="stack">
        <h2>Cerradas</h2>
        {surveys && done.length === 0 && <p>Todavía no hay encuestas cerradas.</p>}
        <ul className="rows">
          {done.map((s) => <li key={s.id}><div><b>{s.code}</b><span>{uploadLabel(s)}</span></div></li>)}
        </ul>
      </section>

      <section className="stack">
        <h2>Uso sin internet</h2>
        <OfflineReady />
        <InstallHelp />
        <Link className="link" href="/resultados">Ver resultados</Link>
      </section>
    </Message>
  )
}
