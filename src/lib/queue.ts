import type { Item, List, QueueOp, Row, Table } from './types'

export interface NewOp {
  table: Table
  type: QueueOp['type']
  id: string
  payload?: Row
  keepExisting?: boolean
}

/**
 * Adds a mutation to the queue, consolidating it with earlier ops on the same
 * record. Order is preserved, so a list is always sent before its items.
 */
export function enqueue(queue: readonly QueueOp[], op: NewOp): QueueOp[] {
  const same = (q: QueueOp) => q.table === op.table && q.id === op.id
  const fresh: QueueOp = { ...op, opId: crypto.randomUUID(), rev: 0 }

  if (op.type === 'UPDATE') {
    for (let i = queue.length - 1; i >= 0; i--) {
      const prev = queue[i]
      if (!same(prev)) continue
      // A keepExisting insert may be ignored by the server, taking a merged edit with it.
      if (prev.type === 'DELETE' || prev.keepExisting) break
      const next = [...queue]
      next[i] = { ...prev, payload: { ...prev.payload, ...op.payload }, rev: prev.rev + 1 }
      return next
    }
    return [...queue, fresh]
  }

  if (op.type === 'DELETE') {
    const insert = queue.find((q) => same(q) && q.type === 'INSERT')
    // If the insert never left this device, there is nothing to delete remotely.
    const neverSent = !!insert && !insert.attempted && !insert.keepExisting
    const rest = queue.filter((q) => {
      // Everything pending for this record is superseded by the delete.
      if (same(q)) return false
      // The database cascades list deletes, so queued item changes are moot.
      if (op.table === 'lists' && q.table === 'list_items') return q.payload?.list_id !== op.id
      return true
    })
    return neverSent ? rest : [...rest, fresh]
  }

  return [...queue, fresh]
}

export interface Data {
  lists: List[]
  items: Item[]
}

const byCreation = (a: { created_at: string; id: string }, b: { created_at: string; id: string }) =>
  Date.parse(a.created_at) - Date.parse(b.created_at) || a.id.localeCompare(b.id)

/** Replays pending local mutations on top of a server snapshot. */
export function applyQueue(server: Data, queue: readonly QueueOp[]): Data {
  const lists = new Map(server.lists.map((l) => [l.id, l]))
  const items = new Map(server.items.map((i) => [i.id, i]))

  for (const op of queue) {
    const map = (op.table === 'lists' ? lists : items) as Map<string, Row>
    if (op.type === 'DELETE') map.delete(op.id)
    else if (op.type === 'INSERT') {
      if (!(op.keepExisting && map.has(op.id))) map.set(op.id, { ...op.payload })
    } else if (map.has(op.id)) map.set(op.id, { ...map.get(op.id), ...op.payload })
  }

  return {
    lists: [...lists.values()].sort(byCreation),
    items: [...items.values()].filter((i) => lists.has(i.list_id)).sort(byCreation),
  }
}
