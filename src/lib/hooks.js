import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from './supabaseClient.js'
import { call } from './api.js'

// Indirizzi del tipo #/lavoro/123: il tasto indietro del telefono funziona
// e gli avvisi aprono direttamente la schermata giusta.
export function useRoute() {
  const read = () => window.location.hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent)
  const [route, setRoute] = useState(read)
  useEffect(() => {
    const onChange = () => {
      setRoute(read())
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])
  return route
}

export function go(path) {
  window.location.hash = '#/' + path
}

// Tiene aggiornato un elenco: subito quando cambia qualcosa, e comunque ogni 20 secondi.
export function useLive(fetcher, tables = ['requests', 'messages']) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const ref = useRef(fetcher)
  ref.current = fetcher
  const reload = useCallback(async () => {
    try {
      setData(await ref.current())
      setError('')
    } catch (e) {
      setError(e.message)
    }
  }, [])
  const key = tables.join()
  useEffect(() => {
    reload()
    const channel = supabase.channel('live-' + crypto.randomUUID())
    key.split(',').filter(Boolean).forEach((table) => channel.on('postgres_changes', { event: '*', schema: 'public', table }, reload))
    channel.subscribe()
    const timer = setInterval(() => !document.hidden && reload(), 20000)
    const onVisible = () => !document.hidden && reload()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      supabase.removeChannel(channel)
      clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [reload, key])
  return { data, error, reload }
}

export const useMyRequests = () => useLive(() => call('my_requests'))

// Esegue un'azione mostrando attesa ed eventuale errore, senza doppi clic.
export function useAction() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const run = async (fn) => {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      return await fn()
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }
  return { busy, error, run, setError }
}
