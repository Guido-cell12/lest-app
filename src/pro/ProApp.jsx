import { call } from '../lib/api.js'
import { go, useLive, useMyRequests } from '../lib/hooks.js'
import { OPEN } from '../lib/format.js'
import { Empty, ErrorText, Header, Nav } from '../components/ui.jsx'
import { About, Security, Support } from '../components/Account.jsx'
import PushCard from '../components/PushCard.jsx'
import Chat from '../components/Chat.jsx'
import { RequestCard } from '../client/ClientApp.jsx'
import ProHome from './ProHome.jsx'
import Job from './Job.jsx'
import { ProProfile, Verification } from './ProProfile.jsx'

export default function ProApp({ profile, setProfile, reloadProfile, route, onLogout }) {
  const live = useMyRequests()
  const offers = useLive(() => call('open_requests'), [])
  const [page, arg] = route
  const jobs = live.data || []
  const open = jobs.filter((r) => OPEN.includes(r.status))
  const reload = () => Promise.all([live.reload(), offers.reload()])

  if (page === 'lavoro' || page === 'chat') {
    const r = jobs.find((x) => x.id === arg)
    if (!r) return <><Header title="Lavoro" back="lavori" /><Empty>{live.error || (live.data ? 'Lavoro non trovato.' : 'Carico…')}</Empty></>
    return page === 'chat' ? <Chat request={r} side="pro" /> : <Job r={r} reload={reload} />
  }
  if (page === 'dati') return <ProProfile profile={profile} setProfile={(p) => { setProfile(p); offers.reload() }} />
  if (page === 'verifica') return <Verification profile={profile} setProfile={setProfile} />
  if (page === 'assistenza') return <Support />
  if (page === 'info') return <About />
  if (page === 'account') return <Security profile={profile} onLogout={onLogout} />

  const tab = ['lavori', 'profilo'].includes(page) ? page : ''
  return (
    <>
      {tab === '' && <ProHome profile={profile} setProfile={setProfile} reloadProfile={reloadProfile} offers={offers} jobs={jobs} reload={reload} />}
      {tab === 'lavori' && (
        <>
          <Header title="I tuoi lavori" />
          <section className="section stack">
            <ErrorText>{live.error}</ErrorText>
            {live.data?.length === 0 && <Empty>Qui trovi i lavori che accetti.</Empty>}
            {jobs.map((r) => <RequestCard key={r.id} r={r} side="pro" />)}
          </section>
        </>
      )}
      {tab === 'profilo' && (
        <>
          <Header title={profile.name} sub={profile.category} />
          <section className="section stack">
            <PushCard why="Ricevi le richieste della tua zona anche con l'app chiusa." />
            <div className="menu">
              <button onClick={() => go('dati')}>Tariffe, zona e dati</button>
              <button onClick={() => go('verifica')}>Verifica</button>
              <button onClick={() => go('info')}>Come funziona LEST</button>
              <button onClick={() => go('assistenza')}>Assistenza</button>
              <button onClick={() => go('account')}>Accesso e account</button>
              {profile.is_admin && <button onClick={() => go('controllo')}>Pagina di controllo</button>}
            </div>
            <button className="btn ghost" onClick={onLogout}>Esci</button>
          </section>
        </>
      )}
      <Nav active={tab} items={[
        { path: '', label: 'Richieste', icon: 'home', badge: offers.data?.length },
        { path: 'lavori', label: 'Lavori', icon: 'list', badge: open.length },
        { path: 'profilo', label: 'Profilo', icon: 'user' },
      ]} />
    </>
  )
}
