import { useMemo, useState, type CSSProperties } from 'react'
import { SOLVED_STATE_STRING } from '../../shared/cubeEngine'
import { WCA_COLORS } from '../cube3d/constants'

const FACE_ORDER = ['U', 'R', 'F', 'D', 'L', 'B'] as const
type FaceLetter = (typeof FACE_ORDER)[number]
type PaletteColor = keyof typeof WCA_COLORS

const FACE_LABELS: Record<FaceLetter, string> = {
  U: 'U (Trên)',
  R: 'R (Phải)',
  F: 'F (Trước)',
  D: 'D (Dưới)',
  L: 'L (Trái)',
  B: 'B (Sau)',
}

const COLOR_NAMES: Record<PaletteColor, string> = {
  U: 'Vàng',
  D: 'Trắng',
  F: 'Xanh lá',
  B: 'Xanh dương',
  R: 'Đỏ',
  L: 'Cam',
}

const PALETTE_ORDER: readonly PaletteColor[] = ['U', 'D', 'L', 'R', 'F', 'B']
const CENTER_INDEX: Record<FaceLetter, number> = {
  U: 4,
  R: 13,
  F: 22,
  D: 31,
  L: 40,
  B: 49,
}
const EMPTY = '.'
const LIMIT_MESSAGE = 'Mỗi màu chỉ có 9 viên'

function isPaletteColor(value: string): value is PaletteColor {
  return value in WCA_COLORS
}

function parseStickers(state: string): (PaletteColor | null)[] {
  const chars = [...state]
  return Array.from({ length: 54 }, (_, index) => {
    const char = chars[index] ?? EMPTY
    return isPaletteColor(char) ? char : null
  })
}

function encodeStickers(stickers: readonly (PaletteColor | null)[]): string {
  return stickers.map((color) => color ?? EMPTY).join('')
}

/** Kiểm tra 6 viên tâm xác định được sơ đồ màu hợp lệ. */
function validateCenters(stickers: readonly (PaletteColor | null)[]): string | null {
  const centers = {} as Record<FaceLetter, PaletteColor | null>
  for (const face of FACE_ORDER) centers[face] = stickers[CENTER_INDEX[face]]
  if (FACE_ORDER.some((face) => centers[face] === null)) {
    return 'Sáu viên tâm phải được tô màu để xác định sơ đồ màu.'
  }
  const oppositePairs: [FaceLetter, FaceLetter][] = [
    ['U', 'D'],
    ['F', 'B'],
    ['L', 'R'],
  ]
  for (const [a, b] of oppositePairs) {
    if (centers[a] === centers[b]) {
      return 'Màu tâm hai mặt đối diện không được trùng nhau (U/D, F/B, L/R). Bé hãy kiểm tra lại nhé.'
    }
  }
  const unique = new Set(FACE_ORDER.map((face) => centers[face]))
  if (unique.size !== 6) {
    return 'Sáu viên tâm phải có 6 màu khác nhau để xác định sơ đồ màu.'
  }
  return null
}

/** Kiểm tra 54 ô màu có 6 viên tâm hợp lệ cho sơ đồ màu hay không. */
export function validateCenterScheme(state: string): string | null {
  return validateCenters(parseStickers(state))
}

export interface FaceletEditorProps {
  /** Trạng thái 54 ký tự (màu WCA U/D/L/R/F/B, '.' = chưa tô). Không bắt buộc. */
  value?: string
  /** Trạng thái ban đầu khi dùng uncontrolled. */
  initialState?: string
  onChange: (state: string) => void
  /** Gọi khi bấm Giải sau khi 6 viên tâm hợp lệ. */
  onSolve?: (state: string) => void
  disabled?: boolean
}

/**
 * Bảng tô màu 54 sticker của 6 mặt (3×3 mỗi mặt).
 * Mỗi màu tối đa 9 viên; dùng công cụ Tẩy để bỏ màu trước khi tô màu khác.
 */
