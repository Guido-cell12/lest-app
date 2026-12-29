import { useState } from 'react'
import { categoryKey } from '../lib/categories.js'

// Suggerimenti mentre si scrive; si può anche scrivere un mestiere nuovo.
export default function CategoryInput({ value, onChange, options }) {
  const [open, setOpen] = useState(false)
  const typed = categoryKey(value)
  const list = options.filter((o) => !typed || categoryKey(o).includes(typed)).slice(0, 8)
  return (
    <div className="suggest">
      <input value={value} autoComplete="off" placeholder="Es. Idraulico" required
        onChange={(e) => { onChange(e.target.value); setOpen(true) }} onFocus={() => setOpen(true)} onBlur={() => setOpen(false)} />
      {open && list.length > 0 && (
        <ul>
          {list.map((o) => (
            <li key={o} onPointerDown={(e) => e.preventDefault()} onClick={() => { onChange(o); setOpen(false) }}>{o}</li>
          ))}
        </ul>
      )}
    </div>
  )
}
