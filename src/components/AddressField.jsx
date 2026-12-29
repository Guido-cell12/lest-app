import { useState } from 'react'
import { currentPlace, searchAddress } from '../lib/geo.js'
import { useAction } from '../lib/hooks.js'
import { ErrorText, Icon } from './ui.jsx'

// L'indirizzo scritto viene cercato e confermato: è quello che decide chi è vicino.
export default function AddressField({ label, value, onChange }) {
  const [text, setText] = useState('')
  const [results, setResults] = useState(null)
  const { busy, error, run, setError } = useAction()

  const search = () =>
    run(async () => {
      if (text.trim().length < 5) throw new Error('Scrivi via, numero e città.')
      const found = await searchAddress(text.trim())
      setResults(found)
      if (!found.length) throw new Error('Indirizzo non trovato. Scrivi via, numero e città.')
    })

  const choose = (place) => {
    setResults(null)
    setError('')
    onChange(place)
  }

  if (value) {
    return (
      <div className="field">
        <span className="label">{label}</span>
        <div className="chosen">
          <Icon name="pin" size={20} />
          <span>{value.address}</span>
          <button type="button" className="link" onClick={() => onChange(null)}>Cambia</button>
        </div>
      </div>
    )
  }

  return (
    <div className="field">
      <label className="label" htmlFor="address">{label}</label>
      <div className="row tight">
        <input id="address" value={text} placeholder="Via, numero, città" autoComplete="street-address" onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); search() } }} />
        <button type="button" className="btn small" onClick={search} disabled={busy}>{busy ? 'Cerco…' : 'Cerca'}</button>
      </div>
      <button type="button" className="link" disabled={busy} onClick={() => run(async () => choose(await currentPlace()))}>Usa la mia posizione</button>
      {results?.length > 0 && (
        <div className="options">
          <p>Qual è il tuo?</p>
          {results.map((p) => (
            <button type="button" key={p.address} onClick={() => choose(p)}>
              {p.address}
              {!p.exact && <small>Numero civico non trovato: la posizione è approssimativa</small>}
            </button>
          ))}
          <small>Dati: OpenStreetMap</small>
        </div>
      )}
      <ErrorText>{error}</ErrorText>
    </div>
  )
}
