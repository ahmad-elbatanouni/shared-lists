import { BirthdayCard } from './components/BirthdayCard'
import { useEffect, useState, useSyncExternalStore } from 'react'
import { AddItemCard } from './components/AddItemCard'
import { Header } from './components/Header'
import { ItemList } from './components/ItemList'
import { ListBar } from './components/ListBar'
import { NameCard } from './components/NameCard'
import { NotificationPrompt } from './components/NotificationPrompt'
import { PasswordScreen } from './components/PasswordScreen'
import { StatusBar } from './components/StatusBar'
import { UndoBar } from './components/UndoBar'
import { authStore } from './lib/auth'
import { refreshPush } from './lib/push'
import { useLang } from './lib/lang'
import { useName } from './lib/name'
import { findList } from './lib/slug'
import { store } from './lib/store'
import { startSync, syncStore } from './lib/sync'
import { DEFAULT_LIST_ID } from './lib/types'
import { undoStore } from './lib/undo'

const ACTIVE_KEY = 'active_list_id'
const urlParam = () => new URLSearchParams(location.search).get('list')

export default function App() {
  const signedIn = useSyncExternalStore(authStore.subscribe, authStore.isSignedIn)
  return signedIn ? <Lists /> : <PasswordScreen />
}

function Lists() {
  const { t } = useLang()
  const { lists, items, ready, hasCache, queue, lastSyncedAt } = useSyncExternalStore(
    store.subscribe,
    store.getSnapshot,
  )
  const syncState = useSyncExternalStore(syncStore.subscribe, syncStore.getSnapshot)
  // What the user asked for: a list id, or a slug from a shared link.
  const [wanted, setWanted] = useState(() => urlParam() ?? localStorage.getItem(ACTIVE_KEY))

  useEffect(() => startSync(), [])
  useEffect(() => void refreshPush(), [])
  // A notification was tapped while the app was already open.
  useEffect(() => {
    const onMessage = (event: MessageEvent) =>
      event.data?.type === 'open-list' && event.data.listId && setWanted(event.data.listId)
    navigator.serviceWorker?.addEventListener('message', onMessage)
    return () => navigator.serviceWorker?.removeEventListener('message', onMessage)
  }, [])
  useEffect(() => {
    const onPop = () => setWanted(urlParam())
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  const found = findList(lists, wanted)
  const active = found ?? lists.find((l) => l.id === DEFAULT_LIST_ID) ?? lists[0]
  // A linked list may not be on this device yet; don't overwrite the URL while waiting for it.
  const waiting = !ready || (!!wanted && !found && !syncState.synced)

  useEffect(() => {
    if (!active || waiting) return
    localStorage.setItem(ACTIVE_KEY, active.id)
    if (wanted !== active.id) setWanted(active.id)
    const url = new URL(location.href)
    if (url.searchParams.get('list') !== active.id) {
      url.searchParams.set('list', active.id)
      history.replaceState(null, '', url)
    }
  }, [active?.id, waiting, wanted])

  const deleting = useSyncExternalStore(undoStore.subscribe, undoStore.getSnapshot)
  const listItems = items.filter((i) => i.list_id === active?.id && !deleting.includes(i.id))
  const name = useName()
  const [editingName, setEditingName] = useState(false)

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-xl flex-col gap-4 px-4 pt-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:pt-10">
      <BirthdayCard />
      <Header key={`header-${active?.id}`} list={active} />
      <ListBar lists={lists} activeId={active?.id} onSelect={setWanted} />
      <StatusBar state={syncState} pending={queue.length} lastSyncedAt={lastSyncedAt} />
      {/* One question at a time. */}
      {name === null || editingName ? (
        <NameCard current={name ?? ''} onClose={editingName ? () => setEditingName(false) : undefined} />
      ) : (
        <NotificationPrompt />
      )}
      {active && <AddItemCard key={`add-${active.id}`} listId={active.id} items={listItems} />}
      <ItemList key={`items-${active?.id}`} listId={active?.id} items={listItems} loading={!ready || !hasCache} />
      <footer className="mt-auto space-y-1 pt-4 pb-12 text-center text-sm text-muted">
        <button className="btn-ghost" onClick={() => setEditingName(true)}>
          {t.yourName}
          {name && <bdi>: {name}</bdi>}
        </button>
      </footer>
      <UndoBar />
    </main>
  )
}
