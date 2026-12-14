export interface StepIndicatorProps {
  /** Tổng số bước */
  total: number
  /** Số bước đã hoàn thành */
  current: number
  label?: string
  onSelect?: (step: number) => void
}

/** Thanh tiến độ các bước luyện tập. */
export default function StepIndicator({
  total,
  current,
  label = 'Tiến độ',
  onSelect,
}: StepIndicatorProps) {
  const safeTotal = Math.max(0, total)
  const safeCurrent = Math.max(0, Math.min(current, safeTotal))
  const done = safeTotal > 0 && safeCurrent >= safeTotal

  return (
    <div className="step-indicator">
      <div className="step-summary">
        <span>{label}</span>
        <span aria-live="polite">
          {done ? 'Hoàn thành!' : `${safeCurrent} / ${safeTotal} bước`}
        </span>
      </div>

      <div className="step-dots">
        {Array.from({ length: safeTotal }, (_, index) => {
          const state =
            index < safeCurrent ? ' done' : index === safeCurrent ? ' active' : ''
          return (
            <button
              key={index}
              type="button"
              className={`step-dot${state}`}
              aria-label={`Tới bước ${index + 1}`}
              aria-current={index === safeCurrent ? 'step' : undefined}
              disabled={!onSelect}
              onClick={() => onSelect?.(index)}
            >
              {index + 1}
            </button>
          )
        })}
      </div>
    </div>
  )
}
