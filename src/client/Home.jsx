import { useEffect, useState } from 'react'
import { call } from '../lib/api.js'
import { CATEGORIES, FEATURED, categoryKey, mergeCategories, searchCategories } from '../lib/categories.js'
import { go } from '../lib/hooks.js'
import { Empty, Icon } from '../components/ui.jsx'
import { RequestCard } from './ClientApp.jsx'

export default function Home({ open }) {
  const [urgency, setUrgency] = useState('immediato')
  const [text, setText] = useState('')
  const [active, setActive] = useState([])
  useEffect(() => {
    call('home_categories', { p_urgency: urgency }).then((d) => setActive(d.map((x) => x.category))).catch(() => setActive([]))
  }, [urgency])

  // In vetrina le emergenze principali, poi solo i mestieri che hanno davvero qualcuno.
  const shown = text.trim()
    ? searchCategories(text, mergeCategories(CATEGORIES, active)).slice(0, 6)
    : mergeCategories(FEATURED, active)
  const isActive = (c) => active.some((a) => categoryKey(a) === categoryKey(c))

  return (
    <>
      <header className="home-head">
        <h1 className="logo">LEST</h1>
        <p>Sai quanto paghi prima che inizi il lavoro.</p>
      </header>
      {open.length > 0 && (
        <section className="section stack">
          <h2>In corso</h2>
          {open.slice(0, 3).map((r) => <RequestCard key={r.id} r={r} />)}
        </section>
      )}
      <section className="section stack">
        <h2>Quando ti serve?</h2>
        <div className="segment" role="group" aria-label="Quando ti serve">
          <button className={urgency === 'immediato' ? 'on' : ''} aria-pressed={urgency === 'immediato'} onClick={() => setUrgency('immediato')}>Adesso</button>
          <button className={urgency === 'domani' ? 'on' : ''} aria-pressed={urgency === 'domani'} onClick={() => setUrgency('domani')}>Domani</button>
        </div>
        <h2>Che problema hai?</h2>
        <label className="search">
          <Icon name="search" size={20} />
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Es. perde il lavandino" aria-label="Descrivi il problema" />
        </label>
        {shown.map((c) => (
          <button key={c} className="card tap cat" onClick={() => go(`nuova/${encodeURIComponent(c)}/${urgency}`)}>
            <strong>{c}</strong>
            {!isActive(c) && <small>{urgency === 'domani' ? 'Nessuno disponibile per domani' : 'Nessuno disponibile adesso'}</small>}
          </button>
        ))}
        {text.trim() && shown.length === 0 && <Empty>Non ho capito che professionista serve. Prova con altre parole.</Empty>}
      </section>
    </>
  )
}
