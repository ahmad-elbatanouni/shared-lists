interface InstallPromptEvent extends Event {
  prompt(): Promise<void>
}

let prompt: InstallPromptEvent | null = null
const listeners = new Set<() => void>()
const set = (next: InstallPromptEvent | null) => {
  prompt = next
  listeners.forEach((fn) => fn())
}

window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault()
  set(event as InstallPromptEvent)
})
window.addEventListener('appinstalled', () => set(null))

export const installStore = {
  subscribe(fn: () => void) {
    listeners.add(fn)
    return () => void listeners.delete(fn)
  },
  canInstall: () => prompt !== null,
  /** A prompt event can only be used once. */
  async install() {
    const event = prompt
    set(null)
    await event?.prompt()
  },
}
