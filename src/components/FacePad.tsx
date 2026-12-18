import { useEffect, useRef, type CSSProperties, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent } from 'react'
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

export type FaceKey = 'U' | 'D' | 'L' | 'R' | 'F' | 'B'

/** Sáu mặt theo thứ tự hiển thị trong bảng phím tắt. */
export const FACE_KEY_ORDER: readonly FaceKey[] = ['U', 'D', 'L', 'R', 'F', 'B']

/** Tên tiếng Việt đầy đủ của 6 mặt. */
export const FACE_KEY_NAMES: Record<FaceKey, string> = {
  U: 'U Mặt trên',
  D: 'D Mặt dưới',
  L: 'L Trái',
  R: 'R Phải',
  F: 'F Trước',
  B: 'B Sau',
}

/** Mỗi token (kể cả token prime) ánh xạ tới một phím ký tự đơn. */
export type KeyMap = Record<FaceMoveToken, string>

/**
 * Bảng phím mặc định WASD+FX: W A S D F X ứng với U L F R B D
 * (W=trên, A=trái, S=trước, D=phải, F=sau, X=dưới).
 * Chữ thường = xoay theo chiều kim đồng hồ; giữ Shift = xoay ngược (prime).
 */
export const DEFAULT_KEYMAP: KeyMap = {
  U: 'w',
  "U'": 'w',
  D: 'x',
  "D'": 'x',
  L: 'a',
  "L'": 'a',
  R: 'd',
  "R'": 'd',
  F: 's',
  "F'": 's',
  B: 'f',
  "B'": 'f',
}

const KEY_PATTERN = /^[a-z0-9]$/

export function faceForToken(token: FaceMoveToken): FaceKey {
  return token.charAt(0) as FaceKey
}

/** Lấy phím gốc (không phân biệt prime) đang gán cho một mặt. */
export function keyForFace(keymap: KeyMap, face: FaceKey): string {
  return (keymap[face] || DEFAULT_KEYMAP[face]).toLowerCase()
}

/** Tạo keymap mới từ phím gốc của 6 mặt (token prime dùng chung phím + Shift). */
export function makeKeyMap(faceKeys: Partial<Record<FaceKey, string>>): KeyMap {
  const next: KeyMap = { ...DEFAULT_KEYMAP }
  for (const face of FACE_KEY_ORDER) {
    const raw = faceKeys[face]
    const key = typeof raw === 'string' && KEY_PATTERN.test(raw.toLowerCase())
      ? raw.toLowerCase()
      : DEFAULT_KEYMAP[face]
    next[face] = key
    next[`${face}'` as FaceMoveToken] = key
  }
  return next
}

/** Chuẩn hoá dữ liệu bảng phím đã lưu; trả null nếu không hợp lệ/trùng phím. */
export function parseKeyMap(value: unknown): KeyMap | null {
  if (!value || typeof value !== 'object') return null
  const record = value as Record<string, unknown>
  const faceKeys: Partial<Record<FaceKey, string>> = {}
  const seen = new Set<string>()
  for (const face of FACE_KEY_ORDER) {
    const raw = record[face] ?? record[`${face}'`]
    if (typeof raw !== 'string') return null
    const key = raw.toLowerCase()
    if (!KEY_PATTERN.test(key) || seen.has(key)) return null
    seen.add(key)
    faceKeys[face] = key
  }
  return makeKeyMap(faceKeys)
}

/**
 * Mapper phím thuần dựa trên keymap: so khớp không phân biệt hoa/thường.
 * Chữ thường (hoặc shiftKey=false) = theo chiều kim đồng hồ; chữ hoa
 * (hoặc shiftKey=true) = prime (ngược chiều kim đồng hồ).
 */
export function moveForKey(
  key: string,
  keymap: KeyMap = DEFAULT_KEYMAP,
  shiftKey?: boolean,
): FaceMoveToken | null {
  if (key.length !== 1) return null
  const lower = key.toLowerCase()
  if (!KEY_PATTERN.test(lower)) return null

  const face = FACE_KEY_ORDER.find((candidate) => keyForFace(keymap, candidate) === lower)
  if (!face) return null

  const isPrime = shiftKey ?? (key !== lower)
  return (isPrime ? `${face}'` : face) as FaceMoveToken
}

