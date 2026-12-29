export function euro(n) {
  if (n == null) return ''
  const v = Number(n)
  return new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR', minimumFractionDigits: Number.isInteger(v) ? 0 : 2 }).format(v)
}

export function range(min, max) {
  return Number(min) === Number(max) ? euro(min) : `da ${euro(min)} a ${euro(max)}`
}

export function parseEuro(text) {
  let t = String(text).replace(/[^\d.,]/g, '')
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.')
  else if (/^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '')
  return t === '' || Number.isNaN(Number(t)) ? null : Number(t)
}

export function time(d) {
  return new Date(d).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })
}

export function day(d) {
  const date = new Date(d)
  const start = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime()
  const diff = Math.round((start(date) - start(new Date())) / 86400000)
  if (diff === 0) return 'oggi'
  if (diff === 1) return 'domani'
  if (diff === -1) return 'ieri'
  return date.toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' })
}

export const when = (d) => `${day(d)} alle ${time(d)}`

export function minutesLeft(d) {
  return Math.max(0, Math.ceil((new Date(d) - Date.now()) / 60000))
}

export const OPEN = ['in_attesa', 'accettata', 'in_viaggio', 'arrivato', 'in_corso', 'finito', 'contestata']

export function statusLabel(r, side) {
  const pending = r.quotes?.some((q) => q.status === 'in_attesa')
  switch (r.status) {
    case 'in_attesa': return 'Cerco un professionista'
    case 'accettata': return 'Accettata'
    case 'in_viaggio': return 'In viaggio'
    case 'arrivato': return pending ? (side === 'pro' ? 'Preventivo inviato' : 'Preventivo da leggere') : 'Arrivato'
    case 'in_corso': return pending ? (side === 'pro' ? 'Nuovo preventivo inviato' : 'Preventivo da leggere') : 'Lavoro in corso'
    case 'finito': return side === 'pro' ? 'In attesa di conferma' : 'Da confermare'
    case 'completata': return 'Completata'
    case 'annullata': return 'Annullata'
    case 'scaduta': return 'Nessuno disponibile'
    case 'contestata': return 'Problema segnalato'
    default: return r.status
  }
}

export function statusTone(r) {
  if (['completata'].includes(r.status)) return 'good'
  if (['annullata', 'scaduta'].includes(r.status)) return 'off'
  if (['contestata'].includes(r.status)) return 'bad'
  return 'live'
}
