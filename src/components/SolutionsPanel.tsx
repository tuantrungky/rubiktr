import { useEffect, useState } from 'react'
import type { Speed } from '../cube3d/constants'
import { useMediaQuery } from '../hooks/useMediaQuery'
import type { PlanKind, SolvePlan, StepExplanation } from '../solver/multiplan'
import ExplanationPanel from './ExplanationPanel'
import Stepper from './Stepper'

const PLAN_TAB_ORDER: readonly { kind: PlanKind; label: string }[] = [
  { kind: 'fast', label: 'Nhanh' },
  { kind: 'lesson', label: 'Theo bài học' },
  { kind: 'easy', label: 'Dễ làm' },
  { kind: 'impossible', label: 'Không tưởng ≤21' },
]

function findStageForIndex(
  explanations: readonly StepExplanation[],
  index: number,
): StepExplanation | null {
  if (explanations.length === 0) return null
  return (
    explanations.find((stage) => index >= stage.startIndex && index < stage.endIndex) ??
    explanations[explanations.length - 1]
  )
}

export interface SolutionsPanelProps {
  visible: boolean
  plans: Partial<Record<PlanKind, SolvePlan>>
  activePlan: PlanKind
  solving: boolean
  extendingImpossible: boolean
  progressText?: string | null
  currentIndex: number
  isPlaying: boolean
  speed: Speed
  busy: boolean
  onSelectPlan: (kind: PlanKind) => void
  onExtendImpossible: () => void
  onPrev: () => void
  onNext: () => void
  onSeek: (index: number) => void
  onTogglePlay: () => void
  onReplay: () => void
  onSpeedChange: (speed: Speed) => void
  onOpenLesson?: (lessonId: string) => void
}

/**
 * Bảng phương án giải (ẩn mặc định, chỉ hiện sau khi bấm Giải khối):
 * - 4 pill phương án + chip HTM/thời gian
 * - Stepper phát từng bước
 * - ExplanationPanel ẩn mặc định (bấm bước trên Stepper mới bung)
 */
export default function SolutionsPanel({
  visible,
  plans,
  activePlan,
  solving,
  extendingImpossible,
  progressText = null,
  currentIndex,
  isPlaying,
  speed,
  busy,
  onSelectPlan,
  onExtendImpossible,
  onPrev,
  onNext,
  onSeek,
  onTogglePlay,
  onReplay,
  onSpeedChange,
  onOpenLesson,
}: SolutionsPanelProps) {
  const [explanationOpen, setExplanationOpen] = useState(false)
  const isMobile = useMediaQuery('(max-width: 767px)')
  const [sheetCollapsed, setSheetCollapsed] = useState(isMobile)

  useEffect(() => {
    setSheetCollapsed(isMobile)
  }, [isMobile])

  if (!visible) return null

  const current = plans[activePlan] ?? null
  const currentStage = current ? findStageForIndex(current.stepExplanations, currentIndex) : null
  const showExtendButton =
    activePlan === 'impossible' &&
    current !== null &&
    !solving &&
    !extendingImpossible &&
    (current.meta.canExtend || current.length > 21)

  return (
    <section
      className={`panel solutions-panel${sheetCollapsed ? ' collapsed' : ''}`}
      aria-label="Các phương án giải khối"
    >
      <div className="solutions-sheet-header">
        <div className="solutions-sheet-summary">
          {sheetCollapsed && current ? (
            <div className="solutions-collapsed-bar">
              <button
                type="button"
                className="button primary solutions-collapsed-play"
                disabled={busy}
                onClick={onTogglePlay}
              >
                {isPlaying ? 'Tạm dừng' : 'Phát'}
              </button>
              <span className="solutions-collapsed-step">
                Bước {currentIndex}/{current.moves.length}
              </span>
            </div>
          ) : (
            <>
              <p className="eyebrow">Cách giải gợi ý</p>
              <h2>{current ? current.name : 'Đang tính lời giải…'}</h2>
            </>
          )}
        </div>
        <button
          type="button"
          className="button solutions-sheet-toggle"
          aria-expanded={!sheetCollapsed}
          onClick={() => setSheetCollapsed((prev) => !prev)}
        >
          {sheetCollapsed ? 'Mở bảng giải ▲' : 'Thu gọn ▼'}
        </button>
      </div>

      {!sheetCollapsed && (
        <>
          <div className="solutions-pills" role="tablist" aria-label="Chọn phương án giải">
            {PLAN_TAB_ORDER.map(({ kind, label }) => {
              const plan = plans[kind]
              const isSelected = activePlan === kind
              const isLoading = !plan && solving
              return (
                <button
                  key={kind}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  className={`solution-pill${isSelected ? ' active' : ''}`}
                  onClick={() => onSelectPlan(kind)}
                >
                  <span className="solution-pill-name">{label}</span>
                  <span className="solution-pill-meta">
                    {plan
                      ? `${plan.length} nước`
                      : isLoading
                        ? 'Đang tìm…'
                        : '—'}
                  </span>
                </button>
              )
            })}
          </div>

          {current ? (
            <div className="solutions-active-body">
              <div className="solutions-chip-row">
                <span className="solutions-stat-chip">
                  {current.length} nước
                  {current.kind === 'impossible' && current.meta.guaranteedUnder22
                    ? ' • ≤21 nước'
                    : ''}
                </span>
                {showExtendButton && (
                  <button
                    type="button"
                    className="button"
                    onClick={onExtendImpossible}
                  >
                    Tìm thêm +3s
                  </button>
                )}
                {extendingImpossible && (
                  <span className="muted" role="status">
                    Đang tìm ngắn hơn (+3s)…
                  </span>
                )}
              </div>

              {current.meta.note && (
                <p className="muted solutions-note" role="status">
                  {current.meta.note}
                </p>
              )}

              <Stepper
                moves={current.moves}
                currentIndex={currentIndex}
                stageTitle={currentStage?.title ?? ''}
                isPlaying={isPlaying}
                speed={speed}
                disabled={busy}
                explanationOpen={explanationOpen}
                onPrev={onPrev}
                onNext={onNext}
                onSeek={onSeek}
                onTogglePlay={onTogglePlay}
                onReplay={onReplay}
                onSpeedChange={onSpeedChange}
                onToggleExplanation={() => setExplanationOpen((prev) => !prev)}
              />

              <ExplanationPanel
                isOpen={explanationOpen}
                explanations={current.stepExplanations}
                currentExplanation={currentStage}
                currentIndex={currentIndex}
                onSeekStep={onSeek}
                onOpenLesson={onOpenLesson}
              />
            </div>
          ) : (
            <p className="muted solutions-loading" role="status">
              {progressText || 'Đang tìm lời giải tối ưu trong Web Worker…'}
            </p>
          )}
        </>
      )}
    </section>
  )
}
