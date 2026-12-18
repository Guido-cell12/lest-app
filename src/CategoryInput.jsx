import { useState } from 'react'
import { categoryKey } from './categories.js'

// Campo "mestiere" con lista di suggerimenti che compare mentre si scrive.
// Si può scegliere un suggerimento oppure scrivere un mestiere nuovo.
function CategoryInput({ value, onChange, options, placeholder, required }) {
  const [open, setOpen] = useState(false)

  const typed = categoryKey(value || '')
  const filtered = options
    .filter((opt) => !typed || categoryKey(opt).includes(typed))
    .slice(0, 8)

  return (
    <div style={{ position: 'relative' }}>
      <input
        className="form-input"
        type="text"
        autoComplete="off"
        placeholder={placeholder}
        value={value}
        required={required}
        onChange={(e) => {
          onChange(e.target.value)
          setOpen(true)
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
      />
      {open && filtered.length > 0 && (
        <ul
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: '100%',
            zIndex: 20,
            margin: 0,
            padding: 0,
            listStyle: 'none',
            background: '#fff',
            border: '1px solid #d1d5db',
            borderRadius: '8px',
            maxHeight: '220px',
            overflowY: 'auto',
            boxShadow: '0 4px 12px rgba(0,0,0,0.12)',
          }}
        >
          {filtered.map((opt) => (
            <li
              key={opt}
              onMouseDown={(e) => {
                e.preventDefault()
                onChange(opt)
                setOpen(false)
              }}
              onTouchStart={(e) => {
                e.preventDefault()
                onChange(opt)
                setOpen(false)
              }}
              style={{ padding: '10px 12px', cursor: 'pointer', color: '#111827' }}
            >
              {opt}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export default CategoryInput
