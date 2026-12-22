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
import { COLORBLIND_SYMBOLS, WCA_COLORS } from '../cube3d/constants'
import { useMediaQuery } from '../hooks/useMediaQuery'
import {
  COLOR_NAMES,
  EMPTY,
  FACE_BASE_INDEX,
  FACE_GRID_PLACEMENT,
  FACE_LABELS_VI,
  MOBILE_FACE_ORDER,
  PALETTE_ORDER,
  applyPaintAction,
  getPaintDiagnostics,
  parseStickers,
  type FaceLetter,
  type PaintTool,
} from '../utils/faceletModel'

export type NetFace = FaceLetter

const DOUBLE_CLICK_MS = 280
const HOLD_PRIME_MS = 350

export interface CubeNet2DProps {
  stateString: string
  mode?: 'rotate' | 'paint'
  /** Nước xoay đang animate để highlight mặt tương ứng trên lưới 2D. */
  activeMove?: string | null
  disabled?: boolean
  showFaceLabels?: boolean
  /** Hiện ký hiệu U D F B R L trên cả 54 ô và bảng chọn màu. */
  colorBlindMode?: boolean
  /** Chỉ số sticker (0..53) có độ tin cậy thấp từ camera scan (hiện dấu ?). */
  uncertainIndices?: ReadonlySet<number>
  canUndo?: boolean
  canRedo?: boolean
  onUndo?: () => void
  onRedo?: () => void
  paintNotice?: string | null
  onFaceMove?: (token: string) => void
  onChangeState?: (nextState: string) => void
}

/**
 * Lưới 2D trải chuẩn 4×3 (U trên; L F R B giữa; D dưới), mỗi mặt 3×3 ô bấm được.
 * - mode="rotate": 1 chạm = xoay thuận (R), 2 chạm nhanh = 180° (R2), giữ = xoay ngược (R').
 * - mode="paint": bảng chọn 6 màu + tẩy + hoàn tác; viên tâm tô được (mỗi tâm một màu khác nhau).
 */
