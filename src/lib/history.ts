/** Past item names, learned on each device from whatever passes through its lists. */
import { store } from './store'
import { learn, type History } from './suggest'

const KEY = 'item_history'

function load(): History {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}')
  } catch {
    return {}
  }
}

let history = load()

const record = () => {
  const next = learn(history, store.getSnapshot().items)
  if (!next) return
  history = next
  localStorage.setItem(KEY, JSON.stringify(next))
}
store.subscribe(record)
record()

export const getHistory = () => history
