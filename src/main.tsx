import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import App from './App'
import './lib/install' // listen before the browser fires beforeinstallprompt
import './lib/lang' // sets the page direction before the first paint
import './index.css'

registerSW({
  immediate: true,
  async onRegisteredSW(_url, registration) {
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