export default function CubeNet2D({
  stateString,
  mode = 'rotate',
  activeMove = null,
  disabled = false,
  showFaceLabels = true,
  colorBlindMode = false,
  uncertainIndices,
  canUndo = false,
  canRedo = false,
  onUndo,
  onRedo,
  paintNotice = null,
  onFaceMove,
  onChangeState,
}: CubeNet2DProps) {
  const [selectedTool, setSelectedTool] = useState<PaintTool>('U')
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
  const diagnostics = useMemo(() => getPaintDiagnostics(stateString), [stateString])
  const { counts, faceCounts, emptyCount, centerError, nextIncompleteFace } = diagnostics

  const activeFace = activeMove ? (activeMove.charAt(0).toUpperCase() as NetFace) : null
  useEffect(() => {
    if (isMobile && mode === 'rotate' && activeFace) setMobileFace(activeFace)
  }, [activeFace, isMobile, mode])
  const activeBadge = activeMove
    ? activeMove.endsWith("'")
      ? '↺'
      : activeMove.endsWith('2')
        ? '180°'
        : '↻'
    : null

  const paintSticker = (index: number) => {
    if (disabled || !onChangeState) return
    const result = applyPaintAction({
      stickers,
      counts,
      index,
      tool: selectedTool,
      lockCenters: false,
    })
    setPaintMessage(result.error)
    if (result.changed) {
      onChangeState(result.nextState)
    }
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
      const isUncertain = Boolean(uncertainIndices?.has(index))
      const symbol = color ? COLORBLIND_SYMBOLS[color] : null
      const showCenterLabel = isCenter && showFaceLabels && !(colorBlindMode && symbol === face)
      const showColorBlindBadge = Boolean(colorBlindMode && symbol)
      const colorLabel = color ? COLOR_NAMES[color] : 'chưa tô'
      const ariaLabel =
        mode === 'paint'
          ? `Mặt ${face} ${FACE_LABELS_VI[face]}, hàng ${r} cột ${c}${isCenter ? ' (tâm)' : ''}: ${colorLabel}${isUncertain ? ' (cần kiểm tra)' : ''}`
          : `Xoay mặt ${face} ${FACE_LABELS_VI[face]} (ô ${r}-${c}, màu ${colorLabel})`
      return (
        <button
          key={index}
          type="button"
          className={`cube-net-sticker${isCenter ? ' center' : ''}${color ? '' : ' empty'}${isUncertain ? ' uncertain' : ''}${showCenterLabel && showColorBlindBadge ? ' has-center-label' : ''}`}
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
        >
          {showCenterLabel && (
            <span className="cube-net-center-label" aria-hidden="true">
              {face}
            </span>
          )}
          {showColorBlindBadge && (
            <span className="cube-net-colorblind-badge" aria-hidden="true">
              {symbol}
            </span>
          )}
          {isUncertain && (
            <span className="cube-net-uncertain-badge" aria-hidden="true">
              ?
            </span>
          )}
        </button>
      )
    })
  }

  const renderFaceHead = (face: NetFace) => (
    <div className="cube-net-face-head">
      <span>
        {face} · {FACE_LABELS_VI[face]}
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

  const showHistoryButtons = Boolean(onUndo || onRedo)

  return (
    <div
      className={`cube-net-2d-wrap${mode === 'paint' ? ' is-paint' : ''}${colorBlindMode ? ' is-colorblind' : ''}`}
      data-colorblind={colorBlindMode ? 'true' : 'false'}
    >
      {mode === 'paint' && (
        <div className="cube-net-palette">
          <div className="facelet-palette" role="group" aria-label="Bảng chọn màu 2D">
            {PALETTE_ORDER.map((color) => {
              const active = selectedTool === color
              const isFull = counts[color] >= 9
              const symbol = COLORBLIND_SYMBOLS[color]
              return (
                <button
                  key={color}
                  type="button"
                  className={`palette-swatch${active ? ' active' : ''}${isFull ? ' is-full' : ''}`}
                  aria-label={`Chọn màu ${colorBlindMode ? `${symbol} ` : ''}${COLOR_NAMES[color]} ${counts[color]}/9`}
                  aria-pressed={active}
                  disabled={disabled}
                  onClick={() => {
                    setSelectedTool(color)
                    setPaintMessage(null)
                  }}
                >
                  <span
                    className={`palette-color${colorBlindMode ? ' is-colorblind' : ''}`}
                    aria-hidden="true"
                    style={{ '--swatch': WCA_COLORS[color] } as CSSProperties}
                  >
                    {colorBlindMode ? symbol : null}
                  </span>{' '}
                  <span className="palette-name">{COLOR_NAMES[color]}</span>{' '}
                  <span className="palette-count">
                    {counts[color]}/9{isFull ? ' ✓' : ''}
                  </span>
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
          </div>

          {onChangeState && (
            <div className="cube-net-palette-actions" role="group" aria-label="Thao tác bảng màu">
              <button
                type="button"
                className="button danger cube-net-clear-all"
                data-testid="clear-all-colors"
                disabled={disabled}
                onTouchStart={() => undefined}
                onClick={() => {
                  onChangeState(EMPTY.repeat(54))
                  setSelectedTool('U')
                  setPaintMessage(
                    'Bảng đã trắng. Viên tâm đang trống — bạn có thể tự tô (mỗi tâm một màu khác nhau), bấm Tô sẵn solved hoặc ↶ Hoàn tác.',
                  )
                }}
              >
                Xoá trắng
              </button>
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
            </div>
          )}

          {showHistoryButtons && (
            <div className="cube-net-paint-tools" role="group" aria-label="Công cụ tô màu">
              <button
                type="button"
                className="button cube-net-history-btn"
                disabled={disabled || !canUndo}
                onClick={() => {
                  setPaintMessage(null)
                  onUndo?.()
                }}
              >
                ↶ Hoàn tác
              </button>
              <button
                type="button"
                className="button cube-net-history-btn"
                disabled={disabled || !canRedo}
                onClick={() => {
                  setPaintMessage(null)
                  onRedo?.()
                }}
              >
                ↷ Làm lại
              </button>
            </div>
          )}

          {paintNotice && (
            <p className="free-solve-toast" role="status">
              {paintNotice}
            </p>
          )}

          {paintMessage && (
            <p className="facelet-message" role="alert">
              {paintMessage}
            </p>
          )}

          {!paintMessage && (
            <p
              className={`cube-net-diagnostics${centerError ? ' is-warn' : emptyCount === 0 ? ' is-ready' : ''}`}
              role="status"
            >
              {centerError
                ? centerError
                : emptyCount > 0
                  ? `Còn ${emptyCount} ô chưa tô${nextIncompleteFace ? ` · Mặt tiếp: ${nextIncompleteFace} (${faceCounts[nextIncompleteFace]}/9)` : ''}`
                  : 'Đã tô đủ 54/54 ô — sẵn sàng giải!'}
            </p>
          )}
        </div>
      )}

      {isMobile ? (
        <div className="cube-net-mobile" data-cube-state={stateString}>
          <div className="cube-net-mobile-preview" role="group" aria-label="Sơ đồ 6 mặt chọn nhanh">
            {FACE_GRID_PLACEMENT.map(({ face, row, col }) => {
              const base = FACE_BASE_INDEX[face]
              const active = face === mobileFace
              return (
                <button
                  key={face}
                  type="button"
                  className={`cube-net-preview-face${active ? ' active' : ''}`}
                  style={{ gridRow: row, gridColumn: col }}
                  aria-label={`Xem mặt ${face} ${FACE_LABELS_VI[face]}${mode === 'paint' ? ` (${faceCounts[face]}/9)` : ''}`}
                  aria-pressed={active}
                  disabled={disabled}
                  onClick={() => setMobileFace(face)}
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
                </button>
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
              const filled = faceCounts[face]
              const complete = filled === 9
              return (
                <button
                  key={face}
                  type="button"
                  role="tab"
                  id={`cube-net-mobile-tab-${face}`}
                  aria-selected={active}
                  aria-controls={`cube-net-mobile-panel-${face}`}
                  className={`cube-net-mobile-tab${active ? ' active' : ''}${mode === 'paint' && complete ? ' is-complete' : ''}`}
                  disabled={disabled}
                  onClick={() => setMobileFace(face)}
                >
                  {mode === 'paint'
                    ? `${face} · ${filled}/9${complete ? ' ✓' : ''}`
                    : `${face} · ${FACE_LABELS_VI[face]}`}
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
          ? 'Chọn màu ở trên rồi bấm vào từng ô để tô đúng khối Rubik thật. Sáu viên tâm phải có 6 màu khác nhau.'
          : 'Chạm vào một mặt để xoay thuận · chạm 2 lần nhanh = 180° · nhấn giữ = xoay ngược.'}
      </p>
    </div>
  )
}
