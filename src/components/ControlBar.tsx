import { SPEEDS, type Speed } from '../cube3d/constants'

export interface ControlBarProps {
  speed: Speed
  onSpeedChange: (speed: Speed) => void
  onScramble: () => void
  onReset: () => void
  disabled?: boolean
  resetLabel?: string
}

/** Thanh điều khiển: khối ngẫu nhiên, đặt lại và chọn tốc độ animation. */
export default function ControlBar({
  speed,
  onSpeedChange,
  onScramble,
  onReset,
  disabled = false,
  resetLabel = 'Về Solved',
}: ControlBarProps) {
  return (
    <div className="control-bar">
      <div className="control-group">
        <button type="button" className="button" onClick={onScramble} disabled={disabled}>
          🎲 Ngẫu nhiên
        </button>
        <button type="button" className="button" onClick={onReset} disabled={disabled}>
          {resetLabel}
        </button>
      </div>

      <div className="speed-group" role="group" aria-label="Tốc độ xoay">
        {SPEEDS.map((value) => (
          <button
            key={value}
            type="button"
            className={`speed-button${value === speed ? ' active' : ''}`}
            aria-pressed={value === speed}
            onClick={() => onSpeedChange(value)}
            disabled={disabled}
          >
            {`${String(value).replace('.', ',')}×`}
          </button>
        ))}
      </div>
    </div>
  )
}
