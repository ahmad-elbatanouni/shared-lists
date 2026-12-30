/**
 * The local database, shared by the page and the service worker (IndexedDB).
 * Every change is one transaction, so the two can never overwrite each other.
 */
import { createStore, promisifyRequest } from 'idb-keyval'
import { DEFAULT_LANG, type Lang } from './i18n'
import type { Item, List, QueueOp } from './types'

export interface State {
  lists: List[]
  items: Item[]
  queue: QueueOp[]
  lastSyncedAt: string | null
  /** This device's push subscription, if notifications are on. */
  pushEndpoint: string | null
  /** The device's chosen language, for notifications. */
  lang: Lang
  /** False until there is something cached to show. */
  hasCache: boolean
}

export const emptyState: State = {
  lists: [],
  items: [],
  queue: [],
  lastSyncedAt: null,
  pushEndpoint: null,
  lang: DEFAULT_LANG,
  hasCache: false,
}

const KEYS = {
  lists: 'lists_cache',
  items: 'list_items_cache',
  queue: 'offline_sync_queue',
  lastSyncedAt: 'last_synced_at',
  pushEndpoint: 'push_endpoint',
  lang: 'lang',
} as const
type Field = keyof typeof KEYS
const FIELDS = Object.keys(KEYS) as Field[]

export const CHANNEL = 'lists-db'
const kv = createStore('shared-lists', 'kv')

/**
 * Reads the state and writes back whatever `change` returns, atomically.
 * `change` must be synchronous, or the transaction closes underneath it.
 */
export function transact(change?: (state: State) => Partial<State> | void): Promise<State> {
  return kv(change ? 'readwrite' : 'readonly', async (store) => {
    const values = await Promise.all(FIELDS.map((f) => promisifyRequest(store.get(KEYS[f]))))
    const state = { ...emptyState }
    FIELDS.forEach((field, i) => {
      if (values[i] !== undefined) Object.assign(state, { [field]: values[i] })
    })
    state.hasCache = values[0] !== undefined

    const patch = change?.(state)
    if (!patch) return state
    for (const field of FIELDS) {
      if (field in patch) store.put(patch[field], KEYS[field])
    }
    await promisifyRequest(store.transaction)
    return { ...state, ...patch, hasCache: state.hasCache || 'lists' in patch }
  })
}

/** Tells other tabs (or, from the worker, open pages) to re-read. */
export function announceChange() {
  const channel = new BroadcastChannel(CHANNEL)
  channel.postMessage('changed')
  channel.close()
}

/** Moves data saved by earlier versions, including unsent changes, out of localStorage. */
export async function migrateFromLocalStorage() {
  const old = (['lists', 'items', 'queue', 'lastSyncedAt'] as const).flatMap((field) => {
    const raw = localStorage.getItem(KEYS[field])
    if (raw === null) return []
    try {
      return [[field, field === 'lastSyncedAt' ? raw : JSON.parse(raw)] as const]
    } catch {
      return []
    }
  })
  if (!old.length) return
  await transact((state) => (state.hasCache || state.queue.length ? undefined : Object.fromEntries(old)))
  // Only now that the copy is committed.
  for (const [field] of old) localStorage.removeItem(KEYS[field])
}
