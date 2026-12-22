import { useEffect, useRef, useState } from 'react'
import {
  DEFAULT_LEARN_UI_PREFS,
  LEARN_BUTTON_KEYS,
  type LearnButtonKey,
  type LearnPlacement,
  type LearnUiPrefs,
} from '../../shared/types'

interface ButtonCustomizationModalProps {
  open: boolean
  prefs: LearnUiPrefs
  onChange: (next: LearnUiPrefs) => void
  onResetDefaults: () => void
  onClose: () => void
}

const BUTTON_LABELS: Record<LearnButtonKey, string> = {
  prev: 'Nút Lùi nước',
  next: 'Nút Tiến nước',
  play: 'Nút Phát / Tạm dừng',
  reset: 'Nút Làm lại từ đầu',
  random: 'Nút Ngẫu nhiên',
  faceLabels: 'Hiện chữ trên mặt khối (U D L R F B)',
  speed: 'Chọn tốc độ xoay',
  glossary: 'Từ điển thuật ngữ',
}

export default function ButtonCustomizationModal({
  open,
  prefs,
  onChange,
  onResetDefaults,
  onClose,
}: ButtonCustomizationModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [draft, setDraft] = useState<LearnUiPrefs>(prefs)
  const [lockNotice, setLockNotice] = useState('')

  useEffect(() => {
    if (open) {
      setDraft(prefs)
      setLockNotice('')
    }
  }, [open, prefs])

  useEffect(() => {
    const el = dialogRef.current
    if (!el) return
    if (open && !el.open) {
      el.showModal()
    } else if (!open && el.open) {
      el.close()
    }
    return () => {
      if (el.open) el.close()
    }
  }, [open])

  const updatePanelPlacement = (panelPlacement: LearnPlacement) => {
    setDraft((prev) => ({ ...prev, panelPlacement }))
  }

  const updateNotationPlacement = (notationPlacement: LearnPlacement) => {
    setDraft((prev) => ({ ...prev, notationPlacement }))
  }

  const toggleButton = (key: LearnButtonKey, checked: boolean) => {
    // Anti-lockout: không bao giờ ẩn cùng lúc cả Lùi và Tiến.
    if (key === 'prev' && !checked && !draft.visibleButtons.next) {
      setLockNotice('Không thể ẩn nút Lùi khi nút Tiến đang tắt.')
      return
    }
    if (key === 'next' && !checked && !draft.visibleButtons.prev) {
      setLockNotice('Không thể ẩn nút Tiến khi nút Lùi đang tắt.')
      return
    }
    setLockNotice('')
    setDraft((prev) => ({
      ...prev,
      visibleButtons: {
        ...prev.visibleButtons,
        [key]: checked,
      },
    }))
  }

  const handleSave = () => {
    onChange(draft)
    onClose()
  }

  return (
    <dialog
      ref={dialogRef}
      className="learn-customize-modal"
      aria-labelledby="learn-customize-title"
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
    >
      <h2 id="learn-customize-title">Sắp xếp nút (cho người lớn)</h2>

      <div className="learn-customize-section">
        <p className="learn-customize-label">Vị trí thanh nút điều khiển:</p>
        <div
          className="learn-customize-radio-group"
          role="radiogroup"
          aria-label="Vị trí thanh nút điều khiển"
        >
          <label className="learn-customize-radio">
            <input
              type="radio"
              name="learn-panel-placement"
              value="inside"
              checked={draft.panelPlacement === 'inside'}
              onChange={() => updatePanelPlacement('inside')}
            />
            <span>Hai bên khung khối</span>
          </label>
          <label className="learn-customize-radio">
            <input
              type="radio"
              name="learn-panel-placement"
              value="outside"
              checked={draft.panelPlacement === 'outside'}
              onChange={() => updatePanelPlacement('outside')}
            />
            <span>Ngoài khung (trên/dưới khối)</span>
          </label>
        </div>
      </div>

      <div className="learn-customize-section">
        <p className="learn-customize-label">Vị trí thanh công thức:</p>
        <div
          className="learn-customize-radio-group"
          role="radiogroup"
          aria-label="Vị trí thanh công thức"
        >
          <label className="learn-customize-radio">
            <input
              type="radio"
              name="step-notation-pos"
              value="inside"
              checked={draft.notationPlacement === 'inside'}
              onChange={() => updateNotationPlacement('inside')}
            />
            <span>Trong khung Rubik (ngay trên khối)</span>
          </label>
          <label className="learn-customize-radio">
            <input
              type="radio"
              name="step-notation-pos"
              value="outside"
              checked={draft.notationPlacement === 'outside'}
              onChange={() => updateNotationPlacement('outside')}
            />
            <span>Ngoài khung (phía trên)</span>
          </label>
        </div>
      </div>

      <div className="learn-customize-section">
        <p className="learn-customize-label">Ẩn hoặc hiện từng nút:</p>
        <div className="learn-customize-grid">
          {LEARN_BUTTON_KEYS.map((key) => {
            const isChecked = draft.visibleButtons[key]
            const lockedByAntiLockout =
              (key === 'prev' && isChecked && !draft.visibleButtons.next) ||
              (key === 'next' && isChecked && !draft.visibleButtons.prev)

            return (
              <label key={key} className="learn-customize-toggle">
                <input
                  type="checkbox"
                  checked={isChecked}
                  disabled={lockedByAntiLockout}
                  onChange={(e) => toggleButton(key, e.target.checked)}
                />
                <span>
                  {BUTTON_LABELS[key]}
                  {lockedByAntiLockout ? ' (đang khoá để tránh kẹt)' : ''}
                </span>
              </label>
            )
          })}
        </div>
        {lockNotice && (
          <p className="learn-customize-note" role="status">
            {lockNotice}
          </p>
        )}
        <p className="learn-customize-note">
          An toàn: luôn giữ lại ít nhất nút Lùi hoặc nút Tiến để bạn không bị kẹt.
        </p>
      </div>

      <div className="learn-customize-actions">
        <button
          type="button"
          className="button"
          onClick={() => {
            onResetDefaults()
            setDraft(DEFAULT_LEARN_UI_PREFS)
            setLockNotice('')
          }}
        >
          Mặc định
        </button>
        <button type="button" className="button" onClick={onClose}>
          Huỷ
        </button>
        <button type="button" className="button primary" onClick={handleSave}>
          Lưu
        </button>
      </div>
    </dialog>
  )
}
