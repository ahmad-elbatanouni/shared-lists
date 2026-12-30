import { describe, expect, it } from 'vitest'
import { mergePush, type PushPayload } from './push-merge'
import { enqueue } from './queue'

const at = '2026-01-01T00:00:00Z'
const list = { id: 'l1', name: 'Hardware', created_at: at }
const item = { id: 'i1', list_id: 'l1', name: 'Nails', quantity: 2, is_checked: false, created_at: at, updated_at: at }
const payload: PushPayload = { listId: 'l1', listName: 'Hardware', list, item }

describe('mergePush', () => {
  it('adds the item, and its list if this device has not seen it', () => {
    expect(mergePush({ lists: [], items: [], queue: [] }, payload)).toEqual({ lists: [list], items: [item] })
  })

  it('does not overwrite a cached item with an older push', () => {
    const newer = { ...item, is_checked: true }
    expect(mergePush({ lists: [list], items: [newer], queue: [] }, payload)).toBeNull()
  })

  it('does not bring back something deleted here but not yet synced', () => {
    const itemGone = enqueue([], { table: 'list_items', type: 'DELETE', id: 'i1' })
    expect(mergePush({ lists: [list], items: [], queue: itemGone }, payload)).toBeNull()
    const listGone = enqueue([], { table: 'lists', type: 'DELETE', id: 'l1' })
    expect(mergePush({ lists: [], items: [], queue: listGone }, payload)).toBeNull()
  })
})
