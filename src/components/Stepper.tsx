import { useEffect, useRef } from 'react'
import { SPEEDS, type Speed } from '../cube3d/constants'

export interface StepperProps {
  moves: readonly string[]
  currentIndex: number
  stageTitle: string
  isPlaying: boolean
  speed: Speed
  disabled?: boolean
  explanationOpen: boolean
  onPrev: () => void
  onNext: () => void
  onSeek: (index: number) => void
  onTogglePlay: () => void
  onReplay: () => void
  onSpeedChange: (speed: Speed) => void
  onToggleExplanation: () => void
}

/**
 * Thanh tua từng nước giải (◀ / Bước x/n / ▶ / Phát-Tạm dừng / Tốc độ) + dải chip cuộn ngang.
 */
export default function Stepper({
  moves,
  currentIndex,
  stageTitle,
  isPlaying,
  speed,
  disabled = false,
  explanationOpen,
  onPrev,
  onNext,
  onSeek,
  onTogglePlay,
  onReplay,
  onSpeedChange,
  onToggleExplanation,
}: StepperProps) {
  const activeChipRef = useRef<HTMLButtonElement | null>(null)
  const total = moves.length

  useEffect(() => {
    const el = activeChipRef.current
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' })
    }
  }, [currentIndex])

  return (
    <div className="stepper">
      <div className="stepper-bar">
        <button
          type="button"
          className="button stepper-icon-btn"
          aria-label="Phát lại từ đầu"
          disabled={disabled || total === 0}
          onClick={onReplay}
        >
          <span aria-hidden="true">⏮</span>
        </button>

        <button
          type="button"
          className="button stepper-icon-btn"
          aria-label="Lùi một bước"
          disabled={disabled || currentIndex <= 0}
          onClick={onPrev}
        >
          <span aria-hidden="true">◀</span>
        </button>

        <button
          type="button"
          className={`button stepper-stage-btn${explanationOpen ? ' active' : ''}`}
          aria-expanded={explanationOpen}
          onClick={onToggleExplanation}
        >
          Bước {currentIndex}/{total}
          {stageTitle ? `: ${stageTitle}` : ''}
        </button>

        <button
          type="button"
          className="button stepper-icon-btn"
          aria-label="Tiến một bước"
          disabled={disabled || currentIndex >= total}
          onClick={onNext}
        >
          <span aria-hidden="true">▶</span>
        </button>

        <button
          type="button"
          className="button primary stepper-play-btn"
          disabled={total === 0}
          onClick={onTogglePlay}
        >
          {isPlaying ? 'Tạm dừng' : total > 0 && currentIndex >= total ? 'Chơi lại' : 'Phát'}
        </button>

        <div className="stepper-speed">
          <label htmlFor="free-solve-speed" className="visually-hidden">
            Tốc độ phát
          </label>
          <select
            id="free-solve-speed"
            className="stepper-speed-select"
            aria-label="Tốc độ phát"
            value={speed}
            onChange={(e) => {
              const parsed = Number(e.target.value) as Speed
              if (SPEEDS.includes(parsed)) onSpeedChange(parsed)
            }}
          >
            {SPEEDS.map((value) => (
              <option key={value} value={value}>
                {`Tốc độ: ${String(value).replace('.', ',')}×`}
              </option>
            ))}
          </select>
        </div>
      </div>

      {total > 0 && (
        <div className="stepper-chips" role="group" aria-label="Chuỗi nước giải">
          {moves.map((token, index) => {
            const isDone = index < currentIndex
            const isCurrent = index === currentIndex
            return (
              <button
                key={`${index}-${token}`}
                ref={isCurrent ? activeChipRef : null}
                type="button"
                className={`move-chip${isDone ? ' done' : ''}${isCurrent ? ' active' : ''}`}
                aria-current={isCurrent ? 'step' : undefined}
                aria-label={`Bước ${index + 1}: ${token}`}
                onClick={() => onSeek(index)}
              >
                {token}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
