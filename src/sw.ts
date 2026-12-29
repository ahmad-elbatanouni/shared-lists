/// <reference lib="webworker" />
import { cleanupOutdatedCaches, createHandlerBoundToURL, precacheAndRoute } from 'workbox-precaching'
import { NavigationRoute, registerRoute } from 'workbox-routing'

declare const self: ServiceWorkerGlobalScope

self.skipWaiting()
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()))

cleanupOutdatedCaches()
precacheAndRoute(self.__WB_MANIFEST)
// Any navigation, including ?list=..., gets the cached app shell.
registerRoute(new NavigationRoute(createHandlerBoundToURL('index.html')))

// The queue lives in localStorage, which workers cannot read, so ask open pages to sync.
self.addEventListener('periodicsync', (event) => {
  const sync = event as ExtendableEvent & { tag: string }
  if (sync.tag !== 'lists-sync') return
  sync.waitUntil(
    self.clients
      .matchAll({ type: 'window' })
      .then((pages) => pages.forEach((page) => page.postMessage({ type: 'lists-sync' }))),
  )
})
