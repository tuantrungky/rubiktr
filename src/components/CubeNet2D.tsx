import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react'
import { SOLVED_STATE_STRING } from '../../shared/cubeEngine'
import { WCA_COLORS } from '../cube3d/constants'
import { useMediaQuery } from '../hooks/useMediaQuery'

export type NetFace = 'U' | 'R' | 'F' | 'D' | 'L' | 'B'
type PaletteColor = keyof typeof WCA_COLORS

const FACE_BASE_INDEX: Record<NetFace, number> = {
  U: 0,
  R: 9,
  F: 18,
  D: 27,
  L: 36,
  B: 45,
}

const FACE_GRID_PLACEMENT: readonly { face: NetFace; row: number; col: number }[] = [
  { face: 'U', row: 1, col: 2 },
  { face: 'L', row: 2, col: 1 },
  { face: 'F', row: 2, col: 2 },
  { face: 'R', row: 2, col: 3 },
  { face: 'B', row: 2, col: 4 },
  { face: 'D', row: 3, col: 2 },
]

const FACE_LABELS: Record<NetFace, string> = {
  U: 'Trên',
  R: 'Phải',
  F: 'Trước',
  D: 'Dưới',
  L: 'Trái',
  B: 'Sau',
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
const MOBILE_FACE_ORDER: readonly NetFace[] = ['U', 'D', 'L', 'R', 'F', 'B']
const EMPTY = '.'
const DOUBLE_CLICK_MS = 280
const HOLD_PRIME_MS = 350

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

export interface CubeNet2DProps {
  stateString: string
  mode?: 'rotate' | 'paint'
  /** Nước xoay đang animate để highlight mặt tương ứng trên lưới 2D. */
  activeMove?: string | null
  disabled?: boolean
  showFaceLabels?: boolean
  onFaceMove?: (token: string) => void
  onChangeState?: (nextState: string) => void
}

/**
 * Lưới 2D trải chuẩn 4×3 (U trên; L F R B giữa; D dưới), mỗi mặt 3×3 ô bấm được.
 * - mode="rotate": 1 chạm = xoay thuận (R), 2 chạm nhanh = 180° (R2), giữ = xoay ngược (R').
 * - mode="paint": bảng chọn 6 màu + tẩy để tô trực tiếp lên 54 ô.
 */
export default function CubeNet2D({
  stateString,
  mode = 'rotate',
  activeMove = null,
  disabled = false,
  showFaceLabels = true,
  onFaceMove,
  onChangeState,
}: CubeNet2DProps) {
  const [selectedTool, setSelectedTool] = useState<PaletteColor | 'erase'>('U')
  const [paintMessage, setPaintMessage] = useState<string | null>(null)
  const [mobileFace, setMobileFace] = useState<NetFace>('U')
  const isMobile = useMediaQuery('(max-width: 640px)')

  const pendingClickRef = useRef<Partial<Record<NetFace, number>>>({})
  const holdTimerRef = useRef<Partial<Record<NetFace, number>>>({})
  const holdFiredRef = useRef<Partial<Record<NetFace, boolean>>>({})

  useEffect(
    () => () => {
      for (const timer of Object.values(pendingClickRef.current)) {
        if (timer !== undefined) window.clearTimeout(timer)
      }
      for (const timer of Object.values(holdTimerRef.current)) {
        if (timer !== undefined) window.clearTimeout(timer)
      }
    },
    [],
  )

  const stickers = useMemo(() => parseStickers(stateString), [stateString])
  const counts = useMemo(() => {
    const result: Record<PaletteColor, number> = { U: 0, D: 0, L: 0, R: 0, F: 0, B: 0 }
    for (const sticker of stickers) {
      if (sticker) result[sticker] += 1
    }
    return result
  }, [stickers])

  const activeFace = activeMove ? (activeMove.charAt(0).toUpperCase() as NetFace) : null
  useEffect(() => {
    if (isMobile && activeFace) setMobileFace(activeFace)
  }, [activeFace, isMobile])
  const activeBadge = activeMove
    ? activeMove.endsWith("'")
      ? '↺'
      : activeMove.endsWith('2')
        ? '180°'
        : '↻'
    : null

  const paintSticker = (index: number) => {
    if (disabled || !onChangeState) return
    const current = stickers[index]
    if (selectedTool === 'erase') {
      if (current === null) return
      const next = [...stickers]
      next[index] = null
      onChangeState(encodeStickers(next))
      setPaintMessage(null)
      return
    }
    if (current === selectedTool) {
      setPaintMessage(null)
      return
    }
    if (counts[selectedTool] >= 9) {
      setPaintMessage('Mỗi màu tối đa 9 viên — dùng Tẩy để đổi màu.')
      return
    }
    const next = [...stickers]
    next[index] = selectedTool
    onChangeState(encodeStickers(next))
    setPaintMessage(null)
  }

  const clearTimers = (face: NetFace) => {
    const clickTimer = pendingClickRef.current[face]
    if (clickTimer !== undefined) {
      window.clearTimeout(clickTimer)
      delete pendingClickRef.current[face]
    }
    const holdTimer = holdTimerRef.current[face]
    if (holdTimer !== undefined) {
      window.clearTimeout(holdTimer)
      delete holdTimerRef.current[face]
    }
  }

  const handleFacePointerDown = (face: NetFace, event: ReactPointerEvent<HTMLButtonElement>) => {
    if (disabled || mode !== 'rotate' || !onFaceMove) return
    if (event.pointerType === 'mouse' && event.button !== 0) return
    holdFiredRef.current[face] = false
    const prevHold = holdTimerRef.current[face]
    if (prevHold !== undefined) window.clearTimeout(prevHold)
    holdTimerRef.current[face] = window.setTimeout(() => {
      delete holdTimerRef.current[face]
      const pending = pendingClickRef.current[face]
      if (pending !== undefined) {
        window.clearTimeout(pending)
        delete pendingClickRef.current[face]
      }
      holdFiredRef.current[face] = true
      onFaceMove(`${face}'`)
    }, HOLD_PRIME_MS)
  }

  const cancelHold = (face: NetFace) => {
    const holdTimer = holdTimerRef.current[face]
    if (holdTimer !== undefined) {
      window.clearTimeout(holdTimer)
      delete holdTimerRef.current[face]
    }
  }

  const handleRotateClick = (face: NetFace, event: ReactMouseEvent<HTMLButtonElement>) => {
    if (disabled || !onFaceMove) return
    cancelHold(face)
    if (holdFiredRef.current[face]) {
      holdFiredRef.current[face] = false
      return
    }
    if (event.shiftKey) {
      clearTimers(face)
      onFaceMove(`${face}'`)
      return
    }
    if (pendingClickRef.current[face] !== undefined) {
      window.clearTimeout(pendingClickRef.current[face])
      delete pendingClickRef.current[face]
      onFaceMove(`${face}2`)
      return
    }
    pendingClickRef.current[face] = window.setTimeout(() => {
      delete pendingClickRef.current[face]
      onFaceMove(face)
    }, DOUBLE_CLICK_MS)
  }

  const renderStickerButtons = (face: NetFace) => {
    const base = FACE_BASE_INDEX[face]
    return Array.from({ length: 9 }, (_, cell) => {
      const index = base + cell
      const color = stickers[index]
      const r = Math.floor(cell / 3) + 1
      const c = (cell % 3) + 1
      const isCenter = cell === 4
      const colorLabel = color ? COLOR_NAMES[color] : 'chưa tô'
      const ariaLabel =
        mode === 'paint'
          ? `Mặt ${face} ${FACE_LABELS[face]}, hàng ${r} cột ${c}${isCenter ? ' (tâm)' : ''}: ${colorLabel}`
          : `Xoay mặt ${face} ${FACE_LABELS[face]} (ô ${r}-${c}, màu ${colorLabel})`
      return (
        <button
          key={index}
          type="button"
          className={`cube-net-sticker${isCenter ? ' center' : ''}${color ? '' : ' empty'}`}
          data-sticker-index={index}
          data-color={color ?? EMPTY}
          style={
            color
              ? ({ '--sticker-color': WCA_COLORS[color] } as CSSProperties)
              : undefined
          }
          aria-label={ariaLabel}
          disabled={disabled}
          onPointerDown={(e) => handleFacePointerDown(face, e)}
          onPointerUp={() => cancelHold(face)}
          onPointerCancel={() => cancelHold(face)}
          onPointerLeave={() => cancelHold(face)}
          onClick={(e) => {
            if (mode === 'paint') {
              paintSticker(index)
            } else {
              handleRotateClick(face, e)
            }
          }}
        />
      )
    })
  }

  const renderFaceHead = (face: NetFace) => (
    <div className="cube-net-face-head">
      <span>
        {face} · {FACE_LABELS[face]}
      </span>
      {activeFace === face && activeBadge && (
        <span className="cube-net-move-badge" aria-hidden="true">
          {activeMove} {activeBadge}
        </span>
      )}
    </div>
  )

  const renderFace = (face: NetFace, extraClass = '', style?: CSSProperties) => {
    const isAnimating = activeFace === face
    return (
      <div
        key={face}
        className={`cube-net-face cube-net-face-${face.toLowerCase()}${isAnimating ? ' active-face' : ''}${extraClass}`}
        style={style}
        data-face={face}
      >
        {showFaceLabels && renderFaceHead(face)}
        <div className="cube-net-face-cells">{renderStickerButtons(face)}</div>
      </div>
    )
  }

  return (
    <div className="cube-net-2d-wrap">
      {mode === 'paint' && (
        <div className="cube-net-palette">
          <div className="facelet-palette" role="group" aria-label="Bảng chọn màu 2D">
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
                    setPaintMessage(null)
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
                setPaintMessage(null)
              }}
            >
              <span className="palette-color palette-color-empty" aria-hidden="true" />
              <span className="palette-name">Tẩy</span>{' '}
              <span className="palette-count">bỏ màu</span>
            </button>
            {onChangeState && (
              <button
                type="button"
                className="button danger cube-net-clear-all"
                data-testid="clear-all-colors"
                disabled={disabled}
                onTouchStart={() => undefined}
                onClick={() => {
                  onChangeState(EMPTY.repeat(54))
                  setSelectedTool('U')
                  setPaintMessage(null)
                }}
              >
                Xoá trắng
              </button>
            )}
            {onChangeState && (
              <button
                type="button"
                className="button cube-net-fill-solved"
                disabled={disabled}
                onClick={() => {
                  onChangeState(SOLVED_STATE_STRING)
                  setPaintMessage(null)
                }}
              >
                Tô sẵn solved
              </button>
            )}
          </div>
          {paintMessage && (
            <p className="facelet-message" role="alert">
              {paintMessage}
            </p>
          )}
        </div>
      )}

      {isMobile ? (
        <div className="cube-net-mobile" data-cube-state={stateString}>
          <div className="cube-net-mobile-preview" aria-hidden="true">
            {FACE_GRID_PLACEMENT.map(({ face, row, col }) => {
              const base = FACE_BASE_INDEX[face]
              return (
                <div
                  key={face}
                  className={`cube-net-preview-face${face === mobileFace ? ' active' : ''}`}
                  style={{ gridRow: row, gridColumn: col }}
                >
                  {Array.from({ length: 9 }, (_, cell) => {
                    const color = stickers[base + cell]
                    return (
                      <span
                        key={cell}
                        className="cube-net-preview-cell"
                        style={
                          color
                            ? ({ '--preview-color': WCA_COLORS[color] } as CSSProperties)
                            : undefined
                        }
                      />
                    )
                  })}
                </div>
              )
            })}
          </div>

          <div
            className="cube-net-mobile-tabs"
            role="tablist"
            aria-label="Chọn mặt khối để xem lớn"
          >
            {MOBILE_FACE_ORDER.map((face) => {
              const active = face === mobileFace
              return (
                <button
                  key={face}
                  type="button"
                  role="tab"
                  id={`cube-net-mobile-tab-${face}`}
                  aria-selected={active}
                  aria-controls={`cube-net-mobile-panel-${face}`}
                  className={`cube-net-mobile-tab${active ? ' active' : ''}`}
                  disabled={disabled}
                  onClick={() => setMobileFace(face)}
                >
                  {face} · {FACE_LABELS[face]}
                </button>
              )
            })}
          </div>

          <div
            role="tabpanel"
            id={`cube-net-mobile-panel-${mobileFace}`}
            aria-labelledby={`cube-net-mobile-tab-${mobileFace}`}
            className="cube-net-mobile-panel"
          >
            {renderFace(mobileFace, ' cube-net-mobile-face')}
          </div>
        </div>
      ) : (
        <div
          className="cube-net-2d-grid"
          role="group"
          aria-label={mode === 'paint' ? 'Lưới 2D 54 ô tô màu' : 'Lưới 2D 6 mặt khối Rubik'}
          data-cube-state={stateString}
        >
          {FACE_GRID_PLACEMENT.map(({ face, row, col }) =>
            renderFace(face, '', { gridRow: row, gridColumn: col }),
          )}
        </div>
      )}

      <p className="muted cube-net-hint">
        {mode === 'paint'
          ? 'Chọn màu ở trên rồi bấm vào từng ô để tô đúng khối Rubik thật. Viên tâm giữa mỗi mặt xác định màu mặt.'
          : 'Chạm vào một mặt để xoay thuận · chạm 2 lần nhanh = 180° · nhấn giữ = xoay ngược.'}
      </p>
    </div>
  )
}
