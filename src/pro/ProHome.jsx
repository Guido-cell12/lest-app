import { useEffect, useState } from 'react'
import { call } from '../lib/api.js'
import { euro, minutesLeft } from '../lib/format.js'
import { go, useAction } from '../lib/hooks.js'
import { Confirm, Empty, ErrorText, Header, Photos } from '../components/ui.jsx'
import PushCard from '../components/PushCard.jsx'

export default function ProHome({ profile, setProfile, reloadProfile, offers, jobs, reload }) {
  const { error, run } = useAction()
  const toggle = (key) => run(async () => {
    const next = { ...profile, [key]: !profile[key] }
    setProfile(next)
    try {
      await call('set_availability', { p_now: next.available_now, p_tomorrow: next.available_tomorrow })
    } catch (e) {
      setProfile(profile)
      throw e
    }
    offers.reload()
  })
  // Dopo l'invio dei documenti, controlla da solo se la verifica è arrivata.
  useEffect(() => {
    if (profile.ready) return
    const t = setInterval(() => !document.hidden && reloadProfile(), 60000)
    return () => clearInterval(t)
  }, [profile.ready, reloadProfile])

  const now = new Date()
  const month = jobs.filter((r) => r.status === 'completata' && r.final_amount != null && new Date(r.completed_at).getMonth() === now.getMonth() && new Date(r.completed_at).getFullYear() === now.getFullYear())
  const total = month.reduce((s, r) => s + Number(r.final_amount), 0)
  const off = !profile.available_now && !profile.available_tomorrow

  return (
    <>
      <Header title={`Ciao ${profile.name.split(' ')[0]}`} sub="Nessuna commissione, nessun contatto a pagamento" />
      {!profile.ready ? <Checklist profile={profile} /> : (
        <section className="section stack">
          <Toggle label="Disponibile adesso" on={profile.available_now} onClick={() => toggle('available_now')} />
          <Toggle label="Disponibile domani" on={profile.available_tomorrow} onClick={() => toggle('available_tomorrow')} />
          <ErrorText>{error}</ErrorText>
          <PushCard quiet why="Chi risponde prima prende il lavoro: ricevi le richieste anche con l'app chiusa." />
          {month.length > 0 && <p className="muted">Questo mese: {month.length === 1 ? '1 lavoro' : `${month.length} lavori`}, {euro(total)}</p>}
          <h2>Richieste entro {profile.service_radius_km} km</h2>
          <ErrorText>{offers.error}</ErrorText>
          {off ? <Empty>Non sei disponibile. Attiva "adesso" o "domani" per ricevere richieste.</Empty>
            : offers.data?.length === 0 && <Empty>Nessuna richiesta in questo momento. Ti avvisiamo appena arriva.</Empty>}
          {offers.data?.map((o) => <Offer key={o.id} o={o} profile={profile} reload={reload} />)}
        </section>
      )}
    </>
  )
}

function Toggle({ label, on, onClick }) {
  return (
    <button className="toggle" role="switch" aria-checked={on} onClick={onClick}>
      <span>{label}</span><i className={on ? 'on' : ''} />
    </button>
  )
}

function Checklist({ profile }) {
  const rates = profile.call_out_fee != null && profile.hourly_rate != null && profile.phone
  const v = profile.verification_status
  return (
    <section className="section stack">
      <h2>Per ricevere lavori mancano</h2>
      <button className="card tap" onClick={() => go('dati')}>
        <span className="row between"><strong>Telefono e tariffe</strong><span className={rates ? 'good-text' : 'todo'}>{rates ? 'Fatto' : 'Da fare'}</span></span>
        <small>Il cliente vede i tuoi prezzi prima: chi ti chiama li ha già accettati.</small>
      </button>
      <button className="card tap" onClick={() => go('verifica')}>
        <span className="row between"><strong>Verifica</strong><span className={v === 'verificato' ? 'good-text' : 'todo'}>{{ verificato: 'Fatto', in_attesa: 'In controllo', rifiutato: 'Da rivedere', non_verificato: 'Da fare' }[v]}</span></span>
        <small>{v === 'in_attesa' ? 'Stiamo controllando i documenti.' : 'Partita IVA e un documento. Tiene fuori chi lavora male.'}</small>
      </button>
      {profile.verification_note && v !== 'verificato' && <p className="tip">{profile.verification_note}</p>}
      <PushCard quiet why="Ti avvisiamo quando il profilo è verificato e quando arriva un lavoro." />
    </section>
  )
}

function arrivals(o) {
  if (o.urgency !== 'domani') return [15, 30, 45, 60, 90, 120].map((m) => ({ label: m < 60 ? `${m} min` : m === 60 ? '1 ora' : m === 90 ? '1 ora e 30' : '2 ore', at: () => new Date(Date.now() + m * 60000) }))
  const base = new Date(o.created_at)
  return [8, 9, 10, 11, 12, 14, 15, 16, 17, 18, 19]
    .map((h) => new Date(base.getFullYear(), base.getMonth(), base.getDate() + 1, h))
    .filter((d) => d > new Date()).map((d) => ({ label: `${d.getHours()}:00`, at: () => d }))
}

function Offer({ o, profile, reload }) {
  const [choosing, setChoosing] = useState(false)
  const { busy, error, run } = useAction()
  const accept = (at) => run(async () => {
    try {
      await call('accept_request', { p_id: o.id, p_arrival: at.toISOString() })
    } catch (e) {
      reload()
      throw e
    }
    await reload()
    go(`lavoro/${o.id}`)
  })
  const left = minutesLeft(o.expires_at)
  return (
    <article className="card">
      <div className="row between"><strong>{o.urgency === 'domani' ? 'Per domani' : 'Adesso'}</strong><b>{String(o.km).replace('.', ',')} km</b></div>
      <p>{o.description}</p>
      <Photos paths={o.photos} />
      {o.zone && <p className="muted">{o.zone}</p>}
      <p className="muted">La tua uscita: {euro(profile.call_out_fee)}, anche se il preventivo non viene approvato.{o.urgency !== 'domani' && ` Scade tra ${left} min.`}</p>
      <ErrorText>{error}</ErrorText>
      {choosing ? (
        <>
          <strong>{o.urgency === 'domani' ? 'A che ora arrivi domani?' : 'Tra quanto arrivi?'}</strong>
          <div className="chips">{arrivals(o).map((a) => <button key={a.label} disabled={busy} onClick={() => accept(a.at())}>{a.label}</button>)}</div>
          <button className="link" onClick={() => setChoosing(false)}>Indietro</button>
        </>
      ) : (
        <>
          <button className="btn" onClick={() => setChoosing(true)}>Accetta</button>
          <Confirm label="Non mi interessa" className="link" yes="Nascondi" busy={busy} question="Non vedrai più questa richiesta." onYes={() => run(async () => { await call('decline_request', { p_id: o.id }); await reload() })} />
        </>
      )}
    </article>
  )
}
