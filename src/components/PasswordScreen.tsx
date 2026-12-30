import { useState, type FormEvent } from 'react'
import { authStore } from '../lib/auth'
import { useLang } from '../lib/lang'
import { LanguageButton } from './LanguageButton'

export function PasswordScreen() {
  const { t } = useLang()
  const [password, setPassword] = useState('')
  const [error, setError] = useState<Awaited<ReturnType<typeof authStore.signIn>>>(null)
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError(null)
    setError(await authStore.signIn(password))
    setBusy(false)
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center px-4">
      <form onSubmit={submit} className="card space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h1 className="font-serif text-2xl font-bold">{t.appName}</h1>
          <LanguageButton />
        </div>
        <p className="text-sm text-muted">{t.passwordIntro}</p>
        <label className="block text-sm font-medium">
          {t.password}
          <input
            className="field mt-1 w-full"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoFocus
            required
          />
        </label>
        {error && (
          <p role="alert" className="text-sm font-medium text-accent-dark">
            {t[error]}
          </p>
        )}
        <button className="btn-primary w-full" disabled={busy}>
          {busy ? t.checking : t.openLists}
        </button>
      </form>
    </main>
  )
}
