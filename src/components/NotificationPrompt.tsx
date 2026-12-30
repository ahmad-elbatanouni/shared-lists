import { useState, useSyncExternalStore } from 'react'
import { pushStore, showPushButton, togglePush } from '../lib/push'
import { Bell } from './icons'

/** Asks again on each launch until notifications are on. */
export function NotificationPrompt() {
  const { ready, enabled, busy, blocked, needsInstall, message } = useSyncExternalStore(
    pushStore.subscribe,
    pushStore.getSnapshot,
  )
  const [dismissed, setDismissed] = useState(false)
  if (!showPushButton || !ready || enabled || dismissed) return null

  return (
    <aside className="card space-y-2 border-accent/40" aria-label="Turn on notifications">
      <p className="flex items-start gap-2 font-medium">
        <Bell className="mt-0.5 size-5 shrink-0 text-accent" />
        Get notified when someone changes a list, and keep it up to date for when you're offline.
      </p>
      {needsInstall && (
        <p className="text-sm text-muted">Tap Share → Add to Home Screen first to enable notifications on iPhone.</p>
      )}
      {blocked && (
        <p className="text-sm text-muted">
          Notifications are blocked. Allow them for this app in your browser or phone settings, then reopen it.
        </p>
      )}
      {message && !needsInstall && !blocked && <p className="text-sm text-accent-dark">{message}</p>}
      <div className="flex justify-end gap-2">
        <button className="btn-ghost" onClick={() => setDismissed(true)}>
          Not now
        </button>
        {!needsInstall && !blocked && (
          <button className="btn-primary" onClick={() => void togglePush()} disabled={busy}>
            {busy ? 'Turning on…' : 'Turn on notifications'}
          </button>
        )}
      </div>
    </aside>
  )
}
