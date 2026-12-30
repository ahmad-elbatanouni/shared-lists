import { useRef, useState, type FormEvent } from 'react'
import { getHistory } from '../lib/history'
import { useLang } from '../lib/lang'
import { toQuantity } from '../lib/quantity'
import { store } from '../lib/store'
import { findDuplicate, suggest } from '../lib/suggest'
import type { Item } from '../lib/types'
import { QuantityStepper } from './QuantityStepper'

export function AddItemCard({ listId, items }: { listId: string; items: Item[] }) {
  const { t } = useLang()
  const [name, setName] = useState('')
  const [quantity, setQuantity] = useState('1')
  const [duplicate, setDuplicate] = useState<Item | null>(null)
  const nameInput = useRef<HTMLInputElement>(null)
  const suggestions = suggest(getHistory(), name, items)

  function reset() {
    setName('')
    setQuantity('1')
    setDuplicate(null)
    nameInput.current?.focus()
  }

  function addNew() {
    store.addItem(listId, name, toQuantity(quantity))
    reset()
  }

  function add(event: FormEvent) {
    event.preventDefault()
    if (!name.trim()) return
    const same = findDuplicate(items, name)
    if (!same) return addNew()
    if (!same.is_checked) return setDuplicate(same)
    // Already bought: it is needed again, so put it back.
    store.updateItem(same.id, { is_checked: false, quantity: toQuantity(quantity) })
    reset()
  }

  const total = duplicate ? toQuantity(String(duplicate.quantity + toQuantity(quantity))) : 0

  return (
    <section className="card">
      <h2 className="mb-3 font-serif text-xl font-bold">{t.addAnItem}</h2>
      <form onSubmit={add} className="flex flex-wrap items-end gap-3">
        <label className="min-w-40 flex-1 text-sm font-medium">
          {t.itemName}
          <input
            ref={nameInput}
            className="field mt-1 w-full"
            value={name}
            onChange={(e) => {
              setName(e.target.value)
              setDuplicate(null)
            }}
            placeholder={t.itemPlaceholder}
            maxLength={200}
            autoComplete="off"
            dir="auto"
            required
          />
        </label>
        <div className="text-sm font-medium">
          <label htmlFor="new-quantity">{t.quantity}</label>
          <div className="mt-1 font-normal">
            <QuantityStepper id="new-quantity" value={quantity} onChange={setQuantity} />
          </div>
        </div>
        <button className="btn-primary w-full sm:w-auto">{t.addItem}</button>
      </form>

      {suggestions.length > 0 && !duplicate && (
        <ul className="mt-3 flex flex-wrap gap-2" aria-label={t.suggestions}>
          {suggestions.map((past) => (
            <li key={past.name}>
              <button
                type="button"
                className="rounded-full border border-line bg-white px-3 py-1.5 text-sm"
                onClick={() => {
                  setName(past.name)
                  setQuantity(String(past.quantity))
                }}
              >
                <bdi>{past.name}</bdi> <span dir="ltr" className="text-muted">x{past.quantity}</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {duplicate && (
        <div role="alert" className="mt-3 space-y-2 rounded-xl bg-accent-soft p-3 text-sm">
          <p>{t.alreadyThere(duplicate.name, duplicate.quantity)}</p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="btn-primary"
              onClick={() => {
                store.updateItem(duplicate.id, { quantity: total })
                reset()
              }}
            >
              {t.makeIt(total)}
            </button>
            <button type="button" className="btn-ghost" onClick={addNew}>
              {t.addSeparately}
            </button>
            <button type="button" className="btn-ghost" onClick={() => setDuplicate(null)}>
              {t.cancel}
            </button>
          </div>
        </div>
      )}
    </section>
  )
}