export function FaceletEditor({
  value,
  initialState = SOLVED_STATE_STRING,
  onChange,
  onSolve,
  disabled = false,
}: FaceletEditorProps) {
  const [internalState, setInternalState] = useState<string>(() =>
    encodeStickers(parseStickers(initialState)),
  )
  const [selectedTool, setSelectedTool] = useState<PaletteColor | 'erase'>('U')
  const [message, setMessage] = useState<string | null>(null)

  const currentState = value !== undefined ? encodeStickers(parseStickers(value)) : internalState
  const stickers = useMemo(() => parseStickers(currentState), [currentState])
  const counts = useMemo(() => {
    const result: Record<PaletteColor, number> = { U: 0, D: 0, L: 0, R: 0, F: 0, B: 0 }
    for (const sticker of stickers) {
      if (sticker) result[sticker] += 1
    }
    return result
  }, [stickers])

  const commit = (next: (PaletteColor | null)[]) => {
    const encoded = encodeStickers(next)
    if (value === undefined) setInternalState(encoded)
    onChange(encoded)
  }

  const paintSticker = (index: number) => {
    if (disabled) return
    const current = stickers[index]
    if (selectedTool === 'erase') {
      if (current === null) return
      const next = [...stickers]
      next[index] = null
      commit(next)
      setMessage(null)
      return
    }

    const color = selectedTool
    if (current === color) {
      setMessage(null)
      return
    }
    if (counts[color] >= 9) {
      setMessage(LIMIT_MESSAGE)
      return
    }
    const next = [...stickers]
    next[index] = color
    commit(next)
    setMessage(null)
  }

  const resetSolved = () => {
    if (disabled) return
    commit(parseStickers(SOLVED_STATE_STRING))
    setSelectedTool('U')
    setMessage(null)
  }

  const solve = () => {
    if (disabled) return
    if (stickers.some((sticker) => sticker === null)) {
      setMessage('Bé hãy tô đủ 54 viên màu trước khi giải nhé.')
      return
    }
    const centerError = validateCenterScheme(currentState)
    if (centerError) {
      setMessage(centerError)
      return
    }
    setMessage(null)
    onSolve?.(encodeStickers(stickers))
  }

  return (
    <div className="facelet-editor">
      <div className="facelet-palette" role="group" aria-label="Bảng chọn màu">
        {PALETTE_ORDER.map((color) => {
          const active = selectedTool === color
          return (
            <button
              key={color}
              type="button"
              className={`palette-swatch${active ? ' active' : ''}`}
              aria-label={`Chọn màu ${COLOR_NAMES[color]} ${counts[color]}/9`}
              aria-pressed={active}
              disabled={disabled}
              onClick={() => {
                setSelectedTool(color)
                setMessage(null)
              }}
            >
              <span
                className="palette-color"
                aria-hidden="true"
                style={{ '--swatch': WCA_COLORS[color] } as CSSProperties}
              />
              <span className="palette-name">{COLOR_NAMES[color]}</span>{' '}
              <span className="palette-count">{counts[color]}/9</span>
            </button>
          )
        })}
        <button
          type="button"
          className={`palette-swatch palette-eraser${selectedTool === 'erase' ? ' active' : ''}`}
          aria-label="Tẩy bỏ màu"
          aria-pressed={selectedTool === 'erase'}
          disabled={disabled}
          onClick={() => {
            setSelectedTool('erase')
            setMessage(null)
          }}
        >
          <span className="palette-color palette-color-empty" aria-hidden="true" />
          <span className="palette-name">Tẩy</span>{' '}
          <span className="palette-count">bỏ màu</span>
        </button>
      </div>

      {message && (
        <p className="facelet-message" role="alert">
          {message}
        </p>
      )}

      <div className="facelet-faces">
        {FACE_ORDER.map((face, faceIndex) => (
          <section key={face} className="facelet-face" aria-label={`Mặt ${FACE_LABELS[face]}`}>
            <h3>{FACE_LABELS[face]}</h3>
            <div
              className="facelet-grid"
              role="group"
              aria-label={`Các ô màu mặt ${FACE_LABELS[face]}`}
            >
              {Array.from({ length: 9 }, (_, cell) => {
                const index = faceIndex * 9 + cell
                const color = stickers[index]
                const row = Math.floor(cell / 3) + 1
                const col = (cell % 3) + 1
                const colorLabel = color ? COLOR_NAMES[color] : 'chưa tô'
                const isCenter = cell === 4
                return (
                  <button
                    key={index}
                    type="button"
                    className={`facelet-sticker${isCenter ? ' center' : ''}${color ? '' : ' empty'}`}
                    data-sticker-index={index}
                    data-color={color ?? EMPTY}
                    style={
                      color
                        ? ({ '--sticker-color': WCA_COLORS[color] } as CSSProperties)
                        : undefined
                    }
                    aria-label={`Mặt ${FACE_LABELS[face]}, hàng ${row} cột ${col}${isCenter ? ' (tâm)' : ''}: ${colorLabel}`}
                    disabled={disabled}
                    onClick={() => paintSticker(index)}
                  />
                )
              })}
            </div>
          </section>
        ))}
      </div>

      <div className="facelet-actions">
        <button
          type="button"
          className="button primary"
          disabled={disabled}
          onClick={solve}
        >
          Giải
        </button>
        <button type="button" className="button" disabled={disabled} onClick={resetSolved}>
          Đặt lại
        </button>
      </div>
    </div>
  )
}

export default FaceletEditor
