import { useEffect, useRef, useState } from 'react'
import {
  DEFAULT_KEYMAP,
  FACE_KEY_NAMES,
  FACE_KEY_ORDER,
  keyForFace,
  makeKeyMap,
  type FaceKey,
  type KeyMap,
} from './FacePad'

export interface KeyMapEditorProps {
  keymap: KeyMap
  onChange: (next: KeyMap) => void
  disabled?: boolean
}

const KEY_PATTERN = /^[a-z0-9]$/

/** Bảng cài đặt gán phím xoay cho 6 mặt (mặc định WASDFX). */
export default function KeyMapEditor({ keymap, onChange, disabled = false }: KeyMapEditorProps) {
  const [editingFace, setEditingFace] = useState<FaceKey | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const editingRef = useRef<FaceKey | null>(null)
  editingRef.current = editingFace

  useEffect(() => {
    if (!editingFace) return

    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target
      if (target instanceof HTMLElement) {
        const tag = target.tagName
        if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || target.isContentEditable) {
          return
        }
      }
      if (event.metaKey || event.ctrlKey || event.altKey) return
      if (event.repeat) {
        event.preventDefault()
        event.stopImmediatePropagation()
        return
      }

      event.preventDefault()
      event.stopImmediatePropagation()

      if (event.key === 'Escape') {
        setEditingFace(null)
        setMessage(null)
        return
      }

      if (event.key.length !== 1) return
      const letter = event.key.toLowerCase()
      if (!KEY_PATTERN.test(letter)) {
        setMessage('Chỉ dùng chữ cái a–z hoặc chữ số 0–9 cho phím tắt.')
        return
      }

      const face = editingFace
      const duplicate = FACE_KEY_ORDER.find(
        (candidate) => candidate !== face && keyForFace(keymap, candidate) === letter,
      )
      if (duplicate) {
        setMessage(
          `Phím ${letter.toUpperCase()} đã được dùng cho mặt ${FACE_KEY_NAMES[duplicate]}. Bé chọn phím khác nhé.`,
        )
        return
      }

      onChange(makeKeyMap({ ...keymap, [face]: letter }))
      setEditingFace(null)
      setMessage(null)
    }

    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [editingFace, keymap, onChange])

  const startEditing = (face: FaceKey) => {
    if (disabled) return
    setEditingFace(face)
    setMessage(null)
  }

  const resetDefaults = () => {
    if (disabled) return
    onChange(makeKeyMap({ ...DEFAULT_KEYMAP }))
    setEditingFace(null)
    setMessage(null)
  }

  return (
    <section className="keymap-editor" aria-labelledby="keymap-title" aria-busy={false}>
      <h3 id="keymap-title">Phím tắt xoay mặt</h3>
      <p className="muted">
        Chọn phím cho từng mặt. Bấm phím thường để xoay theo chiều kim đồng hồ, giữ Shift để
        xoay ngược.
      </p>
      <ul className="keymap-list">
        {FACE_KEY_ORDER.map((face) => {
          const isEditing = editingFace === face
          const key = keyForFace(keymap, face).toUpperCase()
          return (
            <li key={face} className="keymap-row">
              <span className="keymap-face">{FACE_KEY_NAMES[face]}</span>
              <button
                type="button"
                className={`button keymap-key${isEditing ? ' active' : ''}`}
                disabled={disabled}
                aria-label={
                  isEditing
                    ? `Đang chờ phím cho mặt ${FACE_KEY_NAMES[face]}, nhấn phím...`
                    : `Phím cho mặt ${FACE_KEY_NAMES[face]}: ${key}. Bấm để đổi phím`
                }
                aria-pressed={isEditing}
                onClick={() => startEditing(face)}
              >
                {isEditing ? 'nhấn phím...' : key}
              </button>
            </li>
          )
        })}
      </ul>
      <div className="keymap-actions">
        <button type="button" className="button" disabled={disabled} onClick={resetDefaults}>
          Đặt lại mặc định
        </button>
      </div>
      {message && (
        <p className="keymap-message" role="alert">
          {message}
        </p>
      )}
    </section>
  )
}
