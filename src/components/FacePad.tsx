import type { CSSProperties } from 'react'
import { WCA_COLORS } from '../cube3d/constants'

export const FACE_MOVE_TOKENS = [
  'U',
  "U'",
  'D',
  "D'",
  'L',
  "L'",
  'R',
  "R'",
  'F',
  "F'",
  'B',
  "B'",
] as const

export type FaceMoveToken = (typeof FACE_MOVE_TOKENS)[number]

type FaceKey = keyof typeof WCA_COLORS

const FACE_NAMES: Record<FaceKey, string> = {
  U: 'U Trên',
  D: 'D Dưới',
  L: 'L Trái',
  R: 'R Phải',
  F: 'F Trước',
  B: 'B Sau',
}

/**
 * Mapper phím thuần: chữ hoa = theo chiều kim đồng hồ, chữ thường = ngược
 * (prime). Auto-repeat/phím tắt trình duyệt do handler ở App chặn trước khi
 * gọi mapper này; mapper tự nó không có state.
 */
export function moveForKey(key: string): FaceMoveToken | null {
  if (key.length !== 1) return null
  if (/^[UDLRFB]$/.test(key)) return key as FaceMoveToken
  if (/^[udlrfb]$/.test(key)) return `${key.toUpperCase()}'` as FaceMoveToken
  return null
}

export interface FacePadProps {
  onFaceMove: (token: FaceMoveToken) => void
  disabled?: boolean
  expectedToken?: string | null
  showKeyboardHints?: boolean
}

/** Bàn phím xoay mặt: 12 nút U/U' … B/B', bấm là gọi onFaceMove đúng một lần. */
export default function FacePad({
  onFaceMove,
  disabled = false,
  expectedToken = null,
  showKeyboardHints = true,
}: FacePadProps) {
  return (
    <div className="face-pad">
      <div className="face-pad-grid" role="group" aria-label="Nút xoay mặt">
        {FACE_MOVE_TOKENS.map((token) => {
          const face = token.charAt(0) as FaceKey
          const isPrime = token.endsWith("'")
          const isExpected = expectedToken === token
          const direction = isPrime
            ? 'ngược chiều kim đồng hồ'
            : 'theo chiều kim đồng hồ'
          const label = `Xoay mặt ${FACE_NAMES[face]} ${token} ${direction}${isExpected ? ', bước tiếp theo' : ''}`
          return (
            <button
              key={token}
              type="button"
              className={`face-pad-tile face-${face.toLowerCase()}${isExpected ? ' expected' : ''}`}
              style={{ '--face-color': WCA_COLORS[face] } as CSSProperties}
              aria-label={label}
              disabled={disabled}
              onClick={() => {
                if (disabled) return
                onFaceMove(token)
              }}
            >
              <span className="face-pad-dot" aria-hidden="true" />
              <span className="face-pad-token">{token}</span>
              <span className="face-pad-dir" aria-hidden="true">
                {isPrime ? '↺' : '↻'}
              </span>
              <span className="face-pad-name">{FACE_NAMES[face]}</span>
              {showKeyboardHints ? (
                <kbd aria-hidden="true">{isPrime ? `Shift+${face}` : face}</kbd>
              ) : null}
            </button>
          )
        })}
      </div>

      <details className="keyboard-help">
        <summary>⌨️ Phím tắt bàn phím</summary>
        <p>
          Bấm U D L R F B để xoay theo chiều kim đồng hồ; phím thường u d l r f b (= Shift +
          phím) để xoay ngược như R&apos;. Bấm R hai lần = R2. Trên điện thoại, bấm các nút
          mặt.
        </p>
      </details>
    </div>
  )
}
