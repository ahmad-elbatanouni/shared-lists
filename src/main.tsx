import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import App from './App'
import './lib/install' // listen before the browser fires beforeinstallprompt
import './lib/lang' // sets the page direction before the first paint
import { applyUpdate, watchForUpdates } from './lib/update'
import '@fontsource/tajawal/arabic-400.css'
import '@fontsource/tajawal/latin-400.css'
import '@fontsource/tajawal/arabic-500.css'
import '@fontsource/tajawal/latin-500.css'
import '@fontsource/tajawal/arabic-700.css'
import '@fontsource/tajawal/latin-700.css'
import '@fontsource-variable/cairo'
import './index.css'

registerSW({
  immediate: true,
  onNeedReload: applyUpdate,
  async onRegisteredSW(_url, registration) {
    if (registration) watchForUpdates(registration)
    // Progressive enhancement: Chromium only, and only once the app is installed.
    const periodic = (registration as any)?.periodicSync
    if (!periodic) return
    try {
      await navigator.serviceWorker.ready
      await periodic.register('lists-sync', { minInterval: 30 * 60 * 1000 })
    } catch {
      // Permission not granted; the in-page interval still runs.
    }
  },
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
