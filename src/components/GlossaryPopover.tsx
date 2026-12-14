import { useEffect, useId, useRef, useState } from 'react'
import { GLOSSARY_SORTED } from '../../shared/glossary'

/** Nút mở từ điển thuật ngữ ngay trong màn hình học, đóng được bằng Esc. */
export default function GlossaryPopover() {
  const [open, setOpen] = useState(false)
  const panelId = useId()
  const wrapRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return

    const onPointerDown = (event: PointerEvent) => {
      if (!wrapRef.current?.contains(event.target as Node)) setOpen(false)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code === 'Escape') setOpen(false)
    }

    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  return (
    <div className="glossary-wrap" ref={wrapRef}>
      <button
        type="button"
        className="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
      >
        📖 Từ điển thuật ngữ
      </button>

      {open && (
        <div
          id={panelId}
          className="glossary-panel"
          role="dialog"
          aria-label="Từ điển thuật ngữ Rubik"
        >
          <div className="glossary-head">
            <h3>Từ điển nhanh</h3>
            <button
              type="button"
              className="button small"
              onClick={() => setOpen(false)}
              aria-label="Đóng từ điển"
            >
              Đóng
            </button>
          </div>
          <ul className="glossary-list">
            {GLOSSARY_SORTED.map((entry) => (
              <li key={entry.term}>
                <strong>{entry.term}</strong>
                {entry.english && <span className="glossary-english"> ({entry.english})</span>}
                <p>{entry.short}</p>
                <p className="muted">{entry.definition}</p>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
