import { useSyncExternalStore } from 'react'

// A new version is downloaded in the background and waits: it never replaces a survey in progress by itself.
const CHECK_MS = 60 * 60 * 1000

let waiting: ServiceWorker | undefined
const listeners = new Set<() => void>()

function announce(worker: ServiceWorker | null) {
  // Without a controller this is the first visit, not an update.
  if (!worker || !navigator.serviceWorker.controller) return
  waiting = worker
  listeners.forEach((listener) => listener())
}

async function watch() {
  const registration = await navigator.serviceWorker.ready
  announce(registration.waiting)
  registration.addEventListener('updatefound', () => {
    const worker = registration.installing
    worker?.addEventListener('statechange', () => {
      if (worker.state === 'installed') announce(worker)
    })
  })
  // An installed app can stay open for days, so it also looks when it comes back to the screen or online.
  const check = () => {
    if (navigator.onLine && document.visibilityState === 'visible') void registration.update().catch(() => {})
  }
  document.addEventListener('visibilitychange', check)
  addEventListener('online', check)
  setInterval(check, CHECK_MS)
}

if ('serviceWorker' in navigator && import.meta.env.PROD) void watch()

/** Changes to the downloaded version and reopens the app. What is saved on the phone stays. */
function applyUpdate() {
  navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true })
  waiting?.postMessage({ type: 'SKIP_WAITING' })
}

/** Undefined while the app is up to date. */
export function useUpdate(): (() => void) | undefined {
  const worker = useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => waiting,
  )
  return worker && applyUpdate
}
