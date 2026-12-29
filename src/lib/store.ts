import { applyQueue, enqueue, type Data, type NewOp } from './queue'
import { DEFAULT_LIST_ID, DEFAULT_LIST_NAME, type Item, type List, type QueueOp } from './types'

const KEYS = {
  lists: 'lists_cache',
  items: 'list_items_cache',
  queue: 'offline_sync_queue',
  lastSynced: 'last_synced_at',
} as const

export interface Snapshot extends Data {
  queue: QueueOp[]
  lastSyncedAt: string | null
  /** False until there is something cached to show. */
  hasCache: boolean
}

function parse<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}

function read(): Snapshot {
  return {
    lists: parse<List[]>(KEYS.lists, []),
    items: parse<Item[]>(KEYS.items, []),
    queue: parse<QueueOp[]>(KEYS.queue, []),
    lastSyncedAt: localStorage.getItem(KEYS.lastSynced),
    hasCache: localStorage.getItem(KEYS.lists) !== null,
  }
}

let snapshot = read()
const listeners = new Set<() => void>()
const mutationListeners = new Set<() => void>()

const emit = () => listeners.forEach((fn) => fn())

function write(next: Partial<Snapshot>) {
  snapshot = { ...snapshot, ...next }
  if (next.lists) snapshot.hasCache = true
  try {
    // The queue goes first: it is the part that must not be lost.
    if (next.queue) localStorage.setItem(KEYS.queue, JSON.stringify(next.queue))
    if (next.lists) localStorage.setItem(KEYS.lists, JSON.stringify(next.lists))
    if (next.items) localStorage.setItem(KEYS.items, JSON.stringify(next.items))
    if (next.lastSyncedAt) localStorage.setItem(KEYS.lastSynced, next.lastSyncedAt)
  } catch (error) {
    console.error('Could not save to localStorage', error)
  }
  emit()
}

// Another tab changed the data.
window.addEventListener('storage', () => {
  snapshot = read()
  emit()
})

/** Applies ops to the cache and the queue in one step (optimistic update). */
function commit(ops: NewOp[]) {
  if (!ops.length) return
  const current = read()
  let { queue } = current
  let data: Data = current
  for (const op of ops) {
    queue = enqueue(queue, op)
    data = applyQueue(data, [{ ...op, keepExisting: false, opId: '', rev: 0 }])
  }
  write({ ...data, queue })
  mutationListeners.forEach((fn) => fn())
}

/** A placeholder list has to reach the server before anything that depends on it. */
function realise(listId: string): NewOp[] {
  const list = read().lists.find((l) => l.id === listId)
  if (!list?.placeholder) return []
  const { placeholder: _, ...row } = list
  return [{ table: 'lists', type: 'INSERT', id: row.id, payload: row, keepExisting: true }]
}

const now = () => new Date().toISOString()

const defaultList = (): List => ({ id: DEFAULT_LIST_ID, name: DEFAULT_LIST_NAME, created_at: now() })

export const store = {
  subscribe(fn: () => void) {
    listeners.add(fn)
    return () => void listeners.delete(fn)
  },
  getSnapshot: () => snapshot,
  read,
  onMutation(fn: () => void) {
    mutationListeners.add(fn)
    return () => void mutationListeners.delete(fn)
  },

  /** Shows the default list when there is nothing cached and no server to ask. */
  ensureDefaultList() {
    if (!read().lists.length) write({ lists: [{ ...defaultList(), placeholder: true }] })
  },

  createList(name: string): string {
    const list: List = { id: crypto.randomUUID(), name: name.trim(), created_at: now() }
    commit([{ table: 'lists', type: 'INSERT', id: list.id, payload: list }])
    return list.id
  },
  renameList(id: string, name: string) {
    commit([...realise(id), { table: 'lists', type: 'UPDATE', id, payload: { name: name.trim() } }])
  },
  deleteList(id: string) {
    if (id !== DEFAULT_LIST_ID) commit([{ table: 'lists', type: 'DELETE', id }])
  },

  addItem(listId: string, name: string, quantity: number) {
    const stamp = now()
    const item: Item = {
      id: crypto.randomUUID(),
      list_id: listId,
      name: name.trim(),
      quantity,
      is_checked: false,
      created_at: stamp,
      updated_at: stamp,
    }
    commit([...realise(listId), { table: 'list_items', type: 'INSERT', id: item.id, payload: item }])
  },
  updateItem(id: string, patch: Partial<Pick<Item, 'name' | 'quantity' | 'is_checked'>>) {
    commit([{ table: 'list_items', type: 'UPDATE', id, payload: { ...patch, updated_at: now() } }])
  },
  deleteItem(id: string) {
    commit([{ table: 'list_items', type: 'DELETE', id }])
  },
  clearChecked(listId: string) {
    commit(
      read()
        .items.filter((i) => i.list_id === listId && i.is_checked)
        .map((i) => ({ table: 'list_items', type: 'DELETE', id: i.id })),
    )
  },

  // ---- used by the sync engine ----

  markAttempted(opId: string) {
    write({ queue: read().queue.map((o) => (o.opId === opId ? { ...o, attempted: true } : o)) })
  },
  /** Removes a sent op, unless more changes were merged into it while it was in flight. */
  settle(sent: QueueOp) {
    write({ queue: read().queue.filter((o) => !(o.opId === sent.opId && o.rev === sent.rev)) })
  },
  /** Takes a fresh server snapshot; pending local changes stay on top. */
  replaceFromServer(server: Data) {
    const { queue } = read()
    const data = applyQueue(server, queue)
    write({ ...data, lastSyncedAt: now() })
    if (!data.lists.length) {
      const list = defaultList()
      commit([{ table: 'lists', type: 'INSERT', id: list.id, payload: list, keepExisting: true }])
    }
  },
  /** Applies a realtime change, unless a local change to that record is pending. */
  applyRemote(op: NewOp) {
    const current = read()
    const listId = op.payload?.list_id
    const pending = current.queue.some(
      (q) => q.id === op.id || (q.table === 'lists' && q.type === 'DELETE' && q.id === listId),
    )
    if (!pending) write(applyQueue(current, [{ ...op, opId: '', rev: 0 }]))
  },
}
