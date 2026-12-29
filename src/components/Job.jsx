import { go } from '../lib/hooks.js'
import { euro, when } from '../lib/format.js'
import { Icon } from './ui.jsx'

const ORDER = ['accettata', 'in_viaggio', 'arrivato', 'in_corso', 'finito', 'completata']

// I passaggi, uguali per cliente e professionista: entrambi sanno sempre a che punto sono.
export function Steps({ r }) {
  const at = ORDER.indexOf(r.status)
  if (at < 0) return null
  const steps = [
    ['Accettata', `Arrivo previsto ${when(r.arrival_at)}`],
    ['In viaggio'], ['Arrivato', 'Preventivo da approvare'], ['Lavoro approvato'], ['Lavoro finito'], ['Confermato'],
  ]
  return (
    <ol className="steps">
      {steps.map(([label, note], i) => {
        const skipped = i === 3 && at > 3 && !r.quotes.some((q) => q.status === 'approvato')
        if (skipped) return null
        return (
          <li key={label} className={i < at || at === 5 ? 'done' : i === at ? 'now' : ''} aria-current={i === at ? 'step' : undefined}>
            <span className="bullet">{(i < at || at === 5) && <Icon name="check" size={13} />}</span>
            <span>{label}{i === at && note && <small>{note}</small>}</span>
          </li>
        )
      })}
    </ol>
  )
}

export function Contact({ phone, id, children }) {
  return (
    <div className="row">
      {phone && <a className="btn ghost" href={`tel:${phone}`}><Icon name="phone" size={18} /> Chiama</a>}
      <button className="btn ghost" onClick={() => go(`chat/${id}`)}><Icon name="chat" size={18} /> Scrivi</button>
      {children}
    </div>
  )
}

export function LastMessage({ r }) {
  if (!r.last_message) return null
  return <button className="last-msg" onClick={() => go(`chat/${r.id}`)}>{r.last_message.mine ? 'Tu: ' : ''}{r.last_message.content}</button>
}

const Q = { approvato: 'Approvato', rifiutato: 'Non approvato', sostituito: 'Sostituito', in_attesa: 'In attesa di risposta' }

export function Quotes({ r, skip }) {
  const list = r.quotes.filter((q) => q.id !== skip)
  if (!list.length) return null
  return (
    <div className="card">
      <strong>Preventivi</strong>
      {list.map((q) => (
        <div key={q.id} className="quote-row">
          <span className="row between"><b>{euro(q.amount)}</b><span className={q.status === 'approvato' ? 'good-text' : 'muted'}>{Q[q.status]}</span></span>
          <p>{q.note}</p>
        </div>
      ))}
    </div>
  )
}
