/**
 * Deletions wait a few seconds before they are saved, so undoing one leaves no
 * trace: nothing is sent and nobody is notified.
 */
import { store } from './store'

export const UNDO_MS = 6000

let pending: string[] = []
let timer: number | undefined
const listeners = new Set<() => void>()

function set(next: string[]) {
  clearTimeout(timer)
  pending = next
  if (next.length) timer = window.setTimeout(commitDeletions, UNDO_MS)
  listeners.forEach((fn) => fn())
}

export const undoStore = {
  subscribe(fn: () => void) {
    listeners.add(fn)
    return () => void listeners.delete(fn)
  },
  /** Ids hidden from the screen but not yet deleted. */
  getSnapshot: () => pending,
}

export const deleteWithUndo = (ids: string[]) => set([...new Set([...pending, ...ids])])
export const undoDeletions = () => set([])

export function commitDeletions() {
  if (!pending.length) return
  store.deleteItems(pending)
  set([])
}

// Leaving the app ends the chance to undo.
document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && commitDeletions())
