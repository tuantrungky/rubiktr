import { useEffect, useRef } from 'react'
import {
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
  prev: 'Nút Lùi bước',
  next: 'Nút Tiến bước',
  play: 'Nút Phát / Tạm dừng',
  reset: 'Nút Đặt lại',
  random: 'Nút Ngẫu nhiên',
  faceLabels: 'Công tắc nhãn mặt U D L R F B',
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

  useEffect(() => {
    const el = dialogRef.current
    if (!el) return
    if (open && !el.open) {
      el.showModal()
    } else if (!open && el.open) {
      el.close()
    }
  }, [open])

  if (!open) return null

  const updatePanelPlacement = (panelPlacement: LearnPlacement) => {
    onChange({ ...prefs, panelPlacement })
  }

  const updateNotationPlacement = (notationPlacement: LearnPlacement) => {
    onChange({ ...prefs, notationPlacement })
  }

  const toggleButton = (key: LearnButtonKey, checked: boolean) => {
    // Anti-lockout: không bao giờ ẩn cùng lúc cả Lùi và Tiến.
    if (key === 'prev' && !checked && !prefs.visibleButtons.next) return
    if (key === 'next' && !checked && !prefs.visibleButtons.prev) return

    onChange({
      ...prefs,
      visibleButtons: {
        ...prefs.visibleButtons,
        [key]: checked,
      },
    })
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
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose()
      }}
    >
      <h2 id="learn-customize-title">Tuỳ chỉnh nút màn Học</h2>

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
              checked={prefs.panelPlacement === 'inside'}
              onChange={() => updatePanelPlacement('inside')}
            />
            <span>Hai bên khung khối</span>
          </label>
          <label className="learn-customize-radio">
            <input
              type="radio"
              name="learn-panel-placement"
              value="outside"
              checked={prefs.panelPlacement === 'outside'}
              onChange={() => updatePanelPlacement('outside')}
            />
            <span>Ngoài khung (trên/dưới khối)</span>
          </label>
        </div>
      </div>

      <div className="learn-customize-section">
        <p className="learn-customize-label">Vị trí thanh công thức bước:</p>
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
              checked={prefs.notationPlacement === 'inside'}
              onChange={() => updateNotationPlacement('inside')}
            />
            <span>Trong khung Rubik (ngay trên khối)</span>
          </label>
          <label className="learn-customize-radio">
            <input
              type="radio"
              name="step-notation-pos"
              value="outside"
              checked={prefs.notationPlacement === 'outside'}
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
            const isChecked = prefs.visibleButtons[key]
            const lockedByAntiLockout =
              (key === 'prev' && isChecked && !prefs.visibleButtons.next) ||
              (key === 'next' && isChecked && !prefs.visibleButtons.prev)

            return (
              <label key={key} className="learn-customize-toggle">
                <input
                  type="checkbox"
                  checked={isChecked}
                  disabled={lockedByAntiLockout}
                  onChange={(e) => toggleButton(key, e.target.checked)}
                />
                <span>{BUTTON_LABELS[key]}</span>
              </label>
            )
          })}
        </div>
        <p className="learn-customize-note">
          An toàn: luôn giữ lại ít nhất nút Lùi hoặc nút Tiến để bé không bị kẹt.
        </p>
      </div>

      <div className="learn-customize-actions">
        <button type="button" className="button" onClick={onResetDefaults}>
          Mặc định
        </button>
        <button type="button" className="button primary" onClick={onClose}>
          Đóng
        </button>
      </div>
    </dialog>
  )
}
