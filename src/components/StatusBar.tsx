import { useSyncExternalStore } from 'react'
import { installStore } from '../lib/install'
import { pushStore, showPushButton, togglePush } from '../lib/push'
import { supabase } from '../lib/supabase'
import { sync, type SyncState } from '../lib/sync'
import { Bell, Refresh } from './icons'

interface Props {
  state: SyncState
  pending: number
  lastSyncedAt: string | null
}

function formatTime(iso: string) {
  const date = new Date(iso)
  const time = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  return date.toDateString() === new Date().toDateString()
    ? time
    : `${date.toLocaleDateString([], { day: 'numeric', month: 'short' })}, ${time}`
}

export function StatusBar({ state, pending, lastSyncedAt }: Props) {
  const canInstall = useSyncExternalStore(installStore.subscribe, installStore.canInstall)
  const push = useSyncExternalStore(pushStore.subscribe, pushStore.getSnapshot)
  const offline = !supabase || !state.online || !!state.error || pending > 0
  const [label, dot] = state.syncing
    ? ['Syncing…', 'bg-accent animate-pulse']
    : offline
      ? ['Offline · Changes saved locally', 'bg-amber-500']
      : ['Synced', 'bg-emerald-600']
  const message = !supabase
    ? 'Sharing is not set up, so lists stay on this device.'
    : state.error
      ? state.online && `Couldn't reach the server: ${state.error}`
      : state.notice

  return (
    <div className="space-y-1">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm">
        <span role="status" className="flex items-center gap-2 rounded-full border border-line bg-card px-3 py-1.5">
          <span className={`size-2 rounded-full ${dot}`} />
          {label}
        </span>
        <span className="text-muted">Last synced: {lastSyncedAt ? formatTime(lastSyncedAt) : 'never'}</span>
        <button
          className="btn-icon"
          onClick={() => void sync()}
          disabled={state.syncing || !supabase || !state.online}
          aria-label="Sync now"
          title="Sync now"
        >
          <Refresh className={`size-4 ${state.syncing ? 'animate-spin' : ''}`} />
        </button>
        <div className="ml-auto flex flex-wrap gap-2 empty:hidden">
          {showPushButton && (
            <button
              className="btn-ghost border border-line py-1.5 aria-pressed:bg-accent-soft"
              onClick={() => void togglePush()}
              disabled={push.busy}
              aria-pressed={push.enabled}
            >
              <Bell className="size-4" />
              {push.enabled ? 'Notifications on' : 'Enable Notifications'}
            </button>
          )}
          {canInstall && (
            <button className="btn-primary py-1.5" onClick={() => void installStore.install()}>
              Install App
            </button>
          )}
        </div>
      </div>
      {push.message && (
        <p role="alert" className="rounded-xl bg-accent-soft px-3 py-2 text-sm text-accent-dark">
          {push.message}
        </p>
      )}
      {message && <p className="text-xs text-muted">{message}</p>}
    </div>
  )
}
