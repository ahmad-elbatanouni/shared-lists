import { describe, expect, it } from 'vitest'
import { findDuplicate, learn, normalise, suggest } from './suggest'
import type { Item } from './types'

const item = (name: string, over: Partial<Item> = {}): Item => ({
  id: name,
  list_id: 'l',
  name,
  quantity: 2,
  is_checked: false,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
  ...over,
})

describe('suggestions', () => {
  const history = learn({}, [item('لبن'), item('جبنة رومي'), item('Lemons')])!

  it('matches Arabic spelling variants', () => {
    expect(normalise('أرز  مصري')).toBe(normalise('ارز مصري'))
    expect(normalise('جبنة')).toBe(normalise('جِبنه'))
  })

  it('suggests past items with their last quantity', () => {
    expect(suggest(history, 'لب', [])).toMatchObject([{ name: 'لبن', quantity: 2 }])
    expect(suggest(history, 'lem', [])[0].name).toBe('Lemons')
    expect(suggest(history, '', [])).toEqual([])
  })

  it('skips what is still on the list, but not what was bought', () => {
    expect(suggest(history, 'لب', [item('لبن')])).toEqual([])
    expect(suggest(history, 'لب', [item('لبن', { is_checked: true })])).toHaveLength(1)
  })

  it('keeps the newest version and reports no change otherwise', () => {
    expect(learn(history, [item('لبن')])).toBeNull()
    const later = item('لبن', { quantity: 5, updated_at: '2026-02-01T00:00:00Z' })
    expect(learn(history, [later])![normalise('لبن')].quantity).toBe(5)
  })

  it('finds duplicates, preferring one still to buy', () => {
    const items = [item('Milk', { id: 'a', is_checked: true }), item('milk ', { id: 'b' })]
    expect(findDuplicate(items, 'MILK')?.id).toBe('b')
    expect(findDuplicate(items, 'bread')).toBeUndefined()
  })
})
