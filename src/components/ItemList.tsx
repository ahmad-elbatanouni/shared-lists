import { useState, type FormEvent } from 'react'
import { toQuantity } from '../lib/quantity'
import { store } from '../lib/store'
import { formatTime } from '../lib/time'
import { deleteWithUndo } from '../lib/undo'
import type { Item } from '../lib/types'
import { Pencil, Trash } from './icons'
import { QuantityStepper } from './QuantityStepper'
import { useLang } from '../lib/lang'

interface Props {
  listId?: string
  items: Item[]
  loading: boolean
}

export function ItemList({ listId, items, loading }: Props) {
  const { t } = useLang()
  const left = items.filter((i) => !i.is_checked).length

  return (
    <section className="card">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="font-serif text-xl font-bold">{t.yourList}</h2>
        {!loading && (
          <span className="text-sm text-muted">
            {t.itemsLeft(left)}
          </span>
        )}
      </div>

      {loading ? (
        <p className="py-6 text-center text-muted">{t.loading}</p>
      ) : items.length === 0 ? (
        <p className="py-6 text-center text-muted">{t.empty}</p>
      ) : (
        <ul className="mt-2 divide-y divide-line">
          {items.map((item) => (
            <ItemRow key={item.id} item={item} />
          ))}
        </ul>
      )}

      {listId && left < items.length && (
        <button
          className="btn-ghost mt-3"
          onClick={() => deleteWithUndo(items.filter((i) => i.is_checked).map((i) => i.id))}
        >
          {t.clearChecked}
        </button>
      )}
    </section>
  )
}

function ItemRow({ item }: { item: Item }) {
  const { lang, t } = useLang()
  const [draft, setDraft] = useState<{ name: string; quantity: string } | null>(null)

  function save(event: FormEvent) {
    event.preventDefault()
    const name = draft?.name.trim()
    if (!draft || !name) return
    const quantity = toQuantity(draft.quantity)
    // Send only what changed, so edits to other fields on other devices survive.
    const patch = {
      ...(name !== item.name && { name }),
      ...(quantity !== item.quantity && { quantity }),
    }
    if (Object.keys(patch).length) store.updateItem(item.id, patch)
    setDraft(null)
  }

  if (draft) {
    return (
      <li className="py-2">
        <form
          onSubmit={save}
          onKeyDown={(e) => e.key === 'Escape' && setDraft(null)}
          className="flex flex-wrap gap-2"
        >
          <input
            className="field min-w-40 flex-1"
            value={draft.name}
            onChange={(e) => setDraft({ ...draft, name: e.target.value })}
            aria-label={t.itemName}
            maxLength={200}
            dir="auto"
            autoFocus
            required
          />
          <QuantityStepper value={draft.quantity} onChange={(quantity) => setDraft({ ...draft, quantity })} />
          <button className="btn-primary">{t.save}</button>
          <button type="button" className="btn-ghost" onClick={() => setDraft(null)}>
            {t.cancel}
          </button>
        </form>
      </li>
    )
  }

  return (
    <li className="flex items-center gap-3 py-2">
      <label className="flex min-h-10 min-w-0 flex-1 cursor-pointer items-center gap-3">
        <input
          type="checkbox"
          className="size-5 shrink-0 accent-accent"
          checked={item.is_checked}
          onChange={(e) => store.updateItem(item.id, { is_checked: e.target.checked })}
        />
        <span className="min-w-0 wrap-anywhere">
          <bdi className={item.is_checked ? 'text-muted line-through' : ''}>{item.name}</bdi>
          <span className="block text-xs text-muted">
            {item.added_by && (
              <>
                <bdi>{item.added_by}</bdi> ·{' '}
              </>
            )}
            <time dateTime={item.created_at}>{formatTime(item.created_at, lang)}</time>
          </span>
        </span>
        <span
          dir="ltr"
          className={`shrink-0 rounded-full bg-accent-soft px-2 py-0.5 text-xs font-semibold text-accent-dark ${item.is_checked ? 'opacity-50' : ''}`}
        >
          x{item.quantity}
        </span>
      </label>
      <button
        className="btn-icon"
        onClick={() => setDraft({ name: item.name, quantity: String(item.quantity) })}
        aria-label={t.editItem(item.name)}
        title={t.edit}
      >
        <Pencil className="size-4" />
      </button>
      <button className="btn-icon" onClick={() => deleteWithUndo([item.id])} aria-label={t.deleteItem(item.name)} title={t.delete}>
        <Trash className="size-4" />
      </button>
    </li>
  )
}
