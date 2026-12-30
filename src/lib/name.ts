import { useSyncExternalStore } from 'react'

/** What this device's owner is called in other people's notifications. */
const KEY = 'household_name'
const listeners = new Set<() => void>()

/** null until asked; empty if they chose not to say. */
export const getName = () => localStorage.getItem(KEY)

export function setName(name: string) {
  localStorage.setItem(KEY, name.trim().slice(0, 30))
  listeners.forEach((fn) => fn())
}

/** Header values must be ASCII, so Arabic names travel as base64. */
export const encodeName = (name: string) => btoa(String.fromCharCode(...new TextEncoder().encode(name)))

export const useName = () =>
  useSyncExternalStore((fn) => {
    listeners.add(fn)
    return () => void listeners.delete(fn)
  }, getName)
