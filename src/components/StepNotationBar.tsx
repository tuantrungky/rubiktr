/**
 * StepNotationBar — displays current step algorithm notation
 * Always visible above cube or in header — never obscures the rubik.
 */
import { useMemo } from 'react'

export interface StepNotationBarProps {
  moveIndex: number
  totalMoves: number
  learnMoves: readonly { token: string }[]
  onNotationClick?: (notation: string) => void
  freeCube: boolean
}

/** Render step notation display */
export const StepNotationBar = ({
  moveIndex,
  totalMoves,
  learnMoves,
  onNotationClick,
  freeCube,
}: StepNotationBarProps) => {
  const notation = useMemo(() => {
    if (freeCube || moveIndex >= learnMoves.length || learnMoves.length === 0) return ''
    const token = learnMoves[moveIndex].token
    return token
  }, [moveIndex, learnMoves, freeCube])

  const hasNotation = notation.length > 0

  return (
    <div
      className={hasNotation ? 'step-notation-bar' : 'step-notation-bar hidden'}
      role="region"
      aria-label={`Bước ${moveIndex + 1}/${totalMoves}`}
    >
      {hasNotation && (
        <span
          className="step-notation-token"
          onClick={() => onNotationClick?.(notation)}
          title="Click để sao chép hoặc chơi bước này"
        >
          {notation}
        </span>
      )}
      <span className="step-notation-index">
        Bước {moveIndex + 1}/{totalMoves}
      </span>
    </div>
  )
}