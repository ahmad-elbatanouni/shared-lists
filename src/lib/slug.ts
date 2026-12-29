import type { List } from './types'

/** Keeps letters and digits from any alphabet. */
export const slugify = (name: string) =>
  name
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, '-')
    .replace(/^-|-$/g, '')

export const findList = (lists: List[], param: string | null) =>
  param
    ? (lists.find((l) => l.id === param) ?? lists.find((l) => slugify(l.name) === slugify(param)))
    : undefined
