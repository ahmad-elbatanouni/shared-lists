/// <reference lib="webworker" />
import { cleanupOutdatedCaches, createHandlerBoundToURL, precacheAndRoute } from 'workbox-precaching'
import { NavigationRoute, registerRoute } from 'workbox-routing'
import { announceChange, transact } from './lib/db'
import { DEFAULT_LANG, listTitle, strings } from './lib/i18n'
import { describe, mergePush, type PushPayload } from './lib/push-merge'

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
  const lang = await transact().then(
    (state) => state.lang,
    () => DEFAULT_LANG,
  )
  const t = strings[lang]
  const dir: NotificationDirection = lang === 'ar' ? 'rtl' : 'ltr'
  if (!payload?.list) {
    await self.registration.showNotification(t.appName, { body: t.pushGeneric, lang, dir })
    return
  }

  // A message rather than a change (supabase/birthday-countdown.sql): shown as it
  // is and not saved. Older versions of the app show it as an added item.
  if ((payload.list as { announcement?: boolean }).announcement && payload.item) {
    await self.registration.showNotification(payload.list.name, {
      body: payload.item.name,
      icon: 'icon-192.png',
      tag: payload.listId,
      lang: 'ar',
      dir: 'rtl',
      renotify: true,
    } as NotificationOptions)
    return
  }

  try {
    // Saved first, so the change is there even if the phone goes offline again.
    await transact((state) => mergePush(state, payload) ?? undefined)
    announceChange()
  } catch (error) {
    console.error('Could not cache the pushed change', error)
  }

  // Browsers require a notification for every push, so keep one per list and add to it.
  const tag = `list-${payload.listId}`
  const [previous] = await self.registration.getNotifications({ tag })
  const lines = [describe(payload, t), ...(previous?.data?.lines ?? [])].slice(0, 5)
  const options = {
    body: lines.join('\n'),
    icon: 'icon-192.png',
    tag,
    lang,
    dir,
    // Buzz again for new items and deleted lists; update quietly otherwise.
    renotify: ['added', 'unchecked', 'list_deleted'].includes(payload.action ?? 'added'),
    data: { listId: payload.listId, lines },
  }
  await self.registration.showNotification(listTitle(payload.list, t), options)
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
