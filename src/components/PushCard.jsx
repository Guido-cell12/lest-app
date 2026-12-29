import { useEffect, useState } from 'react'
import { disablePush, enablePush, getPushState } from '../lib/push.js'
import { useAction } from '../lib/hooks.js'
import { ErrorText } from './ui.jsx'

export default function PushCard({ why, quiet }) {
  const [state, setState] = useState(null)
  const { busy, error, run } = useAction()
  useEffect(() => { getPushState().then(setState) }, [])

  const enable = () =>
    run(async () => {
      try {
        await enablePush()
        setState('active')
      } catch (e) {
        if (e.message === 'denied') return setState('denied')
        throw new Error('Non sono riuscito ad attivare gli avvisi. Riprova.')
      }
    })

  if (!state || state === 'unsupported' || (quiet && state === 'active')) return null
  return (
    <div className="card soft">
      <strong>{state === 'active' ? 'Avvisi attivi su questo dispositivo' : 'Attiva gli avvisi'}</strong>
      {state === 'inactive' && <><p>{why}</p><button className="btn" onClick={enable} disabled={busy}>Attiva avvisi</button></>}
      {state === 'ios-install' && <p>Su iPhone: tocca Condividi, poi "Aggiungi alla schermata Home", e apri LEST da lì.</p>}
      {state === 'denied' && <p>Gli avvisi sono bloccati per questo sito. Sbloccali dalle impostazioni del browser e ricarica la pagina.</p>}
      {state === 'active' && <button className="link" disabled={busy} onClick={() => run(async () => { await disablePush(); setState('inactive') })}>Disattiva</button>}
      <ErrorText>{error}</ErrorText>
    </div>
  )
}
