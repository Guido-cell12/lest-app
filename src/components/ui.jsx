import { useEffect, useState } from 'react'
import { signedUrls } from '../lib/api.js'
import { go } from '../lib/hooks.js'
import { statusLabel, statusTone } from '../lib/format.js'

const PATHS = {
  back: 'M15 18l-6-6 6-6',
  home: 'M3 10l9-7 9 7v10a2 2 0 01-2 2H5a2 2 0 01-2-2zM9 22v-9h6v9',
  list: 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01',
  user: 'M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2M12 11a4 4 0 100-8 4 4 0 000 8z',
  phone: 'M22 16.9v3a2 2 0 01-2.2 2 19.8 19.8 0 01-8.6-3.1 19.5 19.5 0 01-6-6A19.8 19.8 0 012.1 4.2 2 2 0 014.1 2h3a2 2 0 012 1.7c.1 1 .4 1.9.7 2.8a2 2 0 01-.5 2.1L8.1 9.9a16 16 0 006 6l1.3-1.3a2 2 0 012.1-.4c.9.3 1.8.6 2.8.7a2 2 0 011.7 2z',
  chat: 'M21 11.5a8.4 8.4 0 01-9 8.4 9 9 0 01-3.8-.9L3 21l1.9-5.2A8.4 8.4 0 1121 11.5z',
  search: 'M11 19a8 8 0 100-16 8 8 0 000 16zM21 21l-4.3-4.3',
  camera: 'M23 19a2 2 0 01-2 2H3a2 2 0 01-2-2V8a2 2 0 012-2h4l2-3h6l2 3h4a2 2 0 012 2zM12 17a4 4 0 100-8 4 4 0 000 8z',
  pin: 'M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0118 0zM12 13a3 3 0 100-6 3 3 0 000 6z',
  send: 'M22 2L11 13M22 2l-7 20-4-9-9-4z',
  check: 'M20 6L9 17l-5-5',
  shield: 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10zM8.5 12l2.5 2.5 4.5-5',
}

export function Icon({ name, size = 22 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  )
}

export function Header({ title, sub, back }) {
  return (
    <header className="header">
      {back !== undefined && (
        <button className="icon-btn" onClick={() => (typeof back === 'function' ? back() : go(back))} aria-label="Indietro">
          <Icon name="back" />
        </button>
      )}
      <div>
        <h1>{title}</h1>
        {sub && <p>{sub}</p>}
      </div>
    </header>
  )
}

export function Nav({ items, active }) {
  return (
    <nav className="nav" aria-label="Menu principale">
      {items.map((i) => (
        <button key={i.path} className={active === i.path ? 'active' : ''} aria-current={active === i.path ? 'page' : undefined} onClick={() => go(i.path)}>
          <span className="nav-icon">
            <Icon name={i.icon} />
            {i.badge > 0 && <b className="dot">{i.badge}</b>}
          </span>
          {i.label}
        </button>
      ))}
    </nav>
  )
}

export function ErrorText({ children }) {
  return children ? <p className="error" role="alert">{children}</p> : null
}

export function Empty({ children }) {
  return <p className="empty">{children}</p>
}

export function Status({ r, side }) {
  return <span className={`status ${statusTone(r)}`}>{statusLabel(r, side)}</span>
}

export function Stars({ value }) {
  return (
    <span className="stars" aria-label={`${String(value).replace('.', ',')} stelle su 5`}>
      ★ {String(Number(value).toFixed(1)).replace('.', ',')}
    </span>
  )
}

export function Verified({ ok }) {
  return ok ? (
    <span className="verified">
      <Icon name="shield" size={16} /> Verificato
    </span>
  ) : (
    <span className="unverified">Non verificato</span>
  )
}

export function Photos({ paths, bucket = 'request-photos' }) {
  const [urls, setUrls] = useState([])
  const key = (paths || []).join()
  useEffect(() => {
    let alive = true
    signedUrls(bucket, key ? key.split(',') : []).then((u) => alive && setUrls(u))
    return () => {
      alive = false
    }
  }, [key, bucket])
  if (!urls.length) return null
  return (
    <div className="photos">
      {urls.map((u, i) => (
        <a key={i} href={u} target="_blank" rel="noreferrer">
          <img src={u} alt={`Foto ${i + 1} del problema`} />
        </a>
      ))}
    </div>
  )
}

// Pulsante che chiede conferma, con un motivo scritto se serve.
export function Confirm({ label, question, yes, onYes, reason, busy, className = 'btn ghost' }) {
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  if (!open) return <button type="button" className={className} onClick={() => setOpen(true)}>{label}</button>
  return (
    <div className="confirm">
      <p>{question}</p>
      {reason && <textarea rows="3" value={text} onChange={(e) => setText(e.target.value)} placeholder={reason} aria-label={reason} />}
      <div className="row">
        <button type="button" className="btn ghost" onClick={() => setOpen(false)}>Indietro</button>
        <button type="button" className="btn danger" disabled={busy} onClick={async () => { await onYes(text); setOpen(false) }}>{yes}</button>
      </div>
    </div>
  )
}
