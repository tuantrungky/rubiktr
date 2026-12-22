import { useRef, type ReactNode } from 'react'
import { useCubeFullscreen } from '../hooks/useCubeFullscreen'
import FacePad, { type KeyMap } from './FacePad'

export interface CubeStageProps {
  viewport: ReactNode
  onFaceMove: (token: string) => void
  faceMoveDisabled?: boolean
  expectedToken?: string | null
  showKeyboardHints?: boolean
  keymap?: KeyMap
  onResetView?: () => void
  onZoomIn?: () => void
  onZoomOut?: () => void
  rotateLocked?: boolean
  onToggleRotateLocked?: () => void
  dragTurnEnabled?: boolean
  onToggleDragTurn?: () => void
  showFaceLabels?: boolean
  onToggleFaceLabels?: () => void
  colorBlindMode?: boolean
  xrayEnabled?: boolean
  onToggleXray?: () => void
  hintLevel?: 0 | 1 | 2 | 3
  onCycleHint?: () => void
  header?: ReactNode
  footer?: ReactNode
  sticky?: boolean
  showStrip?: boolean
  className?: string
}

/**
 * Khung sân khấu chung cho mọi tab có khối 3D:
 * CubeViewport + HUD điều khiển trong khung (nhãn mặt, toàn màn hình, khóa góc, reset, zoom)
 * + dải 12 nút xoay mặt ngay bên dưới.
 */
