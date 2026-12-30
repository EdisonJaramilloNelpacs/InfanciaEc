import { isApplePhone, isInstalled, useInstall, useOfflineStatus, useOnline } from '../lib/device.ts'
import { useJustUpdated } from '../lib/update.ts'

export function OfflineNotice() {
  return useOnline() ? null : (
    <p className="notice" role="status">Sin conexión. Puede seguir: la encuesta se guarda en este teléfono.</p>
  )
}

export function UpdateNotice() {
  return useJustUpdated() ? <p className="sync-ok" role="status">La aplicación se actualizó. Sus encuestas guardadas siguen aquí.</p> : null
}

export function OfflineReady() {
  const status = useOfflineStatus()
  if (status === 'unavailable') return null
  return (
    <p className={status === 'ready' ? 'ready is-ready' : 'ready'} role="status">
      {status === 'ready' ? 'Lista para usar sin internet' : 'Preparando el uso sin internet. No cierre esta página.'}
    </p>
  )
}

/** One-tap install where the browser allows it, written steps on iPhone, nothing otherwise. */
export function InstallHelp() {
  const install = useInstall()
  if (isInstalled()) return null
  if (install) return <button className="btn btn-quiet" onClick={install}>Instalar en este equipo</button>
  if (!isApplePhone()) return null
  return (
    <details className="help">
      <summary>Instalar en iPhone o iPad</summary>
      <ol>
        <li>Abra esta página en Safari.</li>
        <li>Toque el botón Compartir.</li>
        <li>Elija «Agregar a inicio» y luego «Agregar».</li>
        <li>Abra la aplicación desde el ícono nuevo.</li>
      </ol>
      <p>Instálela antes de hacer encuestas. Lo guardado en Safari no pasa a la aplicación instalada.</p>
    </details>
  )
}
