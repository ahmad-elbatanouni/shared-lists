// Sends a Web Push notification to the household's devices when a list changes.
// Called by a Database Webhook on INSERT into `changes`. (The name is from when it
// only reported new items; it is kept so the function URL stays the same.)
import { createClient } from 'npm:@supabase/supabase-js@2'
import webpush from 'npm:web-push@3'

const env = (name: string) => {
  const value = Deno.env.get(name)
  if (!value) throw new Error(`Missing secret ${name}`)
  return value
}

// New projects provide a dictionary of secret keys; older ones only the service_role key.
const secretKey = () =>
  JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}').default ?? env('SUPABASE_SERVICE_ROLE_KEY')

/** How long a push service keeps the message for a phone that is offline. */
const FOUR_WEEKS = 28 * 24 * 60 * 60

Deno.serve(async (request) => {
  const body = await request.json().catch(() => null)
  const id = body?.record?.id
  if (typeof id !== 'string') return Response.json({ error: 'No change id' }, { status: 400 })

  const db = createClient(env('SUPABASE_URL'), secretKey(), { auth: { persistSession: false } })

  // This URL is public, so nothing in the request is trusted except the id: the
  // notification is built from a record that only the database can write.
  const { data: change, error } = await db.from('changes').select('*').eq('id', id).maybeSingle()
  if (error) {
    console.error(error)
    return Response.json({ error: 'Lookup failed' }, { status: 500 })
  }
  if (!change || Date.now() - Date.parse(change.created_at) > FOUR_WEEKS * 1000) {
    return Response.json({ sent: 0, skipped: true })
  }

  const { data: subscriptions, error: subscriptionsError } = await db.from('push_subscriptions').select('*')
  if (subscriptionsError) {
    console.error(subscriptionsError)
    return Response.json({ error: 'Lookup failed' }, { status: 500 })
  }

  webpush.setVapidDetails(env('VAPID_SUBJECT'), env('VAPID_PUBLIC_KEY'), env('VAPID_PRIVATE_KEY'))
  const payload = JSON.stringify({
    action: change.action,
    listId: change.list_id,
    list: change.list,
    item: change.item ?? undefined,
    previousName: change.previous_name ?? undefined,
    actor: change.actor_name ?? undefined,
  })

  let sent = 0
  await Promise.all(
    subscriptions
      .filter((s) => s.endpoint !== change.sender_endpoint)
      .map(async (s) => {
        try {
          await webpush.sendNotification(
            { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
            payload,
            { TTL: FOUR_WEEKS, urgency: 'high', timeout: 10_000 },
          )
          sent++
        } catch (failure) {
          const status = (failure as { statusCode?: number }).statusCode
          if (status === 404 || status === 410) await db.from('push_subscriptions').delete().eq('id', s.id)
          else console.error('Push failed', status, (failure as Error).message)
        }
      }),
  )
  return Response.json({ sent })
})
