import { surveyCode, uuid } from '../../shared/ids.ts'
import { QUESTIONNAIRE_VERSION, QUESTIONS } from '../../shared/questionnaire.ts'
import type { Survey } from '../../shared/types.ts'

// Every survey is saved first in this browser's IndexedDB, so it works offline.
// sync.ts sends the agreements and the finished surveys, only when the surveyor taps «Sincronizar».
const DB_NAME = 'encuestas-infanciaec'
const STORE = 'surveys'

let opening: Promise<IDBDatabase> | undefined

function open(): Promise<IDBDatabase> {
  opening ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1)
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: 'id' })
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  }).catch((error) => {
    opening = undefined
    throw error
  })
  return opening
}

/** Resolves when the transaction ends, not the request: only then is the data on disk. */
async function run<T>(mode: IDBTransactionMode, work: (surveys: IDBObjectStore, done: (value: T) => void) => void): Promise<T> {
  let tx: IDBTransaction
  try {
    tx = (await open()).transaction(STORE, mode)
  } catch {
    // Phones can close the connection while the app is in the background: open it again.
    opening = undefined
    tx = (await open()).transaction(STORE, mode)
  }
  return new Promise((resolve, reject) => {
    let result: T
    work(tx.objectStore(STORE), (value) => { result = value })
    tx.oncomplete = () => resolve(result)
    tx.onerror = tx.onabort = () => reject(tx.error)
  })
}

export const getSurvey = (id: string) =>
  run<Survey | undefined>('readonly', (surveys, done) => {
    const request = surveys.get(id)
    request.onsuccess = () => done(request.result)
  })

export async function listSurveys(): Promise<Survey[]> {
  const all = await run<Survey[]>('readwrite', (surveys, done) => {
    const request = surveys.getAll()
    request.onsuccess = () => {
      // Earlier versions stored the people who said no.
      const refused = (request.result as Survey[]).filter((s) => s.accepted === false)
      for (const { id } of refused) surveys.delete(id)
      done(request.result.filter((s: Survey) => !refused.includes(s)))
    }
  })
  return all.sort((a, b) => b.consentAt.localeCompare(a.consentAt))
}

/** Only a survey in progress can change: an old window still open gets the final one back. */
export const saveProgress = (survey: Survey) =>
  run<Survey>('readwrite', (surveys, done) => {
    const request = surveys.get(survey.id)
    request.onsuccess = () => {
      const stored: Survey | undefined = request.result
      if (stored && stored.status !== 'in_progress') return done(stored)
      // The upload may have marked it while the person was answering.
      const next = { ...survey, consentSyncedAt: stored?.consentSyncedAt }
      surveys.put(next)
      done(next)
    }
  })

/** Adds the upload result to whatever is stored now: the answers may have changed during the request. */
export const markUpload = (id: string, change: Pick<Survey, 'consentSyncedAt' | 'syncedAt' | 'rejected'>) =>
  run<void>('readwrite', (surveys) => {
    const request = surveys.get(id)
    request.onsuccess = () => {
      const stored: Survey | undefined = request.result
      if (!stored) return
      if (stored.status === 'discarded') surveys.delete(id)
      // Once the server has them, the answers do not stay on the phone.
      else surveys.put({ ...stored, ...change, ...(change.syncedAt && { answers: {} }) })
    }
  })

/** Drops the answers of an unfinished survey. The "yes" waits here if the server does not have it yet. */
export const discardUnfinished = (id: string) =>
  run<void>('readwrite', (surveys) => {
    const request = surveys.get(id)
    request.onsuccess = () => {
      const stored: Survey | undefined = request.result
      if (stored?.status !== 'in_progress') return
      if (needsConsentUpload(stored)) surveys.put({ ...stored, status: 'discarded', answers: {} })
      else surveys.delete(id)
    }
  })

export const needsConsentUpload = (s: Survey) => s.accepted !== undefined && !s.consentSyncedAt && !s.rejected
export const needsSurveyUpload = (s: Survey) => s.status === 'finished' && !s.syncedAt && !s.rejected

/** Has something the server does not have yet. */
export const isPending = (s: Survey) => needsConsentUpload(s) || needsSurveyUpload(s)

/** Only for people who agreed: after a "no", nothing is stored. */
export const newSurvey = (): Survey => ({
  id: uuid(),
  code: surveyCode(),
  questionnaireVersion: QUESTIONNAIRE_VERSION,
  accepted: true,
  status: 'in_progress',
  answers: {},
  position: QUESTIONS[0]!.id,
  consentAt: new Date().toISOString(),
})
