import { applyQueue, type Data } from './queue'
import type { Item, List, QueueOp } from './types'

export type Action = 'added' | 'updated' | 'checked' | 'unchecked' | 'deleted' | 'list_renamed' | 'list_deleted'

export interface PushPayload {
  /** Missing from the first version of the Edge Function, which only reported additions. */
  action?: Action
  listId: string
  list: List
  /** Missing for changes to the list itself. */
  item?: Item
  previousName?: string
}

/**
 * Applies a pushed change to the cache; null means leave it alone. Pushes can
 * arrive late, so newer cached data and pending local changes win.
 */
export function mergePush(data: Data & { queue: QueueOp[] }, payload: PushPayload): Data | null {
  const { action = 'added', list, item } = payload
  const pending = data.queue.some(
    (op) => op.id === (item?.id ?? list.id) || (op.table === 'lists' && op.type === 'DELETE' && op.id === list.id),
  )
  if (pending) return null

  const cachedList = data.lists.find((l) => l.id === list.id)
  if (action === 'list_deleted') {
    return cachedList ? applyQueue({ lists: data.lists.filter((l) => l.id !== list.id), items: data.items }, []) : null
  }

  // Only a rename may replace a list already here (or a local placeholder).
  const lists = !cachedList
    ? [...data.lists, list]
    : data.lists.map((l) => (l.id === list.id && (l.placeholder || action === 'list_renamed') ? list : l))
  if (!item) return applyQueue({ lists, items: data.items }, [])

  const cached = data.items.find((i) => i.id === item.id)
  const others = data.items.filter((i) => i.id !== item.id)
  if (action === 'deleted') return cached ? applyQueue({ lists, items: others }, []) : null
  if (cached && Date.parse(cached.updated_at) >= Date.parse(item.updated_at)) return null
  return applyQueue({ lists, items: [...others, item] }, [])
}

/** One line of a notification. */
export function describe({ action = 'added', list, item, previousName }: PushPayload): string {
  if (action === 'list_deleted') return 'List deleted'
  if (action === 'list_renamed') return `Renamed from ${previousName}`
  const { name, quantity } = item!
  switch (action) {
    case 'added':
      return `Added: ${name} (x${quantity})`
    case 'updated':
      return previousName && previousName !== name
        ? `Changed: ${previousName} → ${name} (x${quantity})`
        : `Changed: ${name} (x${quantity})`
    case 'checked':
      return `Checked off: ${name}`
    case 'unchecked':
      return `Unchecked: ${name}`
    default:
      return `Removed: ${name}`
  }
}
