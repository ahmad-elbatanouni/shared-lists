import { useRef, useState, type FormEvent } from 'react'
import { toQuantity } from '../lib/quantity'
import { store } from '../lib/store'
import { useLang } from '../lib/lang'

export function AddItemCard({ listId }: { listId: string }) {
  const { t } = useLang()
  const [name, setName] = useState('')
  const [quantity, setQuantity] = useState('1')
  const nameInput = useRef<HTMLInputElement>(null)

  function add(event: FormEvent) {
    event.preventDefault()
    if (!name.trim()) return
    store.addItem(listId, name, toQuantity(quantity))
    setName('')
    setQuantity('1')
    nameInput.current?.focus()
  }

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
            onChange={(e) => setName(e.target.value)}
            placeholder={t.itemPlaceholder}
            maxLength={200}
            dir="auto"
            required
          />
        </label>
        <label className="w-24 text-sm font-medium">
          {t.quantity}
          <input
            className="field mt-1 w-full"
            type="number"
            inputMode="numeric"
            min={1}
            max={9999}
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
          />
        </label>
        <button className="btn-primary w-full sm:w-auto">{t.addItem}</button>
      </form>
    </section>
  )
}
