import { useState } from 'react'
import { supabase } from './supabaseClient.js'

function BackButton({ onBack }) {
  return (
    <button
      onClick={onBack}
      style={{
        background: 'none',
        border: 'none',
        padding: '4px 0',
        marginBottom: '12px',
        fontSize: '15px',
        fontWeight: 600,
        color: 'inherit',
        cursor: 'pointer',
        fontFamily: 'inherit',
        textAlign: 'left',
      }}
    >
      ← Indietro
    </button>
  )
}

export function ClientData({ user, onSaved, onBack }) {
  const [name, setName] = useState(user.name || '')
  const [saving, setSaving] = useState(false)
  const [msg, setMsg] = useState('')
  const isGuestEmail = !user.email || user.email.endsWith('@lest.local')

  async function handleSave() {
    if (!name.trim()) {
      setMsg('Il nome non può essere vuoto.')
      return
    }
    setSaving(true)
    setMsg('')

    const { error } = await supabase.from('users').update({ name: name.trim() }).eq('id', user.id)

    if (error) {
      console.error('Errore salvataggio dati cliente:', error)
      setMsg('Non sono riuscito a salvare le modifiche. Riprova.')
      setSaving(false)
      return
    }

    onSaved(name.trim())
    setMsg('Salvato!')
    setSaving(false)
  }

  return (
    <section className="section">
      <BackButton onBack={onBack} />
      <h2 className="section-title">I miei dati</h2>

      <label className="form-label" style={{ display: 'block', marginBottom: '12px' }}>
        Nome
        <input
          className="form-input"
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </label>

      {!isGuestEmail && (
        <label className="form-label" style={{ display: 'block', marginBottom: '12px' }}>
          Email
          <input className="form-input" type="email" value={user.email} disabled />
        </label>
      )}

      {msg && (
        <p
          style={msg === 'Salvato!' ? { color: '#065f46' } : undefined}
          className={msg === 'Salvato!' ? '' : 'error-text'}
        >
          {msg}
        </p>
      )}

      <button className="btn-primary" onClick={handleSave} disabled={saving}>
        {saving ? 'Salvo...' : 'Salva'}
      </button>
    </section>
  )
}

export function AboutLest({ onBack }) {
  return (
    <section className="section">
      <BackButton onBack={onBack} />
      <h2 className="section-title">Info su LEST</h2>

      <p style={{ lineHeight: 1.5 }}>
        LEST ti mette in contatto con professionisti disponibili vicino a te quando hai
        un'emergenza in casa: idraulico, elettricista, fabbro e altri mestieri.
      </p>

      <h3 className="section-title" style={{ marginTop: '20px' }}>Come funziona</h3>
      <ol style={{ lineHeight: 1.6, paddingLeft: '20px', margin: 0 }}>
        <li>Scegli di cosa hai bisogno e se è urgente (Immediato) o per domani.</li>
        <li>Descrivi il problema.</li>
        <li>Un professionista della tua zona accetta la richiesta.</li>
        <li>Vi scrivete nella chat dentro l'app.</li>
      </ol>

      <h3 className="section-title" style={{ marginTop: '20px' }}>Professionisti verificati</h3>
      <p style={{ lineHeight: 1.5 }}>
        I professionisti che hanno completato la verifica dei documenti mostrano il segno
        &quot;✓ Verificato&quot;.
      </p>
    </section>
  )
}

const SUPPORT_EMAIL = 'guido.olimpo007@gmail.com'

export function Support({ onBack }) {
  return (
    <section className="section">
      <BackButton onBack={onBack} />
      <h2 className="section-title">Assistenza</h2>

      <p style={{ lineHeight: 1.5 }}>
        Hai un problema con l'app o con una richiesta? Scrivici una email e ti rispondiamo.
      </p>

      <a
        className="btn-primary"
        href={`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent('Assistenza LEST')}`}
        style={{ display: 'block', textAlign: 'center', textDecoration: 'none', marginTop: '16px' }}
      >
        Scrivi all'assistenza
      </a>

      <p style={{ marginTop: '12px', fontSize: '14px', opacity: 0.7 }}>{SUPPORT_EMAIL}</p>
    </section>
  )
}
