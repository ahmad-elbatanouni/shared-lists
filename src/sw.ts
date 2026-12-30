/// <reference lib="webworker" />
import { cleanupOutdatedCaches, createHandlerBoundToURL, precacheAndRoute } from 'workbox-precaching'
import { NavigationRoute, registerRoute } from 'workbox-routing'
import { announceChange, transact } from './lib/db'
import { mergePush, type PushPayload } from './lib/push-merge'

declare const self: ServiceWorkerGlobalScope

self.skipWaiting()
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()))

cleanupOutdatedCaches()
precacheAndRoute(self.__WB_MANIFEST)
// Any navigation, including ?list=..., gets the cached app shell.
registerRoute(new NavigationRoute(createHandlerBoundToURL('index.html')))

async function handlePush(data: PushMessageData | null) {
  let payload: PushPayload | undefined
  try {
    payload = data?.json()
  } catch {
    // Still show something below: browsers revoke pushes that show nothing.
  }
  if (!payload?.item || !payload.list) {
    await self.registration.showNotification('Shared Lists', { body: 'Your lists have changed.' })
    return
  }

  const { listId, listName, item } = payload
  try {
    // Saved first, so the item is there even if the phone goes offline again.
    await transact((state) => mergePush(state, payload) ?? undefined)
    announceChange()
  } catch (error) {
    console.error('Could not cache the pushed item', error)
  }
  await self.registration.showNotification(listName, {
    body: `Added: ${item.name} (x${item.quantity})`,
    icon: 'icon-192.png',
    tag: item.id,
    data: { listId },
  })
}

self.addEventListener('push', (event) => event.waitUntil(handlePush(event.data)))

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const listId: string | undefined = event.notification.data?.listId
  // Relative to the scope, so it works under a GitHub Pages sub-path.
  const url = new URL(listId ? `./?list=${encodeURIComponent(listId)}` : './', self.registration.scope)
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      const existing = windows.find((w) => w.url.startsWith(self.registration.scope))
      if (!existing) return void (await self.clients.openWindow(url.href))
      existing.postMessage({ type: 'open-list', listId })
      await existing.focus()
    })(),
  )
})

// Periodic sync: the server session belongs to the page, so ask open pages to sync.
self.addEventListener('periodicsync', (event) => {
  const sync = event as ExtendableEvent & { tag: string }
  if (sync.tag !== 'lists-sync') return
  sync.waitUntil(
    self.clients
      .matchAll({ type: 'window' })
      .then((pages) => pages.forEach((page) => page.postMessage({ type: 'lists-sync' }))),
  )
})
