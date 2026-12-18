import { supabase } from './supabaseClient.js'

// Chiave pubblica di LEST per le notifiche (è pubblica per natura; quella privata sta solo sul server).
const VAPID_PUBLIC_KEY = 'BM2MxmAdlFfsoLuM1ho-mA2j54Lt0vj18WkJhRekcvOXocovl2CKJ9CHLkXaHllbPXyAp_kf5VSh-kXzYg8AK8Q'

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/')
  const raw = atob(base64)
  const out = new Uint8Array(raw.length)
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i)
  return out
}

export function pushSupported() {
  return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
}

// Su iPhone le notifiche funzionano solo se LEST è stata aggiunta alla schermata Home.
export function needsInstallOnIos() {
  const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent)
  const standalone = window.navigator.standalone === true || window.matchMedia('(display-mode: standalone)').matches
  return isIos && !standalone
}

// Restituisce: 'unsupported' | 'ios-install' | 'denied' | 'active' | 'inactive'
export async function getPushState() {
  if (needsInstallOnIos()) return 'ios-install'
  if (!pushSupported()) return 'unsupported'
  if (Notification.permission === 'denied') return 'denied'
  try {
    const reg = await navigator.serviceWorker.getRegistration('/sw.js')
    const sub = reg ? await reg.pushManager.getSubscription() : null
    return sub && Notification.permission === 'granted' ? 'active' : 'inactive'
  } catch {
    return 'inactive'
  }
}

export async function enablePush(userId) {
  if (!pushSupported()) throw new Error('unsupported')
  const permission = await Notification.requestPermission()
  if (permission !== 'granted') throw new Error('denied')

  const reg = await navigator.serviceWorker.register('/sw.js')
  await navigator.serviceWorker.ready

  let sub = await reg.pushManager.getSubscription()
  if (!sub) {
    sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
    })
  }

  const json = sub.toJSON()
  const { error } = await supabase.from('push_subscriptions').upsert(
    {
      user_id: userId,
      endpoint: json.endpoint,
      p256dh: json.keys.p256dh,
      auth: json.keys.auth,
    },
    { onConflict: 'endpoint' }
  )
  if (error) throw error
}

export async function disablePush() {
  const reg = await navigator.serviceWorker.getRegistration('/sw.js')
  const sub = reg ? await reg.pushManager.getSubscription() : null
  if (sub) {
    await supabase.from('push_subscriptions').delete().eq('endpoint', sub.endpoint)
    await sub.unsubscribe()
  }
}
