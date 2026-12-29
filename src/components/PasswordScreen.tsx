import { useState, type FormEvent } from 'react'
import { authStore } from '../lib/auth'

export function PasswordScreen() {
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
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
        <h1 className="font-serif text-2xl font-bold">Shared Lists</h1>
        <p className="text-sm text-muted">Enter the household password. You only need to do this once on this device.</p>
        <label className="block text-sm font-medium">
          Password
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
            {error}
          </p>
        )}
        <button className="btn-primary w-full" disabled={busy}>
          {busy ? 'Checking…' : 'Open lists'}
        </button>
      </form>
    </main>
  )
}
