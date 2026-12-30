import { authStore } from './auth'
import { encodeName, getName } from './name'
import { store } from './store'
import { supabase } from './supabase'
import type { Item, List, QueueOp, Row, Table } from './types'

export const SYNC_INTERVAL = 30 * 60 * 1000
const PAGE = 1000

export interface SyncState {
  syncing: boolean
  online: boolean
  /** True once fresh data has arrived since the app was opened. */
  synced: boolean
  /** The last sync failed, e.g. the server is unreachable. */
  error: string | null
  /** The last sync worked, but something needs telling. */
  notice: boolean
}

let state: SyncState = { syncing: false, online: navigator.onLine, synced: false, error: null, notice: false }
const listeners = new Set<() => void>()

function setState(patch: Partial<SyncState>) {
  state = { ...state, ...patch }
  listeners.forEach((fn) => fn())
}

export const syncStore = {
  subscribe(fn: () => void) {
    listeners.add(fn)
    return () => void listeners.delete(fn)
  },
  getSnapshot: () => state,
}

async function send(op: QueueOp) {
  const table = supabase!.from(op.table)
  const { placeholder: _, ...row } = op.payload ?? {}
  const request =
    op.type === 'DELETE'
      ? table.delete().eq('id', op.id)
      : op.type === 'UPDATE'
        ? table.update(row).eq('id', op.id)
        : // Upsert makes a retry after a lost response harmless.
          table.upsert(row, { onConflict: 'id', ignoreDuplicates: !!op.keepExisting })
  // Tells the database which device made the change, so it is not notified.
  const { pushEndpoint } = await store.read()
  if (pushEndpoint) request.setHeader('x-push-endpoint', pushEndpoint)
  const name = getName()
  if (name) request.setHeader('x-actor', encodeName(name))
  return (await request).error
}

async function flush() {
  let rejected = false
  for (let op = (await store.read()).queue[0]; op; op = (await store.read()).queue[0]) {
    await store.markAttempted(op.opId)
    const error = await send(op)
    if (error) {
      // Data and constraint errors (e.g. the parent list was deleted elsewhere)
      // will never succeed, so drop the op rather than block everything behind it.
      if (!/^(22|23)/.test(error.code ?? '')) throw error
      console.warn('Dropping a change the server rejected', op, error)
      rejected = true
    }
    await store.settle(op)
  }
  return rejected
}

async function fetchAll<T>(table: Table): Promise<T[]> {
  const rows: T[] = []
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase!
      .from(table)
      .select('*')
      .order('created_at')
      .order('id')
      .range(from, from + PAGE - 1)
    if (error) throw error
    rows.push(...(data as T[]))
    if (data.length < PAGE) return rows
  }
}

async function syncOnce() {
  await authStore.requireSession()
  const rejected = await flush()
  const lists = await fetchAll<List>('lists')
  const items = await fetchAll<Item>('list_items')
  await store.replaceFromServer({ lists, items })
  return rejected
}

let running: Promise<void> | null = null
let again = false
let retryTimer: number | undefined
let retryDelay = 5000

async function run() {
  clearTimeout(retryTimer)
  setState({ syncing: true })
  try {
    do {
      again = false
      // The lock stops two open tabs from flushing the same queue at once.
      const notice = navigator.locks
        ? await navigator.locks.request('lists-sync', syncOnce)
        : await syncOnce()
      setState({ synced: true, error: null, notice })
    } while (again)
    retryDelay = 5000
  } catch (error) {
    console.warn('Sync failed', error)
    await store.ensureDefaultList()
    setState({ error: (error as { message?: string }).message ?? 'Sync failed' })
    retryTimer = window.setTimeout(sync, retryDelay)
    retryDelay = Math.min(retryDelay * 2, 5 * 60 * 1000)
  } finally {
    setState({ syncing: false })
  }
}

/** Flushes the queue, then pulls fresh data. Safe to call at any time. */
export function sync(): Promise<void> {
  if (!supabase || !navigator.onLine) {
    return store.ensureDefaultList().then(() => {})
  }
  if (running) {
    again = true
    return running
  }
  running = run().finally(() => (running = null))
  return running
}

function subscribeRealtime() {
  const channel = supabase!.channel('lists-changes')
  for (const table of ['lists', 'list_items'] as const) {
    channel.on('postgres_changes', { event: '*', schema: 'public', table }, (change) => {
      const deleted = change.eventType === 'DELETE'
      const row = (deleted ? change.old : change.new) as Row
      if (!row.id) return
      // An in-progress pull may be older than this event, so pull once more.
      if (running) again = true
      // INSERT also covers UPDATE: it replaces the cached row.
      void store.applyRemote({ table, type: deleted ? 'DELETE' : 'INSERT', id: row.id, payload: row })
    })
  }
  // Database changes only start flowing at this message, which arrives after the
  // channel reports SUBSCRIBED (and again on reconnect). Catch up on the gap.
  channel.on('system', {}, (message) => message.status === 'ok' && void sync())
  let stopped = false
  // Join with the signed-in token, or the database sends no changes.
  void supabase!.realtime.setAuth().then(() => stopped || channel.subscribe())
  return () => {
    stopped = true
    void supabase!.removeChannel(channel)
  }
}

/** Wires up every sync trigger. Returns a cleanup function. */
export function startSync() {
  const onOnline = () => {
    setState({ online: true })
    void sync()
  }
  const onOffline = () => setState({ online: false })
  const onVisible = () => document.visibilityState === 'visible' && void sync()
  const onWorkerMessage = (event: MessageEvent) => event.data?.type === 'lists-sync' && void sync()

  window.addEventListener('online', onOnline)
  window.addEventListener('offline', onOffline)
  document.addEventListener('visibilitychange', onVisible)
  navigator.serviceWorker?.addEventListener('message', onWorkerMessage)
  const interval = window.setInterval(sync, SYNC_INTERVAL)

  let debounce: number | undefined
  const offMutation = store.onMutation(() => {
    clearTimeout(debounce)
    debounce = window.setTimeout(sync, 300)
  })
  const offRealtime = supabase ? subscribeRealtime() : undefined
  void sync()

  return () => {
    window.removeEventListener('online', onOnline)
    window.removeEventListener('offline', onOffline)
    document.removeEventListener('visibilitychange', onVisible)
    navigator.serviceWorker?.removeEventListener('message', onWorkerMessage)
    clearInterval(interval)
    clearTimeout(debounce)
    clearTimeout(retryTimer)
    offMutation()
    offRealtime?.()
  }
}
