import { useState } from 'react'
import type { VisitorEmote } from '../scenes/VisitorModel'

const EMOTES = [
  { id: 'smile', label: '웃기', icon: '😊' },
  { id: 'cry', label: '울기', icon: '😢' },
  { id: 'angry', label: '화내기', icon: '😠' },
  { id: 'wave', label: '손 흔들기', icon: '👋' },
] as const

export function EmotePicker({
  onSelect,
}: {
  onSelect: (emote: VisitorEmote) => void
}) {
  const [open, setOpen] = useState(false)

  return (
    <div
      className="emote-picker"
      onKeyDown={(event) => {
        if (event.key === 'Escape') setOpen(false)
      }}
    >
      {open && (
        <div
          id="emote-options"
          className="emote-options"
          aria-label="표정과 동작"
        >
          {EMOTES.map(({ id, label, icon }) => (
            <button
              className="plaza-button emote-option"
              key={id}
              type="button"
              onClick={() => {
                onSelect(id)
                setOpen(false)
              }}
            >
              <span aria-hidden="true">{icon}</span> {label}
            </button>
          ))}
        </div>
      )}
      <button
        className="plaza-button emote-toggle"
        type="button"
        aria-label="표정과 동작"
        aria-expanded={open}
        aria-controls={open ? 'emote-options' : undefined}
        onClick={() => setOpen(!open)}
      >
        <span aria-hidden="true">🙂</span>
      </button>
    </div>
  )
}
