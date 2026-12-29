import { useState } from 'react'
import { call } from '../lib/api.js'
import { euro, parseEuro, when } from '../lib/format.js'
import { go, useAction } from '../lib/hooks.js'
import { Confirm, ErrorText, Header, Icon, Photos, Stars, Status } from '../components/ui.jsx'
import { Contact, LastMessage, Quotes, Steps } from '../components/Job.jsx'

export default function Job({ r, reload }) {
  const { busy, error, run } = useAction()
  const act = (name, args) => run(async () => { await call(name, args); await reload() })
  const pending = r.quotes.find((q) => q.status === 'in_attesa')
  const approved = r.quotes.find((q) => q.status === 'approvato')
  const refused = r.quotes.some((q) => q.status === 'rifiutato')
  const old = r.call_out_fee == null
  const active = !['completata', 'annullata'].includes(r.status)
  const finish = (label, question) => <Confirm label={label} className="btn" yes="Chiudi il lavoro" busy={busy} question={question} onYes={() => act('finish_job', { p_id: r.id })} />

  return (
    <>
      <Header title={r.category} sub={r.arrival_at ? `Arrivo ${when(r.arrival_at)}` : when(r.created_at)} back="lavori" />
      <section className="section stack">
        <Status r={r} side="pro" />
        <ErrorText>{error}</ErrorText>

        {r.status === 'accettata' && !old && <button className="btn big" disabled={busy} onClick={() => act('pro_update_status', { p_id: r.id, p_status: 'in_viaggio' })}>Sto partendo</button>}
        {r.status === 'in_viaggio' && <button className="btn big" disabled={busy} onClick={() => act('pro_update_status', { p_id: r.id, p_status: 'arrivato' })}>Sono arrivato</button>}
        {r.status === 'accettata' && old && finish('Segna come finito', 'Il cliente dovrà confermare.')}

        {pending && <div className="card soft"><strong>Il cliente sta leggendo il preventivo</strong><p>{euro(pending.amount)}. Inizia solo dopo l'approvazione: così nessuno può contestarti il prezzo.</p></div>}
        {['arrivato', 'in_corso'].includes(r.status) && (
          <>
            {r.status === 'in_corso' && !pending && finish('Lavoro finito', `Il totale è ${euro(approved?.amount)}. Il cliente conferma che è tutto a posto.`)}
            <QuoteForm key={r.quotes.length} busy={busy} approved={approved} pending={pending} fee={r.call_out_fee} onSend={(amount, note) => act('send_quote', { p_id: r.id, p_amount: amount, p_note: note })} />
            {r.status === 'arrivato' && !pending && (
              <Confirm label={refused ? "Chiudi con la sola uscita" : "Non serve un preventivo: solo l'uscita"} yes="Chiudi il lavoro" busy={busy} question={`Il cliente ti deve ${euro(r.call_out_fee)}.`} onYes={() => act('finish_job', { p_id: r.id })} />
            )}
          </>
        )}
        {r.status === 'finito' && <div className="card soft"><strong>Totale: {r.final_amount != null ? euro(r.final_amount) : 'concordato a voce'}</strong><p>Incassa direttamente dal cliente e lascia fattura o ricevuta. Se non risponde, il lavoro si conferma da solo dopo 3 giorni.</p></div>}
        {r.status === 'completata' && r.final_amount != null && <p className="amount">{euro(r.final_amount)}</p>}
        {r.review && <div className="card soft"><strong>Recensione del cliente</strong><Stars value={r.review.rating} />{r.review.comment && <p>{r.review.comment}</p>}</div>}
        {r.status === 'contestata' && <div className="card warn"><strong>Problema segnalato</strong><p>{r.closed_reason}</p><p>LEST sta controllando e ti contatta.</p></div>}
        {r.status === 'annullata' && <p className="muted">Annullata dal cliente{r.closed_reason ? `: ${r.closed_reason}` : '.'}</p>}

        {active && !old && <Steps r={r} />}
        <div className="card">
          <strong className="name">{r.client.name}</strong>
          <p>{r.address}</p>
          {active && (
            <Contact phone={r.client.phone} id={r.id}>
              {r.latitude != null && <a className="btn ghost" target="_blank" rel="noreferrer" href={`https://www.google.com/maps/dir/?api=1&destination=${r.latitude},${r.longitude}`}><Icon name="pin" size={18} /> Mappa</a>}
            </Contact>
          )}
          <LastMessage r={r} />
        </div>
        <div className="card"><strong>Il problema</strong><p>{r.description}</p><Photos paths={r.photos} /></div>
        <Quotes r={r} skip={pending?.id} />

        {['accettata', 'in_viaggio'].includes(r.status) && !old && (
          <Confirm label="Non posso più andare" yes="Rinuncio" busy={busy} question="La richiesta torna subito agli altri professionisti." onYes={() => run(async () => { await call('pro_release', { p_id: r.id, p_reason: '' }); go('lavori'); await reload() })} />
        )}
        {['accettata', 'in_viaggio', 'arrivato', 'in_corso', 'finito'].includes(r.status) && (
          <Confirm label="Segnala un problema" className="link danger-text" yes="Invia" busy={busy} reason="Cosa è successo?" question="Il lavoro si ferma e LEST controlla cosa è successo." onYes={(t) => act('report_problem', { p_id: r.id, p_reason: t })} />
        )}
      </section>
    </>
  )
}

function QuoteForm({ onSend, busy, approved, pending, fee }) {
  const [open, setOpen] = useState(!approved && !pending)
  const [amount, setAmount] = useState('')
  const [note, setNote] = useState('')
  const [err, setErr] = useState('')
  if (!open) return <button className="btn ghost" onClick={() => setOpen(true)}>{pending ? 'Correggi il preventivo' : 'Serve altro lavoro: nuovo preventivo'}</button>
  return (
    <form className="card form" onSubmit={(e) => {
      e.preventDefault()
      const n = parseEuro(amount)
      if (!n) return setErr("Scrivi l'importo, per esempio 120 o 120,50.")
      setErr('')
      onSend(n, note)
    }}>
      <strong>{approved ? 'Nuovo preventivo' : 'Preventivo'}</strong>
      <label className="field"><span className="label">Totale in euro</span>
        <input required inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
        <small>Tutto compreso: uscita ({euro(fee)}), lavoro, materiali e IVA.{approved ? ` Sostituisce quello di ${euro(approved.amount)}.` : ''}</small></label>
      <label className="field"><span className="label">Cosa comprende</span>
        <textarea required minLength={5} maxLength={600} rows="3" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Es. sostituzione sifone e guarnizioni, un'ora di lavoro" /></label>
      <ErrorText>{err}</ErrorText>
      <button className="btn" disabled={busy}>Manda al cliente</button>
    </form>
  )
}
