import { useEffect, useRef, useState } from 'react'
import { call, uploadDocument } from '../lib/api.js'
import { CATEGORIES, categoryKey, mergeCategories, normalizeCategory } from '../lib/categories.js'
import { parseEuro } from '../lib/format.js'
import { go, useAction } from '../lib/hooks.js'
import AddressField from '../components/AddressField.jsx'
import CategoryInput from '../components/CategoryInput.jsx'
import { ErrorText, Header } from '../components/ui.jsx'

const it = (n) => (n == null ? '' : String(n).replace('.', ','))

export function ProProfile({ profile, setProfile }) {
  const [f, setF] = useState({ name: profile.name, phone: profile.phone || '', category: profile.category || '', radius: String(profile.service_radius_km), fee: it(profile.call_out_fee), rate: it(profile.hourly_rate) })
  const [place, setPlace] = useState(profile.latitude != null ? { address: profile.base_address || 'Posizione salvata', lat: profile.latitude, lng: profile.longitude } : null)
  const [known, setKnown] = useState(CATEGORIES)
  const [done, setDone] = useState(false)
  const { busy, error, run } = useAction()
  useEffect(() => { call('known_categories').then((k) => setKnown(mergeCategories(CATEGORIES, k))).catch(() => {}) }, [])
  const set = (k) => (v) => { setDone(false); setF((x) => ({ ...x, [k]: v?.target ? v.target.value : v })) }
  const recheck = profile.verification_status === 'verificato' && (f.name.trim() !== profile.name || categoryKey(f.category) !== categoryKey(profile.category))

  const submit = (e) => {
    e.preventDefault()
    run(async () => {
      if (!place) throw new Error("Cerca e scegli l'indirizzo da cui parti.")
      setProfile(await call('save_pro_profile', {
        p_name: f.name, p_phone: f.phone, p_category: normalizeCategory(f.category, known), p_base_address: place.address, p_lat: place.lat, p_lng: place.lng,
        p_radius: parseInt(f.radius, 10) || 0, p_call_out: parseEuro(f.fee), p_hourly: parseEuro(f.rate),
      }))
      setDone(true)
    })
  }

  return (
    <>
      <Header title="Tariffe, zona e dati" back="profilo" />
      <form className="form section" onSubmit={submit}>
        <h2>Tariffe</h2>
        <p className="muted">Le vede il cliente prima di chiamare. Quando accetti un lavoro restano bloccate per quel lavoro.</p>
        <div className="row">
          <label className="field"><span className="label">Uscita (euro)</span><input required inputMode="decimal" value={f.fee} onChange={set('fee')} /></label>
          <label className="field"><span className="label">All'ora (euro)</span><input required inputMode="decimal" value={f.rate} onChange={set('rate')} /></label>
        </div>
        <small>IVA compresa. L'uscita ti spetta anche se il preventivo non viene approvato.</small>
        <h2>Zona</h2>
        <AddressField label="Da dove parti di solito?" value={place} onChange={(p) => { setDone(false); setPlace(p) }} />
        <label className="field"><span className="label">Fino a quanti km ti sposti?</span><input required type="number" min="1" max="200" value={f.radius} onChange={set('radius')} /></label>
        <h2>Dati</h2>
        <label className="field"><span className="label">Nome e cognome, o nome della ditta</span><input required value={f.name} onChange={set('name')} /></label>
        <label className="field"><span className="label">Telefono</span><input required type="tel" value={f.phone} onChange={set('phone')} /></label>
        <div className="field"><span className="label">Mestiere</span><CategoryInput value={f.category} onChange={set('category')} options={known} /></div>
        {recheck && <p className="tip">Se cambi nome o mestiere dobbiamo ricontrollare i documenti: fino ad allora non ricevi lavori.</p>}
        <ErrorText>{error}</ErrorText>
        {done && <p className="good-text">Salvato.</p>}
        <button className="btn" disabled={busy}>Salva</button>
      </form>
    </>
  )
}

export function Verification({ profile, setProfile }) {
  const [vat, setVat] = useState(profile.vat_number || '')
  const [doc, setDoc] = useState(null)
  const input = useRef(null)
  const { busy, error, run } = useAction()
  const v = profile.verification_status

  if (v === 'verificato' || v === 'in_attesa') {
    return (
      <>
        <Header title="Verifica" back="profilo" />
        <section className="section stack">
          <div className="card soft">
            <strong>{v === 'verificato' ? 'Profilo verificato' : 'Stiamo controllando i documenti'}</strong>
            <p>{v === 'verificato' ? 'I clienti vedono il segno "Verificato" accanto al tuo nome.' : 'Ti avvisiamo appena è fatto.'}</p>
            {profile.verification_note && <p>{profile.verification_note}</p>}
          </div>
          <button className="btn ghost" onClick={() => go('')}>Torna alle richieste</button>
        </section>
      </>
    )
  }
  return (
    <>
      <Header title="Verifica" back="profilo" />
      <form className="form section" onSubmit={(e) => {
        e.preventDefault()
        run(async () => {
          if (vat.replace(/\D/g, '').length !== 11) throw new Error('La partita IVA ha 11 cifre.')
          if (!doc) throw new Error('Scegli il documento da caricare.')
          const path = await uploadDocument(profile.id, doc)
          setProfile(await call('submit_verification', { p_vat: vat, p_doc_path: path }))
        })
      }}>
        {v === 'rifiutato' && <p className="tip"><strong>Da rivedere:</strong> {profile.verification_note}</p>}
        <p>I clienti fanno entrare in casa una persona che non conoscono. La verifica serve a te quanto a loro: chi non è in regola non ti fa concorrenza qui.</p>
        <label className="field"><span className="label">Partita IVA</span><input required inputMode="numeric" value={vat} onChange={(e) => setVat(e.target.value)} /></label>
        <div className="field"><span className="label">Visura camerale o documento che mostra attività e abilitazioni</span>
          <input ref={input} type="file" hidden accept="application/pdf,image/jpeg,image/png,image/webp" onChange={(e) => setDoc(e.target.files[0] || null)} />
          <button type="button" className="btn ghost" onClick={() => input.current.click()}>{doc ? doc.name : 'Scegli il file (PDF o foto)'}</button>
          <small>Lo vede solo chi fa i controlli per LEST</small></div>
        <ErrorText>{error}</ErrorText>
        <button className="btn" disabled={busy}>{busy ? 'Invio…' : 'Invia per il controllo'}</button>
      </form>
    </>
  )
}
