import { useEffect, useRef, useState } from 'react'
import { call, uploadPhoto } from '../lib/api.js'
import { safetyTip } from '../lib/categories.js'
import { euro, range } from '../lib/format.js'
import { go, useAction } from '../lib/hooks.js'
import AddressField from '../components/AddressField.jsx'
import { ErrorText, Header, Icon, Photos } from '../components/ui.jsx'

export default function NewRequest({ category, urgency: initial, profile, onSent }) {
  const [urgency, setUrgency] = useState(initial === 'domani' ? 'domani' : 'immediato')
  const [description, setDescription] = useState('')
  const [place, setPlace] = useState(null)
  const [details, setDetails] = useState('')
  const [phone, setPhone] = useState(profile.phone || '')
  const [photos, setPhotos] = useState([])
  const [cover, setCover] = useState(null)
  const file = useRef(null)
  const send = useAction()
  const photo = useAction()
  const tip = safetyTip(category)

  useEffect(() => {
    let alive = true
    setCover(null)
    if (place) {
      call('coverage', { p_category: category, p_lat: place.lat, p_lng: place.lng, p_urgency: urgency })
        .then((c) => alive && setCover(c)).catch((e) => alive && send.setError(e.message))
    }
    return () => { alive = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [place, urgency, category])

  const addPhotos = (files) => photo.run(async () => {
    for (const f of [...files].slice(0, 4 - photos.length)) {
      const path = await uploadPhoto(profile.id, f)
      setPhotos((p) => [...p, path])
    }
  })

  const submit = (e) => {
    e.preventDefault()
    send.run(async () => {
      if (!place) throw new Error("Cerca e scegli l'indirizzo dell'intervento.")
      const id = await call('create_request', {
        p_category: category, p_description: description, p_address: [place.address, details.trim()].filter(Boolean).join(' - '), p_zone: place.zone,
        p_lat: place.lat, p_lng: place.lng, p_urgency: urgency, p_phone: phone, p_photos: photos,
      })
      await onSent()
      window.location.replace(`#/lavoro/${id}`)
    })
  }

  const nobody = cover?.pros === 0
  return (
    <>
      <Header title={category} back="" />
      <form className="form section" onSubmit={submit}>
        {tip && <p className="tip"><strong>Intanto:</strong> {tip}</p>}
        <div className="segment" role="group" aria-label="Quando ti serve">
          {[['immediato', 'Adesso'], ['domani', 'Domani']].map(([v, l]) => (
            <button type="button" key={v} className={urgency === v ? 'on' : ''} aria-pressed={urgency === v} onClick={() => setUrgency(v)}>{l}</button>
          ))}
        </div>
        <label className="field"><span className="label">Cosa è successo?</span>
          <textarea required rows="3" maxLength={1000} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Es. perde acqua il tubo sotto il lavandino" />
          <small>Non scrivere qui nome o indirizzo: questo testo lo vedono tutti i professionisti vicini</small></label>
        <div className="field">
          <input ref={file} type="file" accept="image/*" multiple hidden onChange={(e) => { addPhotos(e.target.files); e.target.value = '' }} />
          <Photos paths={photos} />
          {photos.length < 4 && (
            <button type="button" className="btn ghost" onClick={() => file.current.click()} disabled={photo.busy}>
              <Icon name="camera" size={20} /> {photo.busy ? 'Carico…' : photos.length ? "Aggiungi un'altra foto" : 'Aggiungi una foto'}
            </button>
          )}
          <ErrorText>{photo.error}</ErrorText>
        </div>
        <AddressField label="Dove?" value={place} onChange={setPlace} />
        {place && (
          <label className="field"><span className="label">Citofono, scala, piano</span>
            <input value={details} maxLength={80} onChange={(e) => setDetails(e.target.value)} placeholder="Facoltativo" /></label>
        )}
        <label className="field"><span className="label">Telefono</span>
          <input required type="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
          <small>Lo vede solo chi accetta la tua richiesta</small></label>

        {cover?.pros > 0 && (
          <div className="price">
            <p>{cover.pros === 1 ? '1 professionista disponibile' : `${cover.pros} professionisti disponibili`} nella tua zona</p>
            <dl>
              <div><dt>Uscita</dt><dd>{range(cover.call_out_min, cover.call_out_max)}</dd></div>
              <div><dt>Tariffa oraria</dt><dd>{range(cover.hourly_min, cover.hourly_max)}</dd></div>
            </dl>
            <small>Il preventivo lo ricevi sul posto e decidi tu. Se non lo approvi, paghi solo l'uscita{Number(cover.call_out_min) === Number(cover.call_out_max) ? `: ${euro(cover.call_out_min)}` : ''}.</small>
          </div>
        )}
        {nobody && (
          <div className="card warn">
            <strong>{urgency === 'domani' ? 'Nessuno disponibile per domani in questa zona' : 'Nessuno disponibile adesso in questa zona'}</strong>
            <p>Non ti faccio aspettare per niente.{urgency === 'immediato' ? ' Puoi provare per domani.' : ' Riprova più tardi.'}</p>
            {urgency === 'immediato' && <button type="button" className="btn ghost" onClick={() => setUrgency('domani')}>Prova per domani</button>}
          </div>
        )}
        <ErrorText>{send.error}</ErrorText>
        <button className="btn big" disabled={send.busy || photo.busy || nobody}>{send.busy ? 'Invio…' : 'Invia la richiesta'}</button>
        <button type="button" className="link" onClick={() => go('')}>Annulla</button>
      </form>
    </>
  )
}
