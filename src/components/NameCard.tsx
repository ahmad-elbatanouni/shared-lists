import { useState, type FormEvent } from 'react'
import { useLang } from '../lib/lang'
import { setName } from '../lib/name'

export function NameCard({ current, onClose }: { current: string; onClose?: () => void }) {
  const { t } = useLang()
  const [draft, setDraft] = useState(current)

  function finish(name: string) {
    setName(name)
    onClose?.()
  }

  return (
    <form
      className="card space-y-2"
      onSubmit={(event: FormEvent) => {
        event.preventDefault()
        finish(draft)
      }}
    >
      <label className="block font-medium">
        {t.nameQuestion}
        <input
          className="field mt-2 w-full"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={t.namePlaceholder}
          maxLength={30}
          dir="auto"
          autoComplete="given-name"
        />
      </label>
      <p className="text-sm text-muted">{t.nameHint}</p>
      <div className="flex justify-end gap-2">
        <button type="button" className="btn-ghost" onClick={() => (onClose ? onClose() : finish(''))}>
          {onClose ? t.cancel : t.notNow}
        </button>
        <button className="btn-primary">{t.save}</button>
      </div>
    </form>
  )
}
