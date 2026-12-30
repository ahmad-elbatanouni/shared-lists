import { store } from './store'
import { supabase } from './supabase'

const vapidKey = import.meta.env.VITE_VAPID_PUBLIC_KEY

export interface PushState {
  enabled: boolean
  busy: boolean
  message: string | null
  /** False until the current subscription has been looked up. */
  ready: boolean
  blocked: boolean
  needsInstall: boolean
}

let state: PushState
const listeners = new Set<() => void>()
function set(patch: Partial<PushState>) {
  state = { ...state, ...patch }
  listeners.forEach((fn) => fn())
}

export const pushStore = {
  subscribe(fn: () => void) {
    listeners.add(fn)
    return () => void listeners.delete(fn)
  },
  getSnapshot: () => state,
}

const isIOS =
  /iPad|iPhone|iPod/.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
const standalone =
  matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true
const supported = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
/** iOS only offers push to apps added to the Home Screen. */
const needsInstall = isIOS && !standalone

export const showPushButton = !!supabase && !!vapidKey && (supported || needsInstall)

const isBlocked = () => supported && Notification.permission === 'denied'
state = { enabled: false, busy: false, message: null, ready: false, blocked: isBlocked(), needsInstall }

function decodeKey(base64: string) {
  const raw = atob(base64.replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(raw, (c) => c.charCodeAt(0))
}

async function save(subscription: PushSubscription) {
  const { endpoint, keys } = subscription.toJSON()
  const { error } = await supabase!
    .from('push_subscriptions')
    .upsert({ endpoint, p256dh: keys!.p256dh, auth: keys!.auth }, { onConflict: 'endpoint' })
  if (error) throw error
  await store.setPushEndpoint(endpoint!)
}

/** The current subscription, or null if it was made for a different VAPID key. */
async function current(registration: ServiceWorkerRegistration) {
  const subscription = await registration.pushManager.getSubscription()
  if (!subscription) return null
  const used = new Uint8Array(subscription.options.applicationServerKey ?? [])
  if (String(used) === String(decodeKey(vapidKey!))) return subscription
  await subscription.unsubscribe()
  return null
}

/** On launch: browsers may replace a subscription, so save the current one again. */
export async function refreshPush() {
  if (!showPushButton) return
  if (!supported) return set({ ready: true })
  try {
    const subscription = await current(await navigator.serviceWorker.ready)
    const on = !!subscription && Notification.permission === 'granted'
    set({ enabled: on })
    if (on) await save(subscription!)
    else await store.setPushEndpoint(null)
  } catch (error) {
    console.warn('Could not refresh the push subscription', error)
  } finally {
    set({ ready: true, blocked: isBlocked() })
  }
}

export async function togglePush() {
  if (needsInstall) return set({ message: 'Tap Share → Add to Home Screen first to enable notifications on iPhone.' })
  if (!navigator.onLine) return set({ message: 'Connect to the internet to change notifications.' })
  set({ busy: true, message: null })
  try {
    // Asked first: iOS only allows the prompt directly after a tap.
    if (!state.enabled && (await Notification.requestPermission()) !== 'granted') {
      return set({
        blocked: isBlocked(),
        message: 'Notifications are blocked. Allow them in your browser or phone settings.',
      })
    }
    const registration = await navigator.serviceWorker.ready
    let subscription = await current(registration)
    if (state.enabled) {
      if (subscription) {
        const { error } = await supabase!.from('push_subscriptions').delete().eq('endpoint', subscription.endpoint)
        if (error) throw error
        await subscription.unsubscribe()
      }
      await store.setPushEndpoint(null)
      set({ enabled: false })
    } else {
      subscription ??= await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: decodeKey(vapidKey!),
      })
      await save(subscription)
      set({ enabled: true })
    }
  } catch (error) {
    set({ message: `Couldn't change notifications: ${(error as Error).message}` })
  } finally {
    set({ busy: false })
  }
}

/** After being signed out, stop this device receiving item names. */
export async function dropPush() {
  if (!supported) return
  const registration = await navigator.serviceWorker.getRegistration()
  await (await registration?.pushManager.getSubscription())?.unsubscribe()
  await store.setPushEndpoint(null)
  set({ enabled: false, message: null })
}
