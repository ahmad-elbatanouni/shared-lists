import type { Item } from './types'

/** Treats the usual Arabic spelling variants, and letter case, as the same. */
export const normalise = (text: string) =>
  text
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '') // harakat and tatweel
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/\s+/g, ' ')
    .trim()

export interface Past {
  name: string
  quantity: number
  at: string
}
export type History = Record<string, Past>

const LIMIT = 300

/** Remembers each name with the quantity it was last added with; null if nothing is new. */
export function learn(history: History, items: Item[]): History | null {
  let next: History | null = null
  for (const item of items) {
    const key = normalise(item.name)
    const known = (next ?? history)[key]
    if (known && Date.parse(known.at) >= Date.parse(item.updated_at)) continue
    next ??= { ...history }
    next[key] = { name: item.name, quantity: item.quantity, at: item.updated_at }
  }
  if (!next) return null
  const newest = Object.entries(next).sort(([, a], [, b]) => Date.parse(b.at) - Date.parse(a.at))
  return Object.fromEntries(newest.slice(0, LIMIT))
}

/** Past items matching what has been typed, skipping ones still waiting on the list. */
export function suggest(history: History, typed: string, items: Item[], max = 4): Past[] {
  const query = normalise(typed)
  if (!query) return []
  const waiting = new Set(items.filter((i) => !i.is_checked).map((i) => normalise(i.name)))
  return Object.entries(history)
    .filter(([key]) => key.includes(query) && key !== query && !waiting.has(key))
    .sort(([a, x], [b, y]) => Number(b.startsWith(query)) - Number(a.startsWith(query)) || Date.parse(y.at) - Date.parse(x.at))
    .slice(0, max)
    .map(([, past]) => past)
}

/** The same thing already on this list; one still waiting is preferred. */
export function findDuplicate(items: Item[], name: string): Item | undefined {
  const key = normalise(name)
  const same = items.filter((i) => normalise(i.name) === key)
  return same.find((i) => !i.is_checked) ?? same[0]
}
