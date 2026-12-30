import { applyQueue, type Data } from './queue'
import type { Item, List, QueueOp } from './types'

export interface PushPayload {
  listId: string
  listName: string
  list: List
  item: Item
}

/**
 * Adds a pushed item to the cache. Pushes can arrive late, so anything already
 * cached, or with a local change pending, is at least as new and is left alone.
 */
export function mergePush(data: Data & { queue: QueueOp[] }, { list, item }: PushPayload): Data | null {
  const pending = data.queue.some(
    (op) => op.id === item.id || (op.table === 'lists' && op.type === 'DELETE' && op.id === item.list_id),
  )
  if (pending || data.items.some((i) => i.id === item.id)) return null

  const lists = data.lists.some((l) => l.id === list.id)
    ? data.lists.map((l) => (l.id === list.id && l.placeholder ? list : l))
    : [...data.lists, list]
  return applyQueue({ lists, items: [...data.items, item] }, [])
}
