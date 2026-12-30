import type { Lang } from './i18n'

/** The time, with the date too if it was not today. */
export function formatTime(iso: string, lang: Lang) {
  const date = new Date(iso)
  // Western digits, to match what the number fields show.
  const locale = lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en'
  const time = date.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })
  return date.toDateString() === new Date().toDateString()
    ? time
    : `${date.toLocaleDateString(locale, { day: 'numeric', month: 'short' })}, ${time}`
}
