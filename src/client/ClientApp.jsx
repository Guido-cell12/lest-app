import { useState } from 'react'
import { call } from '../lib/api.js'
import { go, useAction, useMyRequests } from '../lib/hooks.js'
import { OPEN, when } from '../lib/format.js'
import { Confirm, Empty, ErrorText, Header, Nav, Status } from '../components/ui.jsx'
import { About, Security, Support } from '../components/Account.jsx'
import PushCard from '../components/PushCard.jsx'
import Chat from '../components/Chat.jsx'
import Home from './Home.jsx'
import NewRequest from './NewRequest.jsx'
import RequestDetail from './RequestDetail.jsx'

export default function ClientApp({ profile, setProfile, route, onLogout }) {
  const live = useMyRequests()
  const [page, arg, arg2] = route
  const requests = live.data || []
  const open = requests.filter((r) => OPEN.includes(r.status))

  if (page === 'nuova' && arg) return <NewRequest key={arg} category={arg} urgency={arg2} profile={profile} onSent={live.reload} />
  if (page === 'lavoro' || page === 'chat') {
    const r = requests.find((x) => x.id === arg)
    if (!r) return <><Header title="Richiesta" back="richieste" /><Empty>{live.error || (live.data ? 'Richiesta non trovata.' : 'Carico…')}</Empty></>
    return page === 'chat' && r.pro ? <Chat request={r} side="client" /> : <RequestDetail r={r} reload={live.reload} />
  }
  if (page === 'dati') return <MyData profile={profile} setProfile={setProfile} />
  if (page === 'assistenza') return <Support />
  if (page === 'info') return <About />
  if (page === 'account') return <Security profile={profile} onLogout={onLogout} />

  const tab = ['richieste', 'profilo'].includes(page) ? page : ''
  return (
    <>
      {tab === '' && <Home open={open} />}
      {tab === 'richieste' && (
        <>
          <Header title="Le tue richieste" />
          <section className="section stack">
            <ErrorText>{live.error}</ErrorText>
            {live.data?.length === 0 && <Empty>Non hai ancora fatto richieste.</Empty>}
            {requests.map((r) => <RequestCard key={r.id} r={r} />)}
          </section>
        </>
      )}
      {tab === 'profilo' && (
        <>
          <Header title={profile.name} sub={profile.email || 'Ospite'} />
          <section className="section stack">
            <PushCard why="Ti avvisiamo quando qualcuno accetta, quando parte e quando arriva il preventivo." />
            <div className="menu">
              <button onClick={() => go('dati')}>I miei dati</button>
              <button onClick={() => go('info')}>Come funziona LEST</button>
              <button onClick={() => go('assistenza')}>Assistenza</button>
              <button onClick={() => go('account')}>Accesso e account</button>
              {profile.is_admin && <button onClick={() => go('controllo')}>Pagina di controllo</button>}
            </div>
            {profile.email ? <button className="btn ghost" onClick={onLogout}>Esci</button> : (
              <Confirm label="Esci" yes="Esci" onYes={onLogout} question="Sei entrato come ospite: se esci non potrai più vedere le tue richieste." />
            )}
          </section>
        </>
      )}
      <Nav active={tab} items={[
        { path: '', label: 'Home', icon: 'home' },
        { path: 'richieste', label: 'Richieste', icon: 'list', badge: open.length },
        { path: 'profilo', label: 'Profilo', icon: 'user' },
      ]} />
    </>
  )
}

export function RequestCard({ r, side = 'client' }) {
  return (
    <button className="card tap" onClick={() => go(`lavoro/${r.id}`)}>
      <span className="row between"><strong>{r.category}</strong><Status r={r} side={side} /></span>
      <span className="clip">{r.description}</span>
      <small>{when(r.created_at)}</small>
    </button>
  )
}

function MyData({ profile, setProfile }) {
  const [name, setName] = useState(profile.name)
  const [phone, setPhone] = useState(profile.phone || '')
  const [done, setDone] = useState(false)
  const { busy, error, run } = useAction()
  return (
    <>
      <Header title="I miei dati" back="profilo" />
      <form className="form section" onChange={() => setDone(false)} onSubmit={(e) => {
        e.preventDefault()
        run(async () => { setProfile(await call('save_client_profile', { p_name: name, p_phone: phone })); setDone(true) })
      }}>
        <label className="field"><span className="label">Nome e cognome</span><input required value={name} onChange={(e) => setName(e.target.value)} /></label>
        <label className="field"><span className="label">Telefono</span><input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
          <small>Lo vede solo chi accetta la tua richiesta</small></label>
        <ErrorText>{error}</ErrorText>
        {done && <p className="good-text">Salvato.</p>}
        <button className="btn" disabled={busy}>Salva</button>
      </form>
    </>
  )
}
