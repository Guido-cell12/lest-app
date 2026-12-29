import { createClient } from 'npm:@supabase/supabase-js@2'
import webpush from 'npm:web-push@3.6.7'

// Chiamata dal database per ogni riga nuova in "notifications". Riceve solo l'id:
// testo e destinatario si leggono dal database, e ogni avviso parte una volta sola.
// Per questo può restare senza token: chi la chiama da fuori non può inventare nulla.

function urlFor(tag: string | null) {
  const m = /^(lavoro|chat|richiesta)-([0-9a-f-]{36})$/.exec(tag ?? '')
  if (m) return m[1] === 'richiesta' ? '/#/' : `/#/${m[1]}/${m[2]}`
  return tag === 'controllo' ? '/#/controllo' : '/#/'
}

Deno.serve(async (req: Request) => {
  try {
    const { id } = await req.json().catch(() => ({}))
    if (!/^[0-9a-f-]{36}$/i.test(id ?? '')) return new Response('{"ok":false}', { status: 400 })
    const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)

    const { data: n } = await db.from('notifications').update({ sent_at: new Date().toISOString() })
      .eq('id', id).is('sent_at', null).select('user_id, title, body, tag').maybeSingle()
    if (!n) return new Response('{"ok":true,"skipped":true}')

    const { data: cfg } = await db.from('push_config').select('*').eq('id', 1).single()
    webpush.setVapidDetails(cfg.subject, cfg.public_key, cfg.private_key)
    const { data: subs } = await db.from('push_subscriptions').select('id, endpoint, p256dh, auth').eq('user_id', n.user_id)

    const payload = JSON.stringify({ title: n.title, body: n.body, tag: n.tag, url: urlFor(n.tag) })
    let sent = 0
    await Promise.all((subs ?? []).map(async (s) => {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload,
          { TTL: 1800, urgency: 'high' })
        sent++
      } catch (err) {
        const code = (err as { statusCode?: number }).statusCode
        if (code === 404 || code === 410) await db.from('push_subscriptions').delete().eq('id', s.id)
        else console.error('Avviso non inviato', code)
      }
    }))
    return new Response(JSON.stringify({ ok: true, sent }))
  } catch (err) {
    console.error('Errore send-notification', (err as Error).message)
    return new Response('{"ok":false}', { status: 500 })
  }
})
