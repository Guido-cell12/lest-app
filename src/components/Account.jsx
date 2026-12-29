import { useState } from 'react'
import { deleteAccount } from '../lib/api.js'
import { useAction } from '../lib/hooks.js'
import { supabase } from '../lib/supabaseClient.js'
import { Confirm, ErrorText, Header } from './ui.jsx'

const SUPPORT_EMAIL = 'guido.olimpo007@gmail.com'

export function Support() {
  return (
    <>
      <Header title="Assistenza" back="profilo" />
      <section className="section">
        <p>Se il problema riguarda un lavoro in corso, aprilo e tocca "Segnala un problema": così vediamo subito di cosa si tratta.</p>
        <p>Per tutto il resto scrivici.</p>
        <a className="btn" href={`mailto:${SUPPORT_EMAIL}?subject=Assistenza%20LEST`}>Scrivi all'assistenza</a>
        <p className="muted">{SUPPORT_EMAIL}</p>
      </section>
    </>
  )
}

export function About() {
  return (
    <>
      <Header title="Come funziona LEST" back="profilo" />
      <section className="section prose">
        <h2>Per chi ha un'emergenza</h2>
        <ol>
          <li>Descrivi il problema e dove sei. Vedi subito quanto costa l'uscita.</li>
          <li>Un professionista verificato accetta e ti dice a che ora arriva.</li>
          <li>Sul posto ti manda il preventivo nell'app. Il lavoro inizia solo se lo approvi.</li>
          <li>Se non lo approvi, paghi solo l'uscita.</li>
        </ol>
        <h2>Per i professionisti</h2>
        <ul>
          <li>Oggi LEST non prende commissioni e non fa pagare i contatti.</li>
          <li>L'uscita che dichiari ti spetta anche se il preventivo non viene approvato.</li>
          <li>Decidi tu tariffe, zona e quando essere disponibile.</li>
        </ul>
        <h2>Cosa vuol dire "Verificato"</h2>
        <p>Abbiamo controllato partita IVA e documenti inviati dal professionista. Non è una garanzia sul singolo lavoro.</p>
        <h2>Pagamenti</h2>
        <p>Si paga direttamente il professionista. LEST non incassa e non trattiene soldi: chiedi sempre fattura o ricevuta.</p>
      </section>
    </>
  )
}

export function Security({ profile, onLogout }) {
  const [password, setPassword] = useState('')
  const [done, setDone] = useState(false)
  const pw = useAction()
  const del = useAction()
  return (
    <>
      <Header title="Accesso e account" back="profilo" />
      <section className="section">
        {profile.email && (
          <form className="form" onSubmit={(e) => {
            e.preventDefault()
            pw.run(async () => {
              if (password.length < 8) throw new Error('La password deve avere almeno 8 caratteri.')
              const { error } = await supabase.auth.updateUser({ password })
              if (error) throw new Error('Non sono riuscito a cambiare la password. Esci, rientra e riprova.')
              setPassword('')
              setDone(true)
            })
          }}>
            <p className="muted">Accedi con {profile.email}</p>
            <label className="field"><span className="label">Nuova password</span>
              <input type="password" autoComplete="new-password" value={password} onChange={(e) => { setPassword(e.target.value); setDone(false) }} /></label>
            <ErrorText>{pw.error}</ErrorText>
            {done && <p className="good-text">Password cambiata.</p>}
            <button className="btn" disabled={pw.busy}>Cambia password</button>
          </form>
        )}
        <hr />
        <Confirm label="Elimina il mio account" className="link danger-text" yes="Elimina" busy={del.busy}
          question="Cancelliamo profilo, telefono, indirizzi, messaggi e file. Non si può annullare."
          onYes={() => del.run(async () => { await deleteAccount(profile.id); await onLogout() })} />
        <ErrorText>{del.error}</ErrorText>
      </section>
    </>
  )
}
