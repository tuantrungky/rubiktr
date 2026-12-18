/**
 * StepNotationBar — thanh hiển thị công thức bước hiện tại.
 * Nằm gọn trong khung khối Rubik (hoặc phía trên theo tuỳ chỉnh), không che khuất khối 3D.
 */
import { useMemo } from 'react'

export interface StepNotationBarProps {
  moveIndex: number
  totalMoves: number
  learnMoves: readonly { token: string }[]
  onNotationClick?: (notation: string) => void
  freeCube: boolean
  busy?: boolean
}

export const StepNotationBar = ({
  moveIndex,
  totalMoves,
  learnMoves,
  onNotationClick,
  freeCube,
  busy = false,
}: StepNotationBarProps) => {
  const activeToken = useMemo(() => {
    if (freeCube || moveIndex >= learnMoves.length || learnMoves.length === 0) return ''
    return learnMoves[moveIndex].token
  }, [moveIndex, learnMoves, freeCube])

  if (freeCube || learnMoves.length === 0) {
    return null
  }

  const isDone = moveIndex >= totalMoves
  const displayStep = totalMoves > 0 ? `${Math.min(moveIndex + 1, totalMoves)}/${totalMoves}` : '0/0'

  return (
    <div
      className="step-notation-bar"
      role="region"
      aria-label={`Công thức bước ${displayStep}`}
    >
      <div className="step-notation-current">
        <span className="step-notation-label">{isDone ? 'Hoàn thành:' : 'Bước tiếp:'}</span>
        <button
          type="button"
          className="step-notation-token"
          disabled={busy || isDone || !activeToken}
          onClick={() => {
            if (activeToken) onNotationClick?.(activeToken)
          }}
          title={isDone ? 'Đã xong các bước trong phần này' : `Bấm để xoay bước ${activeToken}`}
          aria-label={isDone ? 'Hoàn thành ✓ Xong' : `Xoay bước tiếp theo ${activeToken}`}
        >
          {isDone ? '✓ Xong' : activeToken}
        </button>
      </div>

      <div className="step-notation-sequence" aria-hidden="true">
        {learnMoves.map((move, index) => {
          const stateClass =
            index < moveIndex ? 'done' : index === moveIndex ? 'active' : 'upcoming'
          return (
            <span key={`${index}-${move.token}`} className={`step-notation-seq-item ${stateClass}`}>
              {move.token}
            </span>
          )
        })}
      </div>

      <span className="step-notation-index">Bước {displayStep}</span>
    </div>
  )
}
