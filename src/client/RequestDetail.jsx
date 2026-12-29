import { useState } from 'react'
import { call } from '../lib/api.js'
import { safetyTip } from '../lib/categories.js'
import { euro, minutesLeft, when } from '../lib/format.js'
import { go, useAction } from '../lib/hooks.js'
import { Confirm, ErrorText, Header, Photos, Stars, Status, Verified } from '../components/ui.jsx'
import { Contact, LastMessage, Quotes, Steps } from '../components/Job.jsx'
import PushCard from '../components/PushCard.jsx'

export default function RequestDetail({ r, reload }) {
  const { busy, error, run } = useAction()
  const act = (name, args) => run(async () => { await call(name, args); await reload() })
  const pending = r.quotes.find((q) => q.status === 'in_attesa')
  const approved = r.quotes.find((q) => q.status === 'approvato')
  const old = r.pro && r.call_out_fee == null // lavori nati prima delle tariffe
  const tip = safetyTip(r.category)

  return (
    <>
      <Header title={r.category} sub={when(r.created_at)} back="richieste" />
      <section className="section stack">
        <Status r={r} side="client" />

        {r.status === 'in_attesa' && (
          <div className="card soft">
            <strong>La richiesta è arrivata ai professionisti vicini</strong>
            <p>{r.urgency === 'domani' ? 'Di solito serve un po\' di tempo: ti avvisiamo appena uno accetta.' : `Se nessuno accetta entro ${minutesLeft(r.expires_at)} minuti te lo diciamo, senza lasciarti ad aspettare.`}</p>
            {tip && r.urgency !== 'domani' && <p className="tip"><strong>Intanto:</strong> {tip}</p>}
          </div>
        )}
        {['in_attesa', 'accettata', 'in_viaggio'].includes(r.status) && <PushCard quiet why="Così sai subito quando qualcuno accetta, anche se chiudi l'app." />}

        {r.status === 'scaduta' && (
          <div className="card warn">
            <strong>Nessuno ha potuto accettare</strong>
            <p>Ci dispiace. Puoi riprovare adesso o chiedere per domani: descrizione, foto e indirizzo restano gli stessi.</p>
            <div className="row">
              <button className="btn" disabled={busy} onClick={() => act('retry_request', { p_id: r.id, p_urgency: 'immediato' })}>Riprova adesso</button>
              <button className="btn ghost" disabled={busy} onClick={() => act('retry_request', { p_id: r.id, p_urgency: 'domani' })}>Per domani</button>
            </div>
          </div>
        )}

        {pending && (
          <div className="card quote">
            <strong>{approved ? 'Nuovo preventivo' : 'Il preventivo'}</strong>
            <p className="amount">{euro(pending.amount)}</p>
            <p>{pending.note}</p>
            <small>Totale, uscita e IVA comprese.{approved ? ` Sostituisce quello già approvato di ${euro(approved.amount)}.` : ''}</small>
            <button className="btn big" disabled={busy} onClick={() => act('answer_quote', { p_quote: pending.id, p_approve: true })}>Approvo {euro(pending.amount)}</button>
            <Confirm label="Non approvo" yes="Non approvo" busy={busy}
              question={approved ? `Resta valido il preventivo di ${euro(approved.amount)}.` : `Il lavoro non parte. Al professionista spetta solo l'uscita: ${euro(r.call_out_fee)}.`}
              onYes={() => act('answer_quote', { p_quote: pending.id, p_approve: false })} />
          </div>
        )}
        {r.status === 'arrivato' && !pending && <p className="tip">Aspetta il preventivo nell'app prima di far iniziare il lavoro. È quello che ti protegge.</p>}

        {r.status === 'finito' && (
          <div className="card quote">
            <strong>È tutto a posto?</strong>
            {r.final_amount != null && <p className="amount">{euro(r.final_amount)}</p>}
            {r.final_amount != null && <small>È il totale da pagare al professionista. Chiedi fattura o ricevuta.</small>}
            <button className="btn big" disabled={busy} onClick={() => act('confirm_job', { p_id: r.id })}>Confermo, tutto a posto</button>
            <small>Senza risposta si conferma da solo dopo 3 giorni.</small>
          </div>
        )}
        {r.pro && !['annullata'].includes(r.status) && !old && <Steps r={r} />}
        {r.status === 'completata' && (r.review ? (
          <div className="card soft"><strong>La tua recensione</strong><Stars value={r.review.rating} />{r.review.comment && <p>{r.review.comment}</p>}</div>
        ) : r.pro && <Review busy={busy} onSend={(rating, comment) => act('leave_review', { p_id: r.id, p_rating: rating, p_comment: comment })} />)}
        {r.status === 'contestata' && <div className="card warn"><strong>Stiamo guardando la segnalazione</strong><p>{r.closed_reason}</p><p>Ti contattiamo al telefono che hai lasciato.</p></div>}
        {r.status === 'annullata' && r.closed_reason && <p className="muted">Motivo: {r.closed_reason}</p>}

        {r.pro && (
          <div className="card">
            <div className="row between"><strong className="name">{r.pro.name || 'Professionista non più iscritto'}</strong>{r.pro.name && <Verified ok={r.pro.verified} />}</div>
            <p>{r.pro.reviews > 0 ? <><Stars value={r.pro.rating} /> ({r.pro.reviews === 1 ? '1 recensione' : `${r.pro.reviews} recensioni`})</> : 'Ancora nessuna recensione'}{r.pro.jobs > 0 && ` · ${r.pro.jobs === 1 ? '1 lavoro concluso' : `${r.pro.jobs} lavori conclusi`} con LEST`}</p>
            {!old && <dl><div><dt>Uscita</dt><dd>{euro(r.call_out_fee)}</dd></div><div><dt>Tariffa oraria</dt><dd>{euro(r.hourly_rate)}</dd></div></dl>}
            {!['completata', 'annullata'].includes(r.status) && <Contact phone={r.pro.phone} id={r.id} />}
            <LastMessage r={r} />
            {r.pro.comments?.length > 0 && <details><summary>Leggi le ultime recensioni</summary>{r.pro.comments.map((c, i) => <p key={i}><Stars value={c.rating} /> {c.comment}</p>)}</details>}
          </div>
        )}

        <Quotes r={r} skip={pending?.id} />
        <div className="card">
          <strong>La tua richiesta</strong>
          <p>{r.description}</p>
          <p className="muted">{r.address}</p>
          <Photos paths={r.photos} />
        </div>
        <ErrorText>{error}</ErrorText>
        {['in_attesa', 'scaduta', 'accettata', 'in_viaggio'].includes(r.status) && (
          <Confirm label="Annulla la richiesta" yes="Annulla richiesta" busy={busy} reason="Motivo (facoltativo)" onYes={(t) => act('cancel_request', { p_id: r.id, p_reason: t })}
            question={r.status === 'in_viaggio' ? 'Il professionista è già in viaggio: annulla solo se serve davvero.' : 'Vuoi annullare?'} />
        )}
        {['accettata', 'in_viaggio', 'arrivato', 'in_corso', 'finito'].includes(r.status) && (
          <Confirm label="Segnala un problema" className="link danger-text" yes="Invia" busy={busy} reason="Cosa è successo?" question="Il lavoro si ferma e LEST controlla cosa è successo." onYes={(t) => act('report_problem', { p_id: r.id, p_reason: t })} />
        )}
        {['completata', 'annullata'].includes(r.status) && <button className="btn ghost" onClick={() => go(`nuova/${encodeURIComponent(r.category)}`)}>Fai una nuova richiesta</button>}
      </section>
    </>
  )
}

function Review({ onSend, busy }) {
  const [rating, setRating] = useState(0)
  const [comment, setComment] = useState('')
  return (
    <div className="card">
      <strong>Com'è andata?</strong>
      <div className="star-input" role="group" aria-label="Voto">
        {[1, 2, 3, 4, 5].map((n) => <button type="button" key={n} aria-label={`${n} stelle`} aria-pressed={rating === n} className={n <= rating ? 'on' : ''} onClick={() => setRating(n)}>★</button>)}
      </div>
      <textarea rows="3" maxLength={500} value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Puntualità, pulizia, prezzo rispettato…" aria-label="Commento" />
      <button className="btn" disabled={!rating || busy} onClick={() => onSend(rating, comment)}>Pubblica la recensione</button>
    </div>
  )
}
