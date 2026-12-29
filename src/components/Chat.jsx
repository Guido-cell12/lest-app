import { useEffect, useRef, useState } from 'react'
import { call } from '../lib/api.js'
import { useAction, useLive } from '../lib/hooks.js'
import { day, time } from '../lib/format.js'
import { Empty, ErrorText, Header, Icon } from './ui.jsx'

export default function Chat({ request, side }) {
  const other = side === 'pro' ? request.client?.name : request.pro?.name
  const { data, error, reload } = useLive(() => call('get_messages', { p_id: request.id }), ['messages'])
  const [text, setText] = useState('')
  const send = useAction()
  const end = useRef(null)
  const closed = ['completata', 'annullata', 'scaduta', 'in_attesa'].includes(request.status)
  const count = data?.length
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }) }, [count])

  const submit = (e) => {
    e.preventDefault()
    if (!text.trim()) return
    send.run(async () => {
      await call('send_message', { p_id: request.id, p_content: text })
      setText('')
      await reload()
    })
  }

  return (
    <div className="chat">
      <Header title={other || 'Chat'} sub={request.category} back={`lavoro/${request.id}`} />
      <div className="messages" aria-live="polite">
        {data?.length === 0 && <Empty>Nessun messaggio. Per le cose urgenti conviene chiamare.</Empty>}
        {data?.map((m, i) => (
          <div key={m.id} style={{ display: 'contents' }}>
            {(i === 0 || day(data[i - 1].created_at) !== day(m.created_at)) && <span className="day">{day(m.created_at)}</span>}
            <p className={m.mine ? 'bubble mine' : 'bubble'}>{m.content}<time>{time(m.created_at)}</time></p>
          </div>
        ))}
        <div ref={end} />
      </div>
      <ErrorText>{error || send.error}</ErrorText>
      {closed ? <Empty>Questa chat è chiusa.</Empty> : (
        <form className="chat-bar" onSubmit={submit}>
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Scrivi un messaggio" aria-label="Messaggio" maxLength={1000} />
          <button className="round" aria-label="Invia" disabled={send.busy}><Icon name="send" size={20} /></button>
        </form>
      )}
    </div>
  )
}
