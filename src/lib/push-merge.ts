import type { Strings } from './i18n'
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
  /** Who made the change, if they gave a name. */
  actor?: string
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

/** One line of a notification. The name follows it, which avoids gendered verbs in Arabic. */
export function describe(payload: PushPayload, t: Strings): string {
  const line = what(payload, t)
  return payload.actor ? `${line} · \u2068${payload.actor}\u2069` : line
}

function what({ action = 'added', item, previousName }: PushPayload, t: Strings): string {
  if (action === 'list_deleted') return t.pushListDeleted
  if (action === 'list_renamed') return t.pushRenamed(previousName ?? '')
  const { name, quantity } = item!
  switch (action) {
    case 'added':
      return t.pushAdded(name, quantity)
    case 'updated':
      return previousName && previousName !== name
        ? t.pushReplaced(previousName, name, quantity)
        : t.pushChanged(name, quantity)
    case 'checked':
      return t.pushChecked(name)
    case 'unchecked':
      return t.pushBack(name, quantity)
    default:
      return t.pushRemoved(name)
  }
}
