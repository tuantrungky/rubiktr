import { useMemo, useState, type CSSProperties } from 'react'
import { SOLVED_STATE_STRING } from '../../shared/cubeEngine'
import { WCA_COLORS } from '../cube3d/constants'
import {
  COLOR_NAMES,
  EMPTY,
  FACE_EDITOR_LABELS,
  FACE_ORDER,
  PALETTE_ORDER,
  applyPaintAction,
  countColors,
  encodeStickers,
  parseStickers,
  validateCenterScheme,
  type PaintTool,
} from '../utils/faceletModel'

export { validateCenterScheme }

const LIMIT_MESSAGE = 'Mỗi màu chỉ có 9 viên'

export interface FaceletEditorProps {
  /** Trạng thái 54 ký tự (màu WCA U/D/L/R/F/B, '.' = chưa tô). Không bắt buộc. */
  value?: string
  /** Trạng thái ban đầu khi dùng uncontrolled. */
  initialState?: string
  onChange: (state: string) => void
  /** Gọi khi bấm Giải sau khi 6 viên tâm hợp lệ. */
  onSolve?: (state: string) => void
  disabled?: boolean
  lockCentersDefault?: boolean
  showCenterBadges?: boolean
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
  lockCentersDefault = false,
  showCenterBadges = true,
}: FaceletEditorProps) {
  const [internalState, setInternalState] = useState<string>(() =>
    encodeStickers(parseStickers(initialState)),
  )
  const [selectedTool, setSelectedTool] = useState<PaintTool>('U')
  const [message, setMessage] = useState<string | null>(null)

  const currentState = value !== undefined ? encodeStickers(parseStickers(value)) : internalState
  const stickers = useMemo(() => parseStickers(currentState), [currentState])
  const counts = useMemo(() => countColors(stickers), [stickers])

  const commit = (encoded: string) => {
    if (value === undefined) setInternalState(encoded)
    onChange(encoded)
  }

  const paintSticker = (index: number) => {
    if (disabled) return
    const result = applyPaintAction({
      stickers,
      counts,
      index,
      tool: selectedTool,
      lockCenters: lockCentersDefault,
      limitMessage: LIMIT_MESSAGE,
    })
    setMessage(result.error)
    if (result.changed) commit(result.nextState)
  }

  const resetSolved = () => {
    if (disabled) return
    commit(encodeStickers(parseStickers(SOLVED_STATE_STRING)))
    setSelectedTool('U')
    setMessage(null)
  }

  const solve = () => {
    if (disabled) return
    if (stickers.some((sticker) => sticker === null)) {
      setMessage('Bạn hãy tô đủ 54 viên màu trước khi giải nhé.')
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
          <section key={face} className="facelet-face" aria-label={`Mặt ${FACE_EDITOR_LABELS[face]}`}>
            <h3>{FACE_EDITOR_LABELS[face]}</h3>
            <div
              className="facelet-grid"
              role="group"
              aria-label={`Các ô màu mặt ${FACE_EDITOR_LABELS[face]}`}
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
                    aria-label={`Mặt ${FACE_EDITOR_LABELS[face]}, hàng ${row} cột ${col}${isCenter ? ' (tâm)' : ''}: ${colorLabel}`}
                    disabled={disabled}
                    onClick={() => paintSticker(index)}
                  >
                    {isCenter && showCenterBadges && (
                      <span className="cube-net-center-label" aria-hidden="true">
                        {face}
                      </span>
                    )}
                  </button>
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
          Về Solved
        </button>
      </div>
    </div>
  )
}

export default FaceletEditor