export interface FacePadProps {
  onFaceMove: (token: string) => void
  disabled?: boolean
  expectedToken?: string | null
  showKeyboardHints?: boolean
  keymap?: KeyMap
  /** 'full': 12 nút U..B'; 'compact': 6 nút gộp (1 click=R, 2 click=R2, giữ=R'). */
  mode?: 'full' | 'compact'
}

const FACE_NAMES: Record<FaceKey, string> = {
  U: 'Trên',
  D: 'Dưới',
  L: 'Trái',
  R: 'Phải',
  F: 'Trước',
  B: 'Sau',
}

const DOUBLE_CLICK_MS = 280
const HOLD_PRIME_MS = 350

/** Bàn phím xoay mặt: 12 nút U/U' … B/B', hoặc 6 nút gộp khi mode='compact'. */
function CompactFacePad({
  onFaceMove,
  disabled = false,
  expectedToken = null,
  showKeyboardHints = true,
  keymap = DEFAULT_KEYMAP,
}: Omit<FacePadProps, 'mode'>) {
  const pendingClickRef = useRef<Partial<Record<FaceKey, number>>>({})
  const holdTimerRef = useRef<Partial<Record<FaceKey, number>>>({})
  const holdFiredRef = useRef<Partial<Record<FaceKey, boolean>>>({})

  useEffect(
    () => () => {
      for (const timer of Object.values(pendingClickRef.current)) {
        if (timer !== undefined) window.clearTimeout(timer)
      }
      for (const timer of Object.values(holdTimerRef.current)) {
        if (timer !== undefined) window.clearTimeout(timer)
      }
    },
    [],
  )

  const clearTimers = (face: FaceKey) => {
    const clickTimer = pendingClickRef.current[face]
    if (clickTimer !== undefined) {
      window.clearTimeout(clickTimer)
      delete pendingClickRef.current[face]
    }
    const holdTimer = holdTimerRef.current[face]
    if (holdTimer !== undefined) {
      window.clearTimeout(holdTimer)
      delete holdTimerRef.current[face]
    }
  }

  const handleCompactPointerDown = (face: FaceKey, event: ReactPointerEvent<HTMLButtonElement>) => {
    if (disabled) return
    if (event.pointerType === 'mouse' && event.button !== 0) return
    holdFiredRef.current[face] = false
    const existingHold = holdTimerRef.current[face]
    if (existingHold !== undefined) window.clearTimeout(existingHold)
    holdTimerRef.current[face] = window.setTimeout(() => {
      delete holdTimerRef.current[face]
      const pending = pendingClickRef.current[face]
      if (pending !== undefined) {
        window.clearTimeout(pending)
        delete pendingClickRef.current[face]
      }
      holdFiredRef.current[face] = true
      onFaceMove(`${face}'`)
    }, HOLD_PRIME_MS)
  }

  const handleCompactPointerCancel = (face: FaceKey) => {
    const holdTimer = holdTimerRef.current[face]
    if (holdTimer !== undefined) {
      window.clearTimeout(holdTimer)
      delete holdTimerRef.current[face]
    }
  }

  const handleCompactClick = (face: FaceKey, event: ReactMouseEvent<HTMLButtonElement>) => {
    if (disabled) return
    const holdTimer = holdTimerRef.current[face]
    if (holdTimer !== undefined) {
      window.clearTimeout(holdTimer)
      delete holdTimerRef.current[face]
    }
    if (holdFiredRef.current[face]) {
      holdFiredRef.current[face] = false
      return
    }
    if (event.shiftKey) {
      clearTimers(face)
      onFaceMove(`${face}'`)
      return
    }
    if (pendingClickRef.current[face] !== undefined) {
      window.clearTimeout(pendingClickRef.current[face])
      delete pendingClickRef.current[face]
      onFaceMove(`${face}2`)
      return
    }
    pendingClickRef.current[face] = window.setTimeout(() => {
      delete pendingClickRef.current[face]
      onFaceMove(face)
    }, DOUBLE_CLICK_MS)
  }

  return (
    <div className="face-pad face-pad-compact">
      <div className="face-pad-grid face-pad-grid-compact" role="group" aria-label="Nút xoay mặt nhanh">
        {FACE_KEY_ORDER.map((face) => {
          const hintKey = keyForFace(keymap, face).toUpperCase()
          const isExpected =
            expectedToken === face || expectedToken === `${face}'` || expectedToken === `${face}2`
          return (
            <div key={face} className="face-pad-tile-wrap">
              <button
                type="button"
                className={`face-pad-tile face-pad-tile-compact face-${face.toLowerCase()}${isExpected ? ' expected' : ''}`}
                style={{ '--face-color': WCA_COLORS[face] } as CSSProperties}
                aria-label={`Xoay mặt ${face} ${FACE_NAMES[face]} (1 chạm xoay thuận, 2 chạm 180°, giữ xoay ngược)`}
                disabled={disabled}
                onPointerDown={(e) => handleCompactPointerDown(face, e)}
                onPointerUp={() => handleCompactPointerCancel(face)}
                onPointerCancel={() => handleCompactPointerCancel(face)}
                onPointerLeave={() => handleCompactPointerCancel(face)}
                onClick={(e) => handleCompactClick(face, e)}
              >
                <span className="face-pad-dot" aria-hidden="true" />
                <span className="face-pad-token">{face}</span>{' '}
                <span className="face-pad-name">{FACE_NAMES[face]}</span>
              </button>
              {showKeyboardHints ? <kbd aria-hidden="true">{hintKey}</kbd> : null}
            </div>
          )
        })}
      </div>
      <p className="muted face-pad-gesture-hint">
        1 chạm = xoay thuận · 2 chạm nhanh = 180° (R2) · Giữ = xoay ngược (R&apos;)
      </p>
    </div>
  )
}

