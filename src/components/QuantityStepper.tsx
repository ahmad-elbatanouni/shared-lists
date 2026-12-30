import { useLang } from '../lib/lang'
import { toQuantity } from '../lib/quantity'

interface Props {
  id?: string
  value: string
  onChange: (value: string) => void
}

/** A number field with − and + buttons; typing still works. */
export function QuantityStepper({ id, value, onChange }: Props) {
  const { t } = useLang()
  const quantity = toQuantity(value)
  const step = (by: number) => onChange(String(toQuantity(String(quantity + by))))
  const button = 'size-11 shrink-0 text-xl font-semibold text-accent-dark hover:bg-accent-soft'

  return (
    // Minus on the left and plus on the right in both languages.
    <div dir="ltr" className="flex w-36 items-center overflow-hidden rounded-xl border border-line bg-white focus-within:border-accent">
      <button type="button" className={button} onClick={() => step(-1)} disabled={quantity <= 1} aria-label={t.less}>
        −
      </button>
      <input
        id={id}
        className="quantity-input w-full min-w-0 py-2 text-center text-base outline-none"
        type="number"
        inputMode="numeric"
        min={1}
        max={9999}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label={t.quantity}
      />
      <button type="button" className={button} onClick={() => step(1)} disabled={quantity >= 9999} aria-label={t.more}>
        +
      </button>
    </div>
  )
}
