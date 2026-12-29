import { useEffect, useState, useSyncExternalStore } from 'react'

export type OfflineStatus = 'preparing' | 'ready' | 'unavailable'

/** 'ready' means the whole app is stored on the device and opens without a connection. */
export function useOfflineStatus(): OfflineStatus {
  // Service workers need HTTPS (or localhost), and the dev server does not register one.
  const available = 'serviceWorker' in navigator && import.meta.env.PROD
  const [status, setStatus] = useState<OfflineStatus>(available ? 'preparing' : 'unavailable')
  useEffect(() => {
    if (available) navigator.serviceWorker.ready.then(() => setStatus('ready'))
  }, [available])
  return status
}

export function useOnline(): boolean {
  return useSyncExternalStore(
    (listener) => {
      addEventListener('online', listener)
      addEventListener('offline', listener)
      return () => {
        removeEventListener('online', listener)
        removeEventListener('offline', listener)
      }
    },
    () => navigator.onLine,
  )
}

interface InstallPromptEvent extends Event {
  prompt(): Promise<unknown>
}

// The browser fires this once, often before React renders, so it is kept at module level.
let installPrompt: InstallPromptEvent | undefined
const installListeners = new Set<() => void>()
function setInstallPrompt(event: InstallPromptEvent | undefined) {
  installPrompt = event
  installListeners.forEach((listener) => listener())
}
addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault()
  setInstallPrompt(event as InstallPromptEvent)
})
addEventListener('appinstalled', () => setInstallPrompt(undefined))

/** Android and desktop Chrome/Edge only. Undefined when the browser cannot offer it. */
export function useInstall(): (() => void) | undefined {
  const event = useSyncExternalStore(
    (listener) => {
      installListeners.add(listener)
      return () => installListeners.delete(listener)
    },
    () => installPrompt,
  )
  return event && (() => {
    void event.prompt()
    setInstallPrompt(undefined) // each event can only be used once
  })
}

export const isInstalled = () =>
  matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true

/** iPads report themselves as Macs, but Macs have no touch screen. */
export const isApplePhone = () =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.userAgent.includes('Macintosh') && navigator.maxTouchPoints > 1)

/** Asks the browser not to clear the answers when the phone runs low on space. */
export function keepStorage() {
  void navigator.storage?.persist?.().catch(() => {})
}
