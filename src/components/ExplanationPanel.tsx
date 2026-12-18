import type { StepExplanation } from '../solver/multiplan'

export interface ExplanationPanelProps {
  isOpen: boolean
  explanations: readonly StepExplanation[]
  currentExplanation: StepExplanation | null
  currentIndex: number
  onSeekStep: (index: number) => void
  onOpenLesson?: (lessonId: string) => void
}

/**
 * Panel hướng dẫn bước giải theo giáo trình (ẩn mặc định, mở khi bấm vào bước trên Stepper).
 */
export default function ExplanationPanel({
  isOpen,
  explanations,
  currentExplanation,
  currentIndex,
  onSeekStep,
  onOpenLesson,
}: ExplanationPanelProps) {
  if (!isOpen) return null

  return (
    <section className="explanation-panel" aria-label="Hướng dẫn bước đang xem">
      {currentExplanation ? (
        <div className="explanation-current">
          <div className="explanation-head">
            <h3>{currentExplanation.title}</h3>
            <span className="muted">
              Nước {currentExplanation.startIndex + 1}–{currentExplanation.endIndex}
            </span>
          </div>
          <p>{currentExplanation.explanation}</p>
          {currentExplanation.lessonId && onOpenLesson && (
            <button
              type="button"
              className="button explanation-lesson-link"
              onClick={() => onOpenLesson(currentExplanation.lessonId!)}
            >
              Xem bài học liên quan →
            </button>
          )}
        </div>
      ) : (
        <p className="muted">
          Đã hoàn thành toàn bộ các bước. Bấm Phát lại hoặc chọn bước bất kỳ để xem lại.
        </p>
      )}

      {explanations.length > 1 && (
        <details className="explanation-all-stages">
          <summary>Tất cả giai đoạn ({explanations.length})</summary>
          <ul className="explanation-stage-list">
            {explanations.map((stage) => {
              const active =
                currentIndex >= stage.startIndex && currentIndex < stage.endIndex
              return (
                <li
                  key={`${stage.stageId}-${stage.startIndex}`}
                  className={`explanation-stage-item${active ? ' active' : ''}`}
                >
                  <div>
                    <strong>{stage.title}</strong>
                    <p className="muted">{stage.explanation}</p>
                  </div>
                  <button
                    type="button"
                    className="button"
                    onClick={() => onSeekStep(stage.startIndex)}
                  >
                    Tới bước {stage.startIndex + 1}
                  </button>
                </li>
              )
            })}
          </ul>
        </details>
      )}
    </section>
  )
}
