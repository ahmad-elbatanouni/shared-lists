import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_ANON_KEY

/** A request that hangs would otherwise block the queue indefinitely. */
const fetchWithTimeout: typeof fetch = (input, init) =>
  fetch(input, { ...init, signal: init?.signal ?? AbortSignal.timeout(15_000) })

/** Null when the app was built without credentials; it then works on this device only. */
export const supabase =
  url && key
    ? createClient(url, key, {
        // The session is kept on the device and renewed, so the password is asked only once.
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
        global: { fetch: fetchWithTimeout },
      })
    : null
