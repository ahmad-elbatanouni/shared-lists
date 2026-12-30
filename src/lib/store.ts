import { announceChange, CHANNEL, emptyState, migrateFromLocalStorage, transact, type State } from './db'
import { applyQueue, enqueue, type Data, type NewOp } from './queue'
import { DEFAULT_LIST_ID, DEFAULT_LIST_NAME, type Item, type List, type QueueOp } from './types'

export interface Snapshot extends State {
  /** False until the local database has been read. */
  ready: boolean
}

let snapshot: Snapshot = { ...emptyState, ready: false }
const listeners = new Set<() => void>()
const mutationListeners = new Set<() => void>()
/** Optimistic changes not yet written; the screen is ahead of the database. */
let writing = 0

function show(state: State) {
  snapshot = { ...state, ready: true }
  listeners.forEach((fn) => fn())
}

async function reload() {
  const state = await transact()
  if (!writing) show(state)
}

/** Resolves once earlier data is migrated and on screen. */
const ready = migrateFromLocalStorage()
  .catch((error) => console.error('Migration failed', error))
  .then(reload)
  .catch((error) => console.error('Could not open the local database', error))

// Another tab, or the service worker, changed the data.
new BroadcastChannel(CHANNEL).onmessage = () => void reload()
document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && void reload())

async function update(change: (state: State) => Partial<State> | void): Promise<State> {
  await ready
  const state = await transact(change)
  if (!writing) show(state)
  announceChange()
  return state
}

/** Applies ops to the cache and the queue in one step. */
function apply(state: State, ops: NewOp[]): Partial<State> | void {
  if (!ops.length) return
  let { queue } = state
  let data: Data = state
  for (const op of ops) {
    queue = enqueue(queue, op)
    data = applyQueue(data, [{ ...op, keepExisting: false, opId: '', rev: 0 }])
  }
  return { ...data, queue }
}

/** Shows a change at once, then saves it. */
function commit(build: (state: State) => NewOp[]) {
  const change = (state: State) => apply(state, build(state))
  const preview = change(snapshot)
  if (preview) show({ ...snapshot, ...preview })
  writing++
  void ready
    .then(() => transact(change))
    .then(
      (state) => {
        if (!--writing) show(state)
        announceChange()
        mutationListeners.forEach((fn) => fn())
      },
      (error) => {
        writing--
        console.error('Could not save the change', error)
        void reload()
      },
    )
}

/** A placeholder list has to reach the server before anything that depends on it. */
function realise(state: State, listId: string): NewOp[] {
  const list = state.lists.find((l) => l.id === listId)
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
  /** The saved state, which may include changes made by the service worker. */
  read: async () => {
    await ready
    return transact()
  },
  onMutation(fn: () => void) {
    mutationListeners.add(fn)
    return () => void mutationListeners.delete(fn)
  },

  /** Shows the default list when there is nothing cached and no server to ask. */
  ensureDefaultList() {
    return update((s) => (s.lists.length ? undefined : { lists: [{ ...defaultList(), placeholder: true }] }))
  },

  createList(name: string): string {
    const list: List = { id: crypto.randomUUID(), name: name.trim(), created_at: now() }
    commit(() => [{ table: 'lists', type: 'INSERT', id: list.id, payload: list }])
    return list.id
  },
  renameList(id: string, name: string) {
    commit((s) => [...realise(s, id), { table: 'lists', type: 'UPDATE', id, payload: { name: name.trim() } }])
  },
  deleteList(id: string) {
    if (id !== DEFAULT_LIST_ID) commit(() => [{ table: 'lists', type: 'DELETE', id }])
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
      // So this device is not notified about its own item.
      ...(snapshot.pushEndpoint && { sender_endpoint: snapshot.pushEndpoint }),
    }
    commit((s) => [...realise(s, listId), { table: 'list_items', type: 'INSERT', id: item.id, payload: item }])
  },
  updateItem(id: string, patch: Partial<Pick<Item, 'name' | 'quantity' | 'is_checked'>>) {
    const payload = { ...patch, updated_at: now() }
    commit(() => [{ table: 'list_items', type: 'UPDATE', id, payload }])
  },
  deleteItem(id: string) {
    commit(() => [{ table: 'list_items', type: 'DELETE', id }])
  },
  clearChecked(listId: string) {
    commit((s) =>
      s.items
        .filter((i) => i.list_id === listId && i.is_checked)
        .map((i) => ({ table: 'list_items', type: 'DELETE', id: i.id })),
    )
  },

  setPushEndpoint: (pushEndpoint: string | null) => update(() => ({ pushEndpoint })),

  // ---- used by the sync engine ----

  markAttempted(opId: string) {
    return update((s) => ({ queue: s.queue.map((o) => (o.opId === opId ? { ...o, attempted: true } : o)) }))
  },
  /** Removes a sent op, unless more changes were merged into it while it was in flight. */
  settle(sent: QueueOp) {
    return update((s) => ({ queue: s.queue.filter((o) => !(o.opId === sent.opId && o.rev === sent.rev)) }))
  },
  /** Takes a fresh server snapshot; pending local changes stay on top. */
  async replaceFromServer(server: Data) {
    const state = await update((s) => ({ ...applyQueue(server, s.queue), lastSyncedAt: now() }))
    if (!state.lists.length) {
      const list = defaultList()
      commit(() => [{ table: 'lists', type: 'INSERT', id: list.id, payload: list, keepExisting: true }])
    }
  },
  /** Applies a realtime change, unless a local change to that record is pending. */
  applyRemote(op: NewOp) {
    const listId = op.payload?.list_id
    return update((s) => {
      const pending = s.queue.some(
        (q) => q.id === op.id || (q.table === 'lists' && q.type === 'DELETE' && q.id === listId),
      )
      return pending ? undefined : applyQueue(s, [{ ...op, opId: '', rev: 0 }])
    })
  },
}