export default function CubeStage({
  viewport,
  onFaceMove,
  faceMoveDisabled = false,
  expectedToken = null,
  showKeyboardHints = true,
  keymap,
  onResetView,
  onZoomIn,
  onZoomOut,
  rotateLocked = false,
  onToggleRotateLocked,
  dragTurnEnabled,
  onToggleDragTurn,
  showFaceLabels = false,
  onToggleFaceLabels,
  colorBlindMode = false,
  xrayEnabled = false,
  onToggleXray,
  hintLevel = 0,
  onCycleHint,
  header,
  footer,
  sticky = false,
  showStrip = true,
  className = '',
}: CubeStageProps) {
  const stageRef = useRef<HTMLDivElement>(null)
  const fullscreenBtnRef = useRef<HTMLButtonElement>(null)
  const { isFullscreen, toggleFullscreen } = useCubeFullscreen(stageRef, fullscreenBtnRef)

  const classes = [
    'cube-stage',
    sticky ? 'is-sticky' : '',
    isFullscreen ? 'is-fullscreen' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ')

  const dragTurn = dragTurnEnabled ?? true

  return (
    <div ref={stageRef} className={classes}>
      {header}
      <div className="cube-stage-body">
        <div className="cube-stage-viewport-wrap">
          {viewport}

          {onToggleFaceLabels ? (
            <div className="cube-stage-hud cube-stage-hud-tl">
              <button
                type="button"
                className={`cube-stage-hud-btn${showFaceLabels ? ' is-active' : ''}`}
                aria-pressed={showFaceLabels}
                aria-label="Nhãn mặt U D L R F B"
                title="Hiện/ẩn nhãn mặt U D L R F B"
                onPointerDown={(event) => event.stopPropagation()}
                onClick={onToggleFaceLabels}
              >
                U
              </button>
            </div>
          ) : null}

          {rotateLocked ? (
            <span className="cube-stage-lock-badge" aria-hidden="true">
              Đã khóa góc
            </span>
          ) : null}

          <div className="cube-stage-hud cube-stage-hud-tr">
            <button
              ref={fullscreenBtnRef}
              type="button"
              className={`cube-stage-hud-btn${isFullscreen ? ' is-active' : ''}`}
              aria-pressed={isFullscreen}
              aria-label={isFullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình'}
              title={isFullscreen ? 'Thoát toàn màn hình (Esc)' : 'Toàn màn hình'}
              onPointerDown={(event) => event.stopPropagation()}
              onClick={toggleFullscreen}
            >
              {isFullscreen ? '✕' : '⤢'}
            </button>
            {onToggleDragTurn ? (
              <button
                type="button"
                className={`cube-stage-hud-btn cube-stage-hud-drag-toggle${dragTurn ? ' is-active' : ''}`}
                aria-pressed={dragTurn}
                aria-label={dragTurn ? 'Tắt kéo xoay lớp, kéo nền xoay góc nhìn' : 'Bật kéo xoay lớp, kéo sticker xoay lớp'}
                title={dragTurn ? 'Tắt kéo xoay lớp (kéo nền xoay góc)' : 'Bật kéo xoay lớp (kéo sticker xoay lớp)'}
                onPointerDown={(event) => event.stopPropagation()}
                onClick={onToggleDragTurn}
              >
                {dragTurn ? '👆' : '🖱'}
              </button>
            ) : null}
            {onToggleRotateLocked ? (
              <button
                type="button"
                className={`cube-stage-hud-btn${rotateLocked ? ' is-locked' : ''}`}
                aria-pressed={rotateLocked}
                aria-label={rotateLocked ? 'Mở khóa xoay góc nhìn' : 'Khóa xoay góc nhìn'}
                title={rotateLocked ? 'Mở khóa xoay góc nhìn' : 'Khóa xoay góc nhìn'}
                onPointerDown={(event) => event.stopPropagation()}
                onClick={onToggleRotateLocked}
              >
                {rotateLocked ? '🔒' : '🔓'}
              </button>
            ) : null}
            {onResetView ? (
              <button
                type="button"
                className="cube-stage-hud-btn cube-stage-reset-view"
                aria-label="Về góc nhìn ban đầu"
                title="Về góc nhìn ban đầu"
                onPointerDown={(event) => event.stopPropagation()}
                onClick={onResetView}
              >
                ↺
              </button>
            ) : null}
          </div>

          {onToggleXray || onCycleHint ? (
            <div className="cube-stage-hud cube-stage-hud-bl">
              {onToggleXray ? (
                <button
                  type="button"
                  className={`cube-stage-hud-pill${xrayEnabled ? ' is-active' : ''}`}
                  aria-pressed={xrayEnabled}
                  aria-label="X-ray — làm mờ viên không liên quan"
                  title={xrayEnabled ? 'Tắt chế độ X-ray' : 'Bật X-ray làm mờ viên không liên quan'}
                  onPointerDown={(event) => event.stopPropagation()}
                  onClick={onToggleXray}
                >
                  <span aria-hidden="true">👁</span>
                  <span>X-ray</span>
                </button>
              ) : null}
              {onCycleHint ? (
                <button
                  type="button"
                  className={`cube-stage-hud-pill${hintLevel > 0 ? ' is-active' : ''}`}
                  aria-expanded={hintLevel > 0}
                  aria-label={hintLevel > 0 ? `Gợi ý (bậc ${hintLevel}/3)` : 'Gợi ý'}
                  title="Xem gợi ý 3 bậc"
                  onPointerDown={(event) => event.stopPropagation()}
                  onClick={onCycleHint}
                >
                  <span aria-hidden="true">💡</span>
                  <span>Gợi ý</span>
                </button>
              ) : null}
            </div>
          ) : null}

          {onZoomOut || onZoomIn ? (
            <div className="cube-stage-hud cube-stage-hud-br">
              {onZoomOut ? (
                <button
                  type="button"
                  className="cube-stage-hud-btn"
                  aria-label="Thu nhỏ khối Rubik"
                  title="Thu nhỏ"
                  onPointerDown={(event) => event.stopPropagation()}
                  onClick={onZoomOut}
                >
                  −
                </button>
              ) : null}
              {onZoomIn ? (
                <button
                  type="button"
                  className="cube-stage-hud-btn"
                  aria-label="Phóng to khối Rubik"
                  title="Phóng to"
                  onPointerDown={(event) => event.stopPropagation()}
                  onClick={onZoomIn}
                >
                  +
                </button>
              ) : null}
            </div>
          ) : null}
        </div>
        {showStrip ? (
          <FacePad
            mode="strip"
            onFaceMove={onFaceMove}
            disabled={faceMoveDisabled}
            expectedToken={expectedToken}
            showKeyboardHints={showKeyboardHints}
            keymap={keymap}
            colorBlindMode={colorBlindMode}
          />
        ) : null}
      </div>
      {footer}
    </div>
  )
}
