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
      className={`step-notation-bar${isDone ? ' is-done' : ''}`}
      role="region"
      aria-label={`Công thức nước ${displayStep}`}
    >
      <div className="step-notation-current">
        <span className="step-notation-label">{isDone ? 'Đã xong ✓' : 'Nước tiếp:'}</span>
        {isDone ? (
          <span className="step-notation-token done" role="status">
            Đã hết nước của bước này ✓
          </span>
        ) : (
          <button
            type="button"
            className="step-notation-token"
            disabled={busy || !activeToken}
            onClick={() => {
              if (activeToken) onNotationClick?.(activeToken)
            }}
            title={`Bấm để xoay nước ${activeToken}`}
            aria-label={`Xoay nước tiếp theo ${activeToken}`}
          >
            {activeToken}
          </button>
        )}
      </div>

      {!isDone && learnMoves.length > moveIndex + 1 && (
        <div className="step-notation-sequence" aria-hidden="true">
          <span className="step-notation-after-label">Sau đó:</span>
          {learnMoves.slice(moveIndex + 1, moveIndex + 6).map((move, index) => (
            <span key={`${moveIndex + 1 + index}-${move.token}`} className="step-notation-seq-item upcoming">
              {move.token}
            </span>
          ))}
          {learnMoves.length > moveIndex + 6 && (
            <span className="step-notation-seq-more">…</span>
          )}
        </div>
      )}

      <span className="step-notation-index">Nước {displayStep}</span>
    </div>
  )
}
