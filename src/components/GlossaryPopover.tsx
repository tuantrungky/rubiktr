import { useEffect, useId, useRef, useState } from 'react'
import { GLOSSARY_SORTED } from '../../shared/glossary'

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

/** Nút mở từ điển thuật ngữ ngay trong màn hình học, đóng được bằng Esc. */
export default function GlossaryPopover() {
  const [open, setOpen] = useState(false)
  const panelId = useId()
  const wrapRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)

  const closePopover = (restoreFocus: boolean) => {
    setOpen(false)
    if (restoreFocus) triggerRef.current?.focus()
  }

  useEffect(() => {
    if (!open) return

    // Focus phần tử đầu tiên trong khung khi mở.
    panelRef.current?.querySelector<HTMLElement>(FOCUSABLE_SELECTOR)?.focus()

    const onPointerDown = (event: PointerEvent) => {
      if (!wrapRef.current?.contains(event.target as Node)) setOpen(false)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' || event.code === 'Escape') {
        closePopover(true)
        return
      }
      if (event.key !== 'Tab') return
      const panel = panelRef.current
      if (!panel) return
      const focusable = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
        (el) => el.tabIndex >= 0,
      )
      if (focusable.length === 0) {
        event.preventDefault()
        return
      }
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      const active = document.activeElement
      if (event.shiftKey) {
        if (active === first || !panel.contains(active)) {
          event.preventDefault()
          last.focus()
        }
      } else if (active === last || !panel.contains(active)) {
        event.preventDefault()
        first.focus()
      }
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
        ref={triggerRef}
        type="button"
        className="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => (open ? closePopover(true) : setOpen(true))}
      >
        📖 Từ điển thuật ngữ
      </button>

      {open && (
        <div
          ref={panelRef}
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
              onClick={() => closePopover(true)}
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
