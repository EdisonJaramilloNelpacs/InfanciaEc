import { useEffect, useState, useSyncExternalStore } from 'react'
import { isSyncing } from './sync.ts'

// Surveyors never have to do anything: a new version downloads and takes over by itself,
// and the app reopens with it as soon as nobody is in the middle of something.
const CHECK_MS = 60 * 60 * 1000
const UPDATED = 'updated'

let ready = false
const listeners = new Set<() => void>()

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  // Without a controller this is the first visit, not an update.
  let controlled = Boolean(navigator.serviceWorker.controller)
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (controlled) {
      ready = true
      listeners.forEach((listener) => listener())
    }
    controlled = true
  })
  // An installed app can stay open for days, so it also looks when it comes back to the screen or online.
  const check = () => {
    if (navigator.onLine && document.visibilityState === 'visible') {
      void navigator.serviceWorker.ready.then((registration) => registration.update()).catch(() => {})
    }
  }
  document.addEventListener('visibilitychange', check)
  addEventListener('online', check)
  setInterval(check, CHECK_MS)
}

/** Something on screen would be lost: an upload, a marked answer, a password or the large QR. */
const isBusy = () => isSyncing() || Boolean(document.querySelector('input:checked, input[type=password]:focus, dialog[open]'))

/** Reopens the app with the new version. `inSurvey` holds it until the survey ends or is paused. */
export function useAutoUpdate(inSurvey: boolean) {
  const update = useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => ready,
  )
  useEffect(() => {
    if (!update || inSurvey) return
    const timer = setInterval(() => {
      if (isBusy()) return
      clearInterval(timer)
      try {
        sessionStorage.setItem(UPDATED, '1')
      } catch { /* The notice is optional. */ }
      location.reload()
    }, 500)
    return () => clearInterval(timer)
  }, [update, inSurvey])
}

/** True for a few seconds after the app updated itself. */
export function useJustUpdated(): boolean {
  const [shown, setShown] = useState(() => {
    try {
      return sessionStorage.getItem(UPDATED) !== null
    } catch {
      return false
    }
  })
  useEffect(() => {
    if (!shown) return
    const timer = setTimeout(() => {
      sessionStorage.removeItem(UPDATED)
      setShown(false)
    }, 8000)
    return () => clearTimeout(timer)
  }, [shown])
  return shown
}
