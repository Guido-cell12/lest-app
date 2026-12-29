import { useEffect, useState } from 'react'
import { call } from '../lib/api.js'
import { CATEGORIES, mergeCategories, normalizeCategory } from '../lib/categories.js'
import { useAction } from '../lib/hooks.js'
import AddressField from '../components/AddressField.jsx'
import CategoryInput from '../components/CategoryInput.jsx'
import { ErrorText, Header } from '../components/ui.jsx'

export default function CompleteProfile({ user, onDone, onLogout }) {
  const [role, setRole] = useState(sessionStorage.getItem('lest_role') || (user.is_anonymous ? 'client' : null))
  const [name, setName] = useState(user.user_metadata?.full_name || '')
  const [phone, setPhone] = useState('')
  const [category, setCategory] = useState('')
  const [place, setPlace] = useState(null)
  const [known, setKnown] = useState(CATEGORIES)
  const { busy, error, run } = useAction()
  const pro = role === 'pro'
  useEffect(() => { if (pro) call('known_categories').then((k) => setKnown(mergeCategories(CATEGORIES, k))).catch(() => {}) }, [pro])

  if (!role) {
    return (
      <>
        <Header title="Come vuoi usare LEST?" />
        <section className="section form">
          <button className="btn" onClick={() => setRole('client')}>Cerco un professionista</button>
          <button className="btn ghost" onClick={() => setRole('pro')}>Sono un professionista</button>
          <button className="link" onClick={onLogout}>Esci</button>
        </section>
      </>
    )
  }

  const submit = (e) => {
    e.preventDefault()
    run(async () => {
      if (pro && !place) throw new Error("Cerca e scegli l'indirizzo da cui parti.")
      const profile = await call('create_profile', {
        p_type: role, p_name: name, p_phone: phone || null,
        ...(pro && { p_category: normalizeCategory(category, known), p_base_address: place.address, p_lat: place.lat, p_lng: place.lng }),
      })
      sessionStorage.removeItem('lest_role')
      onDone(profile)
    })
  }

  return (
    <>
      <Header title={pro ? 'Il tuo profilo di lavoro' : 'Come ti chiami?'} sub={pro ? 'Bastano due minuti. Tariffe e documenti li aggiungi dopo.' : 'Serve al professionista per trovarti.'} />
      <form className="form section" onSubmit={submit}>
        <label className="field"><span className="label">{pro ? 'Nome e cognome, o nome della ditta' : 'Nome e cognome'}</span>
          <input required autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} /></label>
        <label className="field"><span className="label">Telefono</span>
          <input required type="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
          <small>{pro ? 'Lo vede solo il cliente di cui accetti il lavoro' : 'Lo vede solo chi accetta la tua richiesta'}</small></label>
        {pro && (
          <>
            <div className="field"><span className="label">Che lavoro fai?</span><CategoryInput value={category} onChange={setCategory} options={known} /></div>
            <AddressField label="Da dove parti di solito?" value={place} onChange={setPlace} />
          </>
        )}
        <ErrorText>{error}</ErrorText>
        <button className="btn" disabled={busy}>Continua</button>
        <button type="button" className="link" onClick={onLogout}>Esci</button>
      </form>
    </>
  )
}
