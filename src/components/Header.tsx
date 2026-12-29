import { useState, type FormEvent } from 'react'
import { store } from '../lib/store'
import type { List } from '../lib/types'
import { Basket, Pencil } from './icons'

export function Header({ list, fallbackTitle }: { list?: List; fallbackTitle: string }) {
  const [draft, setDraft] = useState<string | null>(null)

  function save(event: FormEvent) {
    event.preventDefault()
    const name = draft?.trim()
    if (list && name && name !== list.name) store.renameList(list.id, name)
    setDraft(null)
  }

  return (
    <header className="space-y-3">
      <p className="inline-block rounded-full bg-accent-soft px-3 py-1 text-xs font-semibold tracking-wide text-accent-dark">
        Lists &amp; errands, made simple
      </p>
      {draft === null ? (
        <div className="flex items-start gap-2">
          <h1 className="min-w-0 font-serif text-3xl font-bold wrap-anywhere sm:text-4xl" dir="auto">
            {list?.name ?? fallbackTitle}
          </h1>
          {list && (
            <button className="btn-icon mt-0.5" onClick={() => setDraft(list.name)} aria-label="Rename list" title="Rename list">
              <Pencil />
            </button>
          )}
        </div>
      ) : (
        <form onSubmit={save} className="flex flex-wrap gap-2">
          <input
            className="field min-w-0 flex-1 font-serif text-2xl font-bold"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => e.key === 'Escape' && setDraft(null)}
            maxLength={80}
            aria-label="List name"
            dir="auto"
            autoFocus
            required
          />
          <button className="btn-primary">Save</button>
          <button type="button" className="btn-ghost" onClick={() => setDraft(null)}>
            Cancel
          </button>
        </form>
      )}
      <p className="flex items-start gap-2 text-muted">
        <Basket className="mt-0.5 size-5 shrink-0 text-accent" />
        Shared lists for everyone at home. Create a list, add what you need, and check it off anywhere.
      </p>
    </header>
  )
}
