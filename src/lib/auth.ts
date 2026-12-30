import { dropPush } from './push'
import { supabase } from './supabase'

/**
 * The household shares one Supabase account, so the password is checked by the
 * server. The address is only a user name; supabase/schema.sql must match it.
 */
export const HOUSEHOLD_EMAIL = 'household@lists.local'

// Our own flag: an installed app must open offline even when its access token has expired.
const FLAG = 'household_signed_in'

let signedIn = !supabase || localStorage.getItem(FLAG) === '1'
const listeners = new Set<() => void>()

function set(value: boolean) {
  if (value) localStorage.setItem(FLAG, '1')
  else {
    localStorage.removeItem(FLAG)
    void dropPush()
  }
  signedIn = value
  listeners.forEach((fn) => fn())
}

// Emitted when the server no longer accepts the saved session.
supabase?.auth.onAuthStateChange((event) => {
  if (event === 'SIGNED_OUT') set(false)
})

export const authStore = {
  subscribe(fn: () => void) {
    listeners.add(fn)
    return () => void listeners.delete(fn)
  },
  isSignedIn: () => signedIn,

  /** Returns which message to show, or null on success. */
  async signIn(password: string): Promise<'wrongPassword' | 'needOnline' | 'signInFailed' | null> {
    const { error } = await supabase!.auth.signInWithPassword({ email: HOUSEHOLD_EMAIL, password })
    if (error) {
      if (error.code === 'invalid_credentials') return 'wrongPassword'
      console.warn('Sign-in failed', error)
      return navigator.onLine ? 'signInFailed' : 'needOnline'
    }
    set(true)
    // Ask the browser not to clear this app's storage when space runs low.
    void navigator.storage?.persist?.()
    return null
  },

  /**
   * Throws unless requests will carry a valid session. Without one the database
   * would be asked as a stranger, so nothing must be sent or downloaded.
   */
  async requireSession() {
    const { data, error } = await supabase!.auth.getSession()
    if (data.session) return
    if (error) throw error // e.g. offline while renewing; try again later
    set(false)
    throw new Error('Signed out')
  },
}
