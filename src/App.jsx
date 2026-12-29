import { useCallback, useEffect, useState } from 'react'
import { supabase } from './lib/supabaseClient.js'
import { call } from './lib/api.js'
import { go, useRoute } from './lib/hooks.js'
import { disablePush, enablePush, getPushState } from './lib/push.js'
import Login, { NewPassword } from './auth/Login.jsx'
import CompleteProfile from './auth/CompleteProfile.jsx'
import ClientApp from './client/ClientApp.jsx'
import ProApp from './pro/ProApp.jsx'
import Admin from './admin/Admin.jsx'
import { ErrorText } from './components/ui.jsx'

export default function App() {
  const [session, setSession] = useState(undefined) // undefined = sto ancora controllando
  const [profile, setProfile] = useState(undefined)
  const [error, setError] = useState('')
  const [recovery, setRecovery] = useState(false)
  const route = useRoute()
  const userId = session?.user?.id

  useEffect(() => {
    localStorage.removeItem('lest_guest_user') // vecchio accesso ospite, non più usato
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s)
      if (event === 'PASSWORD_RECOVERY') setRecovery(true)
    })
    const onMessage = (e) => e.data?.url && (window.location.hash = e.data.url.replace(/^\//, ''))
    navigator.serviceWorker?.addEventListener('message', onMessage)
    return () => {
      data.subscription.unsubscribe()
      navigator.serviceWorker?.removeEventListener('message', onMessage)
    }
  }, [])

  const loadProfile = useCallback(async () => {
    setError('')
    try {
      setProfile(await call('my_profile'))
    } catch (e) {
      setError(e.message)
    }
  }, [])

  useEffect(() => {
    setProfile(undefined)
    if (!userId) return
    loadProfile()
    // Se gli avvisi sono già attivi qui, li collega a chi ha appena fatto l'accesso.
    getPushState().then((s) => s === 'active' && enablePush()).catch(() => {})
  }, [userId, loadProfile])

  const logout = useCallback(async () => {
    try {
      await disablePush()
    } catch {
      // l'uscita deve funzionare comunque
    }
    await supabase.auth.signOut({ scope: 'local' })
    go('')
  }, [])

  let screen
  if (session === undefined) screen = <Splash />
  else if (recovery && session) screen = <NewPassword onDone={() => setRecovery(false)} />
  else if (!session) screen = <Login />
  else if (error) screen = <Splash error={error} retry={loadProfile} logout={logout} />
  else if (profile === undefined) screen = <Splash />
  else if (profile === null) screen = <CompleteProfile user={session.user} onDone={setProfile} onLogout={logout} />
  else if (route[0] === 'controllo' && profile.is_admin) screen = <Admin />
  else {
    const Side = profile.type === 'pro' ? ProApp : ClientApp
    screen = <Side profile={profile} setProfile={setProfile} reloadProfile={loadProfile} route={route} onLogout={logout} />
  }
  return <div className="shell">{screen}</div>
}

function Splash({ error, retry, logout }) {
  return (
    <div className="center">
      <h1 className="logo">LEST</h1>
      {error && (
        <>
          <ErrorText>{error}</ErrorText>
          <button className="btn" onClick={retry}>Riprova</button>
          <button className="link" onClick={logout}>Esci</button>
        </>
      )}
    </div>
  )
}
