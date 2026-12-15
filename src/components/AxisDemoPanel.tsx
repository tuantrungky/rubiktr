import { useState, type CSSProperties } from 'react'
import { WCA_COLORS } from '../cube3d/constants'
import type { FaceMoveToken } from './FacePad'

type AxisFace = 'U' | 'F' | 'L' | 'R' | 'D' | 'B'

interface AxisDemoItem {
  readonly face: AxisFace
  /** Tên mặt theo góc nhìn, dùng trong nhãn đọc màn hình. */
  readonly name: string
  /** Góc nhìn để xác định chiều kim đồng hồ của mặt đó. */
  readonly viewpoint: string
}

/** Đúng thứ tự yêu cầu: U, F, L, R, D, B. */
const AXIS_DEMO_ITEMS: readonly AxisDemoItem[] = [
  { face: 'U', name: 'mặt trên', viewpoint: 'nhìn từ trên' },
  { face: 'F', name: 'mặt trước', viewpoint: 'nhìn từ phía trước' },
  { face: 'L', name: 'mặt trái', viewpoint: 'nhìn từ bên trái' },
  { face: 'R', name: 'mặt phải', viewpoint: 'nhìn từ bên phải' },
  { face: 'D', name: 'mặt dưới', viewpoint: 'nhìn từ dưới' },
  { face: 'B', name: 'mặt sau', viewpoint: 'nhìn từ phía sau' },
]

export interface AxisDemoPanelProps {
  /** Gọi với token move tương ứng ('U', "U'", 'F', ...). */
  onMove: (token: FaceMoveToken) => void
  /** Khóa nút khi khối đang animation. */
  disabled?: boolean
}

/**
 * Panel demo trục: 6 nút xoay từng mặt U/F/L/R/D/B kèm tùy chọn đảo chiều.
 * Chỉ hiển thị và gọi move; quy ước trục vẫn do AXIS_CONVENTION quyết định.
 */
export default function AxisDemoPanel({ onMove, disabled = false }: AxisDemoPanelProps) {
  const [reversed, setReversed] = useState(false)

  return (
    <div className="axis-demo">
      <div className="axis-demo-head">
        <span className="axis-demo-title">Xoay từng trục</span>
        <label className="axis-demo-reverse">
          <input
            type="checkbox"
            checked={reversed}
            disabled={disabled}
            onChange={(event) => setReversed(event.target.checked)}
          />
          <span>Xoay ngược ↺</span>
        </label>
      </div>

      <div className="axis-demo-grid" role="group" aria-label="Nút xoay từng trục U F L R D B">
        {AXIS_DEMO_ITEMS.map(({ face, name, viewpoint }) => {
          const token = (reversed ? `${face}'` : face) as FaceMoveToken
          const direction = reversed ? 'ngược chiều kim đồng hồ' : 'theo chiều kim đồng hồ'
          const label = `Xoay ${name} ${face} ${direction} ${viewpoint}`
          return (
            <button
              key={face}
              type="button"
              className="axis-demo-button"
              style={{ '--face-color': WCA_COLORS[face] } as CSSProperties}
              aria-label={label}
              disabled={disabled}
              onClick={() => {
                if (disabled) return
                onMove(token)
              }}
            >
              <span className="axis-demo-dot" aria-hidden="true" />
              <span className="axis-demo-token" aria-hidden="true">
                {face}
              </span>
              <span className="axis-demo-dir" aria-hidden="true">
                {reversed ? '↺' : '↻'}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
