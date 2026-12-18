/**
 * LearnSidePanels — collapsible side panels replacing scattered controls
 *
 * Left panel (collapsed by default): navigation + action buttons
 * - Prev step (←) — blue
 * - Reset lesson — green
 * - Random scramble — green with 🎲
 * - Step indicator
 *
 * Right panel (expanded): settings + controls
 * - Face labels toggle — "Hiện nhãn mặt U D L R F B" — orange
 * - Speed picker — orange
 * - Next step (→) — blue
 * - Step notation display
 *
 * Both panels are collapsible/expandable.
 * On mobile (≤768px): bottom tab bar shows essential controls.
 */
import { StepNotationBar } from './StepNotationBar'

export interface SidePanelProps {
  moveIndex: number
  totalMoves: number
  learnMoves: readonly { token: string }[]
  effectiveFaceLabels: boolean
  speed: number
  setSpeed: (s: number) => void
  handleFaceLabelsToggle: () => void
  seekLearnMove: (index: number) => void
  applyLessonStep: () => void
  handleRandom: () => void
  freeCube: boolean
  /** Whether panels are visible (controlled or auto) */
  panelsVisible: boolean
}

/** Main side panels layout */
export const LearnSidePanels = ({
  moveIndex,
  totalMoves,
  learnMoves,
  effectiveFaceLabels,
  speed,
  setSpeed,
  handleFaceLabelsToggle,
  seekLearnMove,
  applyLessonStep,
  handleRandom,
  freeCube,
  panelsVisible,
}: SidePanelProps) => {
  // Left panel content (always shows essential nav buttons)
  const leftPanelContent = (
    <div className="side-panel-left">
      <div className="button-group">
        <button
          type="button"
          className="button button-nav button-prev"
          disabled={moveIndex === 0 || freeCube}
          onClick={() => seekLearnMove(moveIndex - 1)}
          title="Lùi bước"
        >
          ←
        </button>
        {/* Play/Pause removed — already in main learn-controls */}
        <button
          type="button"
          className="button button-nav button-reset"
          onClick={applyLessonStep}
          title="Đặt lại bài học"
        >
          ↻
        </button>
        <button
          type="button"
          className="button button-nav button-random"
          onClick={handleRandom}
          title="Ngẫu nhiên"
        >
          🎲
        </button>
      </div>
      {/* Step indicator */}
      <div className="step-indicator-mobile">
        {learnMoves.length > 0 && (
          <span className="step-index">
            {moveIndex + 1}/{learnMoves.length}
          </span>
        )}
      </div>
    </div>
  )

  // Right panel content (face labels + speed + next button)
  const rightPanelContent = (
    <div className="side-panel-right">
      <div className="button-group">
        <button
          type="button"
          className="button button-nav button-next"
          disabled={moveIndex >= learnMoves.length - 1 || freeCube}
          onClick={() => seekLearnMove(moveIndex + 1)}
          title="Tiến bước"
        >
          →
        </button>
      </div>

      {/* Face labels toggle */}
      <div className="setting-group">
        <label className="label-toggle">
          <input
            type="checkbox"
            checked={effectiveFaceLabels}
            onChange={handleFaceLabelsToggle}
          />
          <span>Hiện nhãn mặt</span>
        </label>
      </div>

      {/* Speed setting */}
      <div className="setting-group">
        <label className="label-setting">Tốc độ</label>
        <select
          className="select-setting"
          value={speed}
          onChange={(e) => setSpeed(Number(e.target.value))}
        >
          <option value="1">1×</option>
          <option value="2">2×</option>
          <option value="4">4×</option>
          <option value="8">8×</option>
        </select>
      </div>
    </div>
  )

  // Step notation bar — always visible above cube
  const notationBar = (
    <StepNotationBar
      moveIndex={moveIndex}
      totalMoves={totalMoves}
      learnMoves={learnMoves}
      onNotationClick={() => console.log('notation clicked')}
      freeCube={freeCube}
    />
  )

  return (
    <div className="learn-side-panels{panelsVisible ? '' : ' panels-collapsed'}">
      {/* Step notation — always visible, never obscures cube */}
      <div className="step-notation-wrapper">
        {notationBar}
      </div>

      {/* Left panel — visible on desktop, condensed on mobile */}
      <div className="side-panel-wrapper side-panel-left-wrapper">
        {panelsVisible ? leftPanelContent : null}
      </div>

      {/* Right panel — visible on desktop, condensed on mobile */}
      <div className="side-panel-wrapper side-panel-right-wrapper">
        {panelsVisible ? rightPanelContent : null}
      </div>
    </div>
  )
}
