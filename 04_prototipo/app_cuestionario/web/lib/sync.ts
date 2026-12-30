import { useEffect, useState } from 'react'
import type { Survey } from '../../shared/types.ts'
import { api, ApiError } from './api.ts'
import { isPending, listSurveys, markUpload, needsConsentUpload, needsSurveyUpload } from './store.ts'

const listeners = new Set<() => void>()
const notify = () => listeners.forEach((listener) => listener())

async function upload(survey: Survey): Promise<'sent' | 'rejected'> {
  const { id, code, accepted, questionnaireVersion, answers, consentAt, finishedAt } = survey
  try {
    if (needsConsentUpload(survey)) {
      await api('/consents', { method: 'POST', body: { id, code, accepted, answeredAt: consentAt } })
      await markUpload(id, { consentSyncedAt: new Date().toISOString() })
    }
    if (needsSurveyUpload(survey)) {
      await api('/surveys', { method: 'POST', body: { id, code, questionnaireVersion, answers, consentAt, finishedAt } })
      await markUpload(id, { syncedAt: new Date().toISOString() })
    }
    return 'sent'
  } catch (error) {
    // Only invalid data will never be accepted. Everything else can work later.
    if (!(error instanceof ApiError) || error.status !== 400) throw error
    await markUpload(id, { rejected: true })
    return 'rejected'
  }
}

export interface SyncResult {
  sent: number
  /** Reached the server, but it could not store them. They stay on the phone. */
  failed: number
  /** no_internet: the phone has no connection. no_server: it has one, but the server does not answer. */
  stopped?: 'no_internet' | 'no_server'
}

let syncing = false
export const isSyncing = () => syncing

/** Runs only when the surveyor asks for it. Repeating it never creates duplicates. */
export async function syncSurveys(): Promise<SyncResult> {
  syncing = true
  try {
    return await sendAll()
  } finally {
    syncing = false
  }
}

async function sendAll(): Promise<SyncResult> {
  const result: SyncResult = { sent: 0, failed: 0 }
  if (!navigator.onLine) return { ...result, stopped: 'no_internet' }
  for (const survey of (await listSurveys()).filter(isPending)) {
    try {
      if (await upload(survey) === 'sent') result.sent++
      else result.failed++
    } catch (error) {
      if (!(error instanceof ApiError)) {
        // The rest would fail too. onLine can be wrong, so look at it again.
        result.stopped = navigator.onLine ? 'no_server' : 'no_internet'
        break
      }
      result.failed++
    } finally {
      notify()
    }
  }
  return result
}

/** The surveys on this phone, updated as they are sent. Undefined while loading. */
export function useSurveys(): { surveys?: Survey[]; failed: boolean; reload: () => void } {
  const [surveys, setSurveys] = useState<Survey[]>()
  const [failed, setFailed] = useState(false)
  const reload = () => void listSurveys().then(setSurveys, () => setFailed(true))
  useEffect(() => {
    reload()
    listeners.add(reload)
    return () => void listeners.delete(reload)
  }, [])
  return { surveys, failed, reload }
}
