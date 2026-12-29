import { useState } from 'react'
import { supabase } from '../lib/supabaseClient.js'
import { useAction } from '../lib/hooks.js'
import { ErrorText, Header } from '../components/ui.jsx'

const setRole = (r) => sessionStorage.setItem('lest_role', r)

export default function Login() {
  const [step, setStep] = useState('start') // start | registrati | accedi | password
  const [role, chooseRole] = useState('client')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [notice, setNotice] = useState('')
  const { busy, error, run, setError } = useAction()

  const open = (s, r) => {
    if (r) {
      chooseRole(r)
      setRole(r)
    }
    setError('')
    setNotice('')
    setStep(s)
  }

  const guest = () => run(async () => {
    setRole('client')
    const { error } = await supabase.auth.signInAnonymously()
    if (error) throw new Error("Non siamo riusciti a completare l'accesso. Riprova.")
  })

  const google = () => run(async () => {
    const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: window.location.origin } })
    if (error) throw new Error('Google non risponde. Riprova o usa la tua email.')
  })

  const submit = (e) => {
    e.preventDefault()
    run(async () => {
      if (step === 'registrati') {
        if (password.length < 8) throw new Error('La password deve avere almeno 8 caratteri.')
        const { data, error } = await supabase.auth.signUp({ email: email.trim(), password })
        if (error) throw new Error(/registered/i.test(error.message) ? 'Questa email è già registrata: accedi.' : 'Registrazione non riuscita. Controlla email e password.')
        if (!data.session) setNotice("Ti abbiamo mandato un'email: apri il link per confermare, poi accedi.")
      } else if (step === 'accedi') {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
        if (error) throw new Error('Email o password non corretti.')
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: window.location.origin })
        if (error) throw new Error("Non sono riuscito a mandare l'email. Riprova tra qualche minuto.")
        setNotice('Se questo indirizzo è registrato, riceverai un link per scegliere una nuova password.')
      }
    })
  }

  if (step === 'start') {
    return (
      <div className="welcome">
        <h1 className="logo">LEST</h1>
        <h2>Un'emergenza in casa? Sai quanto paghi prima che inizi il lavoro.</h2>
        <ul className="promise">
          <li>Professionisti con partita IVA e documenti controllati</li>
          <li>Costo dell'uscita chiaro prima di chiamare</li>
          <li>Si lavora solo se approvi il preventivo</li>
        </ul>
        <button className="btn big" onClick={guest} disabled={busy}>{busy ? 'Un attimo…' : 'Mi serve aiuto adesso'}</button>
        <button className="btn ghost" onClick={() => open('registrati', 'client')}>Crea un account cliente</button>
        <ErrorText>{error}</ErrorText>
        <button className="link" onClick={() => open('accedi')}>Ho già un account</button>
        <div className="pro-entry">
          <p>Sei un professionista? Lavori in più nella tua zona, senza commissioni.</p>
          <button className="link" onClick={() => open('registrati', 'pro')}>Iscriviti come professionista</button>
        </div>
      </div>
    )
  }

  const titles = { registrati: role === 'pro' ? 'Iscriviti come professionista' : 'Crea il tuo account', accedi: 'Accedi', password: 'Password dimenticata' }
  return (
    <>
      <Header title={titles[step]} back={() => open(step === 'password' ? 'accedi' : 'start')} />
      <form className="form section" onSubmit={submit}>
        {step !== 'password' && (
          <>
            <button type="button" className="btn ghost" onClick={google} disabled={busy}>Continua con Google</button>
            <p className="or">oppure con la tua email</p>
          </>
        )}
        <label className="field"><span className="label">Email</span>
          <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        {step !== 'password' && (
          <label className="field"><span className="label">Password</span>
            <input type="password" required autoComplete={step === 'accedi' ? 'current-password' : 'new-password'} value={password} onChange={(e) => setPassword(e.target.value)} />
            {step === 'registrati' && <small>Almeno 8 caratteri</small>}</label>
        )}
        <ErrorText>{error}</ErrorText>
        {notice && <p className="good-text" role="status">{notice}</p>}
        <button className="btn" disabled={busy}>{{ registrati: 'Continua', accedi: 'Accedi', password: 'Mandami il link' }[step]}</button>
        {step === 'accedi' && <button type="button" className="link" onClick={() => open('password')}>Password dimenticata?</button>}
      </form>
    </>
  )
}

export function NewPassword({ onDone }) {
  const [password, setPassword] = useState('')
  const { busy, error, run } = useAction()
  return (
    <>
      <Header title="Scegli una nuova password" />
      <form className="form section" onSubmit={(e) => {
        e.preventDefault()
        run(async () => {
          if (password.length < 8) throw new Error('La password deve avere almeno 8 caratteri.')
          const { error } = await supabase.auth.updateUser({ password })
          if (error) throw new Error('Non sono riuscito a salvarla. Chiedi un nuovo link.')
          onDone()
        })
      }}>
        <label className="field"><span className="label">Nuova password</span>
          <input type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} /></label>
        <ErrorText>{error}</ErrorText>
        <button className="btn" disabled={busy}>Salva</button>
      </form>
    </>
  )
}
