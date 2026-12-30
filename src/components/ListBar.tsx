import { useState, type FormEvent } from 'react'
import { store } from '../lib/store'
import { DEFAULT_LIST_ID, type List } from '../lib/types'
import { Plus, Trash } from './icons'
import { useLang } from '../lib/lang'
import { listTitle } from '../lib/i18n'

interface Props {
  lists: List[]
  activeId?: string
  onSelect: (id: string) => void
}

export function ListBar({ lists, activeId, onSelect }: Props) {
  const { t } = useLang()
  const [draft, setDraft] = useState<string | null>(null)
  const active = lists.find((l) => l.id === activeId)

  function create(event: FormEvent) {
    event.preventDefault()
    if (!draft?.trim()) return
    onSelect(store.createList(draft))
    setDraft(null)
  }

  function remove(list: List) {
    if (window.confirm(t.confirmDelete(listTitle(list, t)))) {
      store.deleteList(list.id)
      onSelect(DEFAULT_LIST_ID)
    }
  }

  return (
    <nav className="space-y-2" aria-label={t.lists}>
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 py-1">
        {lists.map((list) => (
          <button
            key={list.id}
            onClick={() => onSelect(list.id)}
            aria-current={list.id === activeId ? 'page' : undefined}
            className="max-w-60 shrink-0 truncate rounded-full border border-line bg-card px-4 py-2 text-sm font-medium aria-[current=page]:border-accent aria-[current=page]:bg-accent aria-[current=page]:text-white"
            dir="auto"
          >
            {listTitle(list, t)}
          </button>
        ))}
      </div>
      {draft === null ? (
        <div className="flex items-center justify-between gap-2">
          <button className="btn-ghost" onClick={() => setDraft('')}>
            <Plus className="size-4" /> {t.newList}
          </button>
          {active && active.id !== DEFAULT_LIST_ID && (
            <button className="btn-ghost text-muted" onClick={() => remove(active)}>
              <Trash className="size-4" /> {t.deleteList}
            </button>
          )}
        </div>
      ) : (
        <form onSubmit={create} className="flex flex-wrap gap-2">
          <input
            className="field min-w-0 flex-1"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => e.key === 'Escape' && setDraft(null)}
            placeholder={t.newListPlaceholder}
            aria-label={t.newListName}
            maxLength={80}
            dir="auto"
            autoFocus
            required
          />
          <button className="btn-primary">{t.create}</button>
          <button type="button" className="btn-ghost" onClick={() => setDraft(null)}>
            {t.cancel}
          </button>
        </form>
      )}
    </nav>
  )
}
