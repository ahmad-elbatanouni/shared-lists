import { useState, type FormEvent } from 'react'
import { store } from '../lib/store'
import type { List } from '../lib/types'
import { Basket, Pencil } from './icons'
import { useLang } from '../lib/lang'
import { listTitle } from '../lib/i18n'
import { LanguageButton } from './LanguageButton'

export function Header({ list }: { list?: List }) {
  const { t } = useLang()
  const title = list ? listTitle(list, t) : t.defaultList
  const [draft, setDraft] = useState<string | null>(null)

  function save(event: FormEvent) {
    event.preventDefault()
    const name = draft?.trim()
    if (list && name && name !== title) store.renameList(list.id, name)
    setDraft(null)
  }

  return (
    <header className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <p className="rounded-full bg-accent-soft px-3 py-1 text-xs font-semibold text-accent-dark">{t.badge}</p>
        <LanguageButton />
      </div>
      {draft === null ? (
        <div className="flex items-start gap-2">
          <h1 className="min-w-0 font-serif text-3xl font-bold wrap-anywhere sm:text-4xl" dir="auto">
            {title}
          </h1>
          {list && (
            <button className="btn-icon mt-0.5" onClick={() => setDraft(title)} aria-label={t.renameList} title={t.renameList}>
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
            aria-label={t.listName}
            dir="auto"
            autoFocus
            required
          />
          <button className="btn-primary">{t.save}</button>
          <button type="button" className="btn-ghost" onClick={() => setDraft(null)}>
            {t.cancel}
          </button>
        </form>
      )}
      <p className="flex items-start gap-2 text-muted">
        <Basket className="mt-0.5 size-5 shrink-0 text-accent" />
        {t.intro}
      </p>
    </header>
  )
}
