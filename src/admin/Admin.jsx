import { useState } from 'react'
import { call, signedUrls } from '../lib/api.js'
import { euro, OPEN, when } from '../lib/format.js'
import { useAction, useLive } from '../lib/hooks.js'
import { Confirm, Empty, ErrorText, Header, Status } from '../components/ui.jsx'

const LABEL = { in_attesa: 'Da controllare', verificato: 'Verificato', rifiutato: 'Rifiutato', non_verificato: 'Documenti non inviati' }

export default function Admin() {
  const { data, error, reload } = useLive(() => call('admin_overview'), [])
  const [tab, setTab] = useState('pros')
  const act = useAction()
  const run = (name, args) => act.run(async () => { await call(name, args); await reload() })
  const todo = data?.pros.filter((p) => p.status === 'in_attesa').length || 0
  const issues = data?.requests.filter((r) => r.status === 'contestata').length || 0

  return (
    <>
      <Header title="Controllo" sub="La vedi solo tu" back="profilo" />
      <section className="section stack">
        <div className="segment">
          <button className={tab === 'pros' ? 'on' : ''} onClick={() => setTab('pros')}>Professionisti{todo > 0 && ` (${todo})`}</button>
          <button className={tab === 'req' ? 'on' : ''} onClick={() => setTab('req')}>Richieste{issues > 0 && ` (${issues})`}</button>
        </div>
        <ErrorText>{error || act.error}</ErrorText>
        {!data && !error && <Empty>Carico…</Empty>}
        {tab === 'pros' && data && (
          <>
            <p className="tip">Prima di approvare: partita IVA attiva e intestata alla stessa persona o ditta (si controlla sul sito dell'Agenzia delle Entrate), documento leggibile, e per elettricisti, idraulici e caldaie l'abilitazione scritta nella visura.</p>
            {data.pros.map((p) => <Pro key={p.id} p={p} run={run} busy={act.busy} />)}
          </>
        )}
        {tab === 'req' && data && (data.requests.length === 0 ? <Empty>Nessuna richiesta.</Empty> : data.requests.map((r) => (
          <article key={r.id} className="card">
            <div className="row between"><strong>{r.category}</strong><Status r={r} side="pro" /></div>
            <p>{r.description}</p>
            <small>{when(r.created_at)}{OPEN.includes(r.status) && ` · ${r.address}`}</small>
            <p>Cliente: {r.client.name} {r.client.phone && <a href={`tel:${r.client.phone}`}>{r.client.phone}</a>}</p>
            {r.pro && <p>Professionista: {r.pro.name} {r.pro.phone && <a href={`tel:${r.pro.phone}`}>{r.pro.phone}</a>}</p>}
            {r.quotes.map((q) => <small key={q.id}>Preventivo {euro(q.amount)} ({q.status.replace('_', ' ')}): {q.note}</small>)}
            {r.status === 'contestata' && (
              <>
                <p className="tip"><strong>Segnala il {r.closed_by}:</strong> {r.closed_reason}</p>
                <div className="row">
                  <button className="btn" disabled={act.busy} onClick={() => run('admin_close_dispute', { p_id: r.id, p_outcome: 'completata' })}>Risolto, lavoro valido</button>
                  <button className="btn ghost" disabled={act.busy} onClick={() => run('admin_close_dispute', { p_id: r.id, p_outcome: 'annullata' })}>Annulla il lavoro</button>
                </div>
              </>
            )}
          </article>
        )))}
      </section>
    </>
  )
}

function Pro({ p, run, busy }) {
  const doc = useAction()
  const open = () => {
    const w = window.open('', '_blank') // aperta subito, altrimenti il browser la blocca
    doc.run(async () => {
      const [url] = await signedUrls('verification-docs', [p.doc])
      if (!url) {
        w?.close()
        throw new Error('Il documento non è più disponibile.')
      }
      if (w) w.location = url
    })
  }
  return (
    <article className="card">
      <div className="row between"><strong className="name">{p.name}</strong><span className={p.status === 'verificato' ? 'good-text' : p.status === 'in_attesa' ? 'todo' : 'muted'}>{LABEL[p.status]}</span></div>
      <p>{p.category}{p.base_address && ` · ${p.base_address}`}</p>
      <small>{p.email}{p.phone && ` · ${p.phone}`}</small>
      <small>{p.call_out_fee != null ? `Uscita ${euro(p.call_out_fee)}, ${euro(p.hourly_rate)} all'ora` : 'Tariffe non inserite'} · {p.card.jobs} lavori · {p.card.reviews ? `${String(p.card.rating).replace('.', ',')} su 5` : 'nessuna recensione'}</small>
      {p.vat_number && <p>Partita IVA: <b>{p.vat_number}</b></p>}
      {p.note && <p className="muted">{p.note}</p>}
      {p.doc && <button className="link" onClick={open}>Apri il documento</button>}
      <ErrorText>{doc.error}</ErrorText>
      {p.doc && p.vat_number && p.status !== 'verificato' && <button className="btn" disabled={busy} onClick={() => run('admin_verify', { p_user: p.id, p_ok: true, p_note: '' })}>Approva</button>}
      {['in_attesa', 'verificato'].includes(p.status) && (
        <Confirm label={p.status === 'verificato' ? 'Togli la verifica' : 'Rifiuta'} yes="Conferma" busy={busy} question="Il professionista legge questo motivo." reason="Motivo" onYes={(t) => run('admin_verify', { p_user: p.id, p_ok: false, p_note: t })} />
      )}
    </article>
  )
}