export default function FacePad({
  onFaceMove,
  disabled = false,
  expectedToken = null,
  showKeyboardHints = true,
  keymap = DEFAULT_KEYMAP,
  mode = 'full',
}: FacePadProps) {
  if (mode === 'compact') {
    return (
      <CompactFacePad
        onFaceMove={onFaceMove}
        disabled={disabled}
        expectedToken={expectedToken}
        showKeyboardHints={showKeyboardHints}
        keymap={keymap}
      />
    )
  }

  const hintKeys = FACE_KEY_ORDER.map((face) => keyForFace(keymap, face).toUpperCase())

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
          const label = `Xoay mặt ${token} ${FACE_NAMES[face]} ${direction}${isExpected ? ', bước tiếp theo' : ''}`
          const hintKey = (keymap[token] || DEFAULT_KEYMAP[token]).toUpperCase()
          return (
            <div key={token} className="face-pad-tile-wrap">
              <button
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
                <span className="face-pad-token">{token}</span>{' '}
                <span className="face-pad-dir" aria-hidden="true">
                  {isPrime ? '↺' : '↻'}
                </span>{' '}
                <span className="face-pad-name">{FACE_NAMES[face]}</span>
                {isPrime ? (
                  <>
                    {' '}
                    <span className="face-pad-prime-label" aria-hidden="true">
                      ngược
                    </span>
                  </>
                ) : null}
              </button>
              {isExpected ? (
                <span className="face-pad-expected-badge" aria-hidden="true">
                  Làm bước này
                </span>
              ) : null}
              {showKeyboardHints ? (
                <kbd aria-hidden="true">{isPrime ? `Shift+${hintKey}` : hintKey}</kbd>
              ) : null}
            </div>
          )
        })}
      </div>

      {showKeyboardHints ? (
        <details className="keyboard-help">
          <summary>⌨️ Phím tắt bàn phím</summary>
          <p>
            Bấm {hintKeys.join(' ')} để xoay 6 mặt theo chiều kim đồng hồ; giữ Shift + phím để
            xoay ngược như R&apos;. Bấm cùng một phím hai lần = xoay nửa vòng. Trên điện thoại,
            bấm các nút mặt. Có thể đổi phím trong mục Phím tắt xoay mặt.
          </p>
        </details>
      ) : null}
    </div>
  )
}
