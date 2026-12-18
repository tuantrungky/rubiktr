import type { ReactNode } from 'react'
import FacePad, { type KeyMap } from './FacePad'

export interface CubeStageProps {
  viewport: ReactNode
  onFaceMove: (token: string) => void
  faceMoveDisabled?: boolean
  expectedToken?: string | null
  showKeyboardHints?: boolean
  keymap?: KeyMap
  onResetView?: () => void
  header?: ReactNode
  footer?: ReactNode
  sticky?: boolean
  showStrip?: boolean
  className?: string
}

/**
 * Khung sân khấu chung cho mọi tab có khối 3D:
 * CubeViewport + nút Về góc nhìn ban đầu + dải 12 nút xoay mặt ngay bên dưới.
 */
export default function CubeStage({
  viewport,
  onFaceMove,
  faceMoveDisabled = false,
  expectedToken = null,
  showKeyboardHints = true,
  keymap,
  onResetView,
  header,
  footer,
  sticky = false,
  showStrip = true,
  className = '',
}: CubeStageProps) {
  const classes = ['cube-stage', sticky ? 'is-sticky' : '', className].filter(Boolean).join(' ')

  return (
    <div className={classes}>
      {header}
      <div className="cube-stage-viewport-wrap">
        {viewport}
        {onResetView ? (
          <button
            type="button"
            className="cube-stage-reset-view"
            aria-label="Về góc nhìn ban đầu"
            title="Về góc nhìn ban đầu"
            onPointerDown={(event) => event.stopPropagation()}
            onClick={onResetView}
          >
            ↺
          </button>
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
        />
      ) : null}
      {footer}
    </div>
  )
}
