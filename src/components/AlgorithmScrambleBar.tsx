export interface AlgorithmScrambleBarProps {
  /** Scramble hiện tại (có thể rỗng) */
  scramble?: string
  /** Chuỗi thuật toán đang học, ví dụ "R U R' U'" */
  algorithm?: string
  /** Chỉ số bước đang đứng (0-based, bằng độ dài nghĩa là đã xong) */
  activeIndex?: number
  /** Cho phép bấm vào một bước để tua tới bước đó */
  onStepClick?: (index: number) => void
}

/** Hiển thị scramble hiện tại và các bước của thuật toán đang học. */
export default function AlgorithmScrambleBar({
  scramble,
  algorithm,
  activeIndex = 0,
  onStepClick,
}: AlgorithmScrambleBarProps) {
  const tokens = algorithm?.trim().split(/\s+/).filter(Boolean) ?? []

  return (
    <div className="algorithm-scramble-bar">
      {/* Chỉ hiển thị dòng scramble khi prop được truyền: màn Học không có
          nút Tráo khối nên không được hiện "Chưa tráo khối". */}
      {scramble !== undefined && (
        <div className="scramble-row">
          <span className="row-label">Scramble</span>
          {scramble ? (
            <code>{scramble}</code>
          ) : (
            <span className="muted">Chưa tráo khối — bấm “Tráo khối” để bắt đầu.</span>
          )}
        </div>
      )}

      {tokens.length > 0 && (
        <div className="algorithm-block">
          <div className="step-summary">
            <span className="row-label">Thuật toán</span>
            <span aria-live="polite">
              {activeIndex >= tokens.length ? 'Hoàn thành!' : `${activeIndex} / ${tokens.length} nước`}
            </span>
          </div>
          <div className="algorithm-row" role="group" aria-label="Các nước của thuật toán">
            {tokens.map((token, index) => {
              const state =
                index < activeIndex ? ' done' : index === activeIndex ? ' active' : ''
              return (
                <button
                  key={`${token}-${index}`}
                  type="button"
                  className={`move-chip step-dot${state}`}
                  aria-label={`Tới nước ${index + 1}: ${token}`}
                  aria-current={index === activeIndex ? 'step' : undefined}
                  onClick={() => onStepClick?.(index)}
                  disabled={!onStepClick}
                >
                  {token}
                </button>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
