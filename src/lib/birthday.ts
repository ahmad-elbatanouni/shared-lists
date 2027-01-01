const MONTH = 0 // January
const DAY = 3
/** The card stays hidden until this close to the day, so it isn't there all year. */
const SHOW_DAYS_BEFORE = 30

export type Birthday = { today: true } | { today: false; days: number; hours: number; minutes: number; seconds: number }

/** By the device's own clock. Null when there is nothing to show. */
export function birthday(now: Date): Birthday | null {
  if (now.getMonth() === MONTH && now.getDate() === DAY) return { today: true }
  let next = new Date(now.getFullYear(), MONTH, DAY)
  if (next < now) next = new Date(now.getFullYear() + 1, MONTH, DAY)
  const total = Math.ceil((next.getTime() - now.getTime()) / 1000)
  if (total > SHOW_DAYS_BEFORE * 86400) return null
  return {
    today: false,
    days: Math.floor(total / 86400),
    hours: Math.floor(total / 3600) % 24,
    minutes: Math.floor(total / 60) % 60,
    seconds: total % 60,
  }
}
