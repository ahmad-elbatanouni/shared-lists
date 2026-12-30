import { describe as suite, expect, it } from 'vitest'
import { describe, mergePush, type PushPayload } from './push-merge'
import { strings } from './i18n'
import { enqueue } from './queue'

const at = '2026-01-01T00:00:00Z'
const later = '2026-01-02T00:00:00Z'
const list = { id: 'l1', name: 'Hardware', created_at: at }
const item = { id: 'i1', list_id: 'l1', name: 'Nails', quantity: 2, is_checked: false, created_at: at, updated_at: at }
const added: PushPayload = { action: 'added', listId: 'l1', list, item }
const have = { lists: [list], items: [item], queue: [] }

suite('mergePush', () => {
  it('adds the item, and its list if this device has not seen it', () => {
    expect(mergePush({ lists: [], items: [], queue: [] }, added)).toEqual({ lists: [list], items: [item] })
  })

  it('applies a newer edit but not an older one', () => {
    const edit: PushPayload = { ...added, action: 'updated', item: { ...item, quantity: 7, updated_at: later } }
    expect(mergePush(have, edit)?.items[0].quantity).toBe(7)
    expect(mergePush({ ...have, items: [edit.item!] }, added)).toBeNull()
  })

  it('removes deleted items and lists', () => {
    expect(mergePush(have, { ...added, action: 'deleted' })?.items).toEqual([])
    expect(mergePush(have, { action: 'list_deleted', listId: 'l1', list })).toEqual({ lists: [], items: [] })
  })

  it('renames a list', () => {
    const renamed: PushPayload = { action: 'list_renamed', listId: 'l1', list: { ...list, name: 'Tools' } }
    expect(mergePush(have, renamed)?.lists[0].name).toBe('Tools')
  })

  it('leaves records with pending local changes alone', () => {
    const itemGone = enqueue([], { table: 'list_items', type: 'DELETE', id: 'i1' })
    expect(mergePush({ lists: [list], items: [], queue: itemGone }, added)).toBeNull()
    const listGone = enqueue([], { table: 'lists', type: 'DELETE', id: 'l1' })
    expect(mergePush({ lists: [], items: [], queue: listGone }, added)).toBeNull()
  })

  it('describes each kind of change in both languages', () => {
    const plain = (text: string) => text.replace(/[\u2066-\u2069]/g, '')
    const say = (p: PushPayload, lang: 'ar' | 'en') => plain(describe(p, strings[lang]))
    expect(say(added, 'en')).toBe('Added: Nails (x2)')
    expect(say({ ...added, action: 'updated', previousName: 'Pins' }, 'en')).toBe('Changed: Pins → Nails (x2)')
    expect(say({ ...added, action: 'deleted' }, 'en')).toBe('Removed: Nails')
    expect(say(added, 'ar')).toBe('اتضاف: Nails (x2)')
    expect(say({ ...added, action: 'deleted' }, 'ar')).toBe('اتمسح: Nails')
  })

  it('names who did it', () => {
    expect(describe({ ...added, actor: 'ماما' }, strings.en)).toContain('· \u2068ماما\u2069')
  })

  it('counts in Egyptian Arabic', () => {
    expect([0, 1, 2, 3, 11].map(strings.ar.itemsLeft)).toEqual([
      'مفيش حاجة فاضلة',
      'فاضل حاجة واحدة',
      'فاضل حاجتين',
      'فاضل 3 حاجات',
      'فاضل 11 حاجة',
    ])
  })
})
