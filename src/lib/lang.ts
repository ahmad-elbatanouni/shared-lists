import { useSyncExternalStore } from 'react'
import { DEFAULT_LANG, strings, type Lang } from './i18n'
import { store } from './store'

const KEY = 'lang'
let lang: Lang = localStorage.getItem(KEY) === 'en' ? 'en' : DEFAULT_LANG
const listeners = new Set<() => void>()

function apply() {
  document.documentElement.lang = lang
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'
  document.title = strings[lang].appName
  // The service worker writes notifications and cannot read localStorage.
  void store.setLang(lang)
}
apply()

const subscribe = (fn: () => void) => {
  listeners.add(fn)
  return () => void listeners.delete(fn)
}

export function toggleLang() {
  lang = lang === 'ar' ? 'en' : 'ar'
  localStorage.setItem(KEY, lang)
  apply()
  listeners.forEach((fn) => fn())
}

export function useLang() {
  const current = useSyncExternalStore(subscribe, () => lang)
  return { lang: current, t: strings[current] }
}
