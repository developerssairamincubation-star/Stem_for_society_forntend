import type { CSSProperties } from 'react'

/** Off-screen rather than display:none, which some bots detect and skip. */
const hidden: CSSProperties = {
  position: 'absolute',
  left: '-10000px',
  top: 'auto',
  width: '1px',
  height: '1px',
  overflow: 'hidden',
}

/**
 * Spam trap. People never see or reach this field, so it stays empty; form
 * bots fill every input they find. The API accepts a filled one with a 200 and
 * stores nothing.
 */
export function Honeypot({ value, onChange }: { value?: string; onChange?: (value: string) => void }) {
  return (
    <div style={hidden} aria-hidden="true">
      <label>
        Fax number
        <input
          type="text"
          name="faxNumber"
          tabIndex={-1}
          autoComplete="off"
          {...(onChange ? { value: value ?? '', onChange: (e) => onChange(e.target.value) } : { defaultValue: '' })}
        />
      </label>
    </div>
  )
}
