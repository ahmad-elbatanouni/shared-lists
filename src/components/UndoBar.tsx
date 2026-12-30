import { useSyncExternalStore } from 'react'
import { useLang } from '../lib/lang'
import { undoDeletions, undoStore } from '../lib/undo'

export function UndoBar() {
  const { t } = useLang()
  const pending = useSyncExternalStore(undoStore.subscribe, undoStore.getSnapshot)

  return (
    <div role="status" className="pointer-events-none fixed inset-x-0 bottom-4 z-10 flex justify-center px-4 pb-[env(safe-area-inset-bottom)]">
      {pending.length > 0 && (
        <div className="pointer-events-auto flex items-center gap-4 rounded-full bg-ink py-2 ps-5 pe-2 text-sm text-white shadow-lg">
          {t.deleted(pending.length)}
          <button className="rounded-full bg-white px-4 py-1.5 font-semibold text-ink" onClick={undoDeletions}>
            {t.undo}
          </button>
        </div>
      )}
    </div>
  )
}
