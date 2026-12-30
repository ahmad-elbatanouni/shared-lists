import { useState, useSyncExternalStore } from 'react'
import { pushStore, showPushButton, togglePush } from '../lib/push'
import { Bell } from './icons'
import { useLang } from '../lib/lang'

/** Asks again on each launch until notifications are on. */
export function NotificationPrompt() {
  const { t } = useLang()
  const { ready, enabled, busy, blocked, needsInstall, message } = useSyncExternalStore(
    pushStore.subscribe,
    pushStore.getSnapshot,
  )
  const [dismissed, setDismissed] = useState(false)
  if (!showPushButton || !ready || enabled || dismissed) return null

  return (
    <aside className="card space-y-2 border-accent/40" aria-label={t.turnOn}>
      <p className="flex items-start gap-2 font-medium">
        <Bell className="mt-0.5 size-5 shrink-0 text-accent" />
        {t.promptText}
      </p>
      {needsInstall && (
        <p className="text-sm text-muted">{t.iosHint}</p>
      )}
      {blocked && (
        <p className="text-sm text-muted">{t.blocked}</p>
      )}
      {message && !needsInstall && !blocked && <p className="text-sm text-accent-dark">{t[message]}</p>}
      <div className="flex justify-end gap-2">
        <button className="btn-ghost" onClick={() => setDismissed(true)}>
          {t.notNow}
        </button>
        {!needsInstall && !blocked && (
          <button className="btn-primary" onClick={() => void togglePush()} disabled={busy}>
            {busy ? t.turningOn : t.turnOn}
          </button>
        )}
      </div>
    </aside>
  )
}
