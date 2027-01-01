/**
 * An installed app is usually resumed, not reopened, so the browser rarely looks
 * for a new version by itself. Look whenever it comes back, and now and then.
 */
export function watchForUpdates(registration: ServiceWorkerRegistration) {
  const check = () => {
    if (document.visibilityState === 'visible' && navigator.onLine) registration.update().catch(() => {})
  }
  document.addEventListener('visibilitychange', check)
  window.addEventListener('online', check)
  setInterval(check, 15 * 60 * 1000)
}

/** Reloads into the new version, but not while something is half typed. */
export function applyUpdate() {
  const field = document.activeElement
  if (!(field instanceof HTMLInputElement) || !field.value) return window.location.reload()
  document.addEventListener('visibilitychange', () => window.location.reload(), { once: true })
}
