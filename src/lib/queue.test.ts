import { describe, expect, it } from 'vitest'
import { applyQueue, enqueue, type NewOp } from './queue'
import type { Item, List, QueueOp } from './types'

const list: List = { id: 'l1', name: 'Hardware', created_at: '2026-01-01T00:00:00Z' }
const item: Item = {
  id: 'i1',
  list_id: 'l1',
  name: 'Nails',
  quantity: 1,
  is_checked: false,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
}
const addList: NewOp = { table: 'lists', type: 'INSERT', id: 'l1', payload: list }
const addItem: NewOp = { table: 'list_items', type: 'INSERT', id: 'i1', payload: item }
const edit: NewOp = { table: 'list_items', type: 'UPDATE', id: 'i1', payload: { quantity: 3 } }
const removeItem: NewOp = { table: 'list_items', type: 'DELETE', id: 'i1' }
const removeList: NewOp = { table: 'lists', type: 'DELETE', id: 'l1' }
const build = (...ops: NewOp[]) => ops.reduce<QueueOp[]>(enqueue, [])
const shape = (q: QueueOp[]) => q.map((o) => `${o.type} ${o.id}`)

describe('enqueue', () => {
  it('merges updates into a pending insert and keeps list-before-item order', () => {
    const q = build(addList, addItem, edit)
    expect(shape(q)).toEqual(['INSERT l1', 'INSERT i1'])
    expect(q[1].payload?.quantity).toBe(3)
    expect(q[1].rev).toBe(1)
  })

  it('merges consecutive updates', () => {
    const q = build(edit, { ...edit, payload: { name: 'Screws' } })
    expect(q).toHaveLength(1)
    expect(q[0].payload).toEqual({ quantity: 3, name: 'Screws' })
  })

  it('drops an insert and delete that never reached the server', () => {
    expect(build(addItem, edit, removeItem)).toEqual([])
    expect(build(addList, addItem, removeList)).toEqual([])
  })

  it('still deletes when the insert may have reached the server', () => {
    const q = build(addItem).map((o) => ({ ...o, attempted: true }))
    expect(shape(enqueue(q, removeItem))).toEqual(['DELETE i1'])
  })

  it('replaces pending updates with the delete', () => {
    expect(shape(build(edit, removeItem))).toEqual(['DELETE i1'])
  })

  it('does not merge an edit into an insert the server may ignore', () => {
    const q = build(
      { ...addList, keepExisting: true },
      { table: 'lists', type: 'UPDATE', id: 'l1', payload: { name: 'Tools' } },
    )
    expect(shape(q)).toEqual(['INSERT l1', 'UPDATE l1'])
  })
})

describe('applyQueue', () => {
  it('keeps pending local changes on top of server data', () => {
    const server = { lists: [list], items: [item] }
    expect(applyQueue(server, build(edit)).items[0].quantity).toBe(3)
    expect(applyQueue(server, build(removeList))).toEqual({ lists: [], items: [] })
  })
})
