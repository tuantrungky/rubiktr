import { useRef, type CSSProperties, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent } from 'react'
import { COLORBLIND_SYMBOLS, WCA_COLORS } from '../cube3d/constants'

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

/** Thứ tự strip: 6 mặt thuận (U D L R F B) rồi 6 mặt ngược (U' D' L' R' F' B'). */
export const STRIP_MOVE_TOKENS = [
  'U',
  'D',
  'L',
  'R',
  'F',
  'B',
  "U'",
  "D'",
  "L'",
  "R'",
  "F'",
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
  /** Hiện ký hiệu U D F B R L trên chấm màu để hỗ trợ phân biệt màu. */
  colorBlindMode?: boolean
  /** 'full': 12 nút U..B' (3×4); 'strip': dải 2×6 mobile / 1×12 ≥641px. */
  mode?: 'full' | 'strip'
}

const FACE_NAMES: Record<FaceKey, string> = {
  U: 'Trên',
  D: 'Dưới',
  L: 'Trái',
  R: 'Phải',
  F: 'Trước',
  B: 'Sau',
}

const STRIP_DRAG_THRESHOLD_PX = 10
const STRIP_DOUBLE_TAP_GUARD_MS = 30

export interface StripTapGuard {
  onPointerDown: (x: number, y: number) => void
  onPointerMove: (x: number, y: number) => void
  onPointerCancel: () => void
  consumeClick: (disabled: boolean, now?: number, isPointerClick?: boolean) => boolean
}

/** Bộ lọc tap vs drag (>10px) và chống double-fire (<30ms) cho dải nút xoay. */
export function createStripTapGuard(): StripTapGuard {
  let start: { x: number; y: number } | null = null
  let dragged = false
  let lastTapTime = 0

  return {
    onPointerDown(x: number, y: number) {
      start = { x, y }
      dragged = false
    },
    onPointerMove(x: number, y: number) {
      if (!start) return
      if (Math.hypot(x - start.x, y - start.y) > STRIP_DRAG_THRESHOLD_PX) {
        dragged = true
      }
    },
    onPointerCancel() {
      start = null
      dragged = false
    },
    consumeClick(disabled: boolean, now = Date.now(), isPointerClick = true) {
      const wasDragged = dragged
      dragged = false
      start = null
      if (wasDragged || disabled) return false
      if (isPointerClick && now - lastTapTime < STRIP_DOUBLE_TAP_GUARD_MS) {
        return false
      }
      if (isPointerClick) {
        lastTapTime = now
      }
      return true
    },
  }
}

function StripFacePad({
  onFaceMove,
  disabled = false,
  expectedToken = null,
  showKeyboardHints = true,
  keymap = DEFAULT_KEYMAP,
  colorBlindMode = false,
}: Omit<FacePadProps, 'mode'>) {
  const tapGuardRef = useRef<StripTapGuard | null>(null)
  if (!tapGuardRef.current) {
    tapGuardRef.current = createStripTapGuard()
  }

  const handlePointerDown = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return
    tapGuardRef.current?.onPointerDown(event.clientX, event.clientY)
  }

  const handlePointerMove = (event: ReactPointerEvent<HTMLButtonElement>) => {
    tapGuardRef.current?.onPointerMove(event.clientX, event.clientY)
  }

  const handlePointerCancel = () => {
    tapGuardRef.current?.onPointerCancel()
  }

  const handleClick = (token: FaceMoveToken, event: ReactMouseEvent<HTMLButtonElement>) => {
    const isPointerClick = event.detail > 0
    if (!tapGuardRef.current?.consumeClick(disabled, Date.now(), isPointerClick)) {
      return
    }
    onFaceMove(token)
  }

  return (
    <div className="face-pad face-pad-strip">
      <div className="face-strip" role="group" aria-label="Nút xoay mặt">
        {STRIP_MOVE_TOKENS.map((token) => {
          const face = faceForToken(token)
          const isPrime = token.endsWith("'")
          const isExpected = expectedToken === token
          const direction = isPrime
            ? 'ngược chiều kim đồng hồ'
            : 'theo chiều kim đồng hồ'
          const label = `Xoay mặt ${token} ${FACE_NAMES[face]} ${direction}${isExpected ? ', bước tiếp theo' : ''}`
          const hintKey = (keymap[token] || DEFAULT_KEYMAP[token]).toUpperCase()
          return (
            <div key={token} className="face-strip-item">
              <button
                type="button"
                className={`face-pad-tile face-strip-tile face-${face.toLowerCase()}${isExpected ? ' expected' : ''}${disabled ? ' is-busy' : ''}`}
                style={{ '--face-color': WCA_COLORS[face] } as CSSProperties}
                aria-label={label}
                aria-disabled={disabled ? 'true' : undefined}
                aria-current={isExpected ? 'step' : undefined}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerCancel={handlePointerCancel}
                onClick={(event) => handleClick(token, event)}
              >
                <span
                  className={`face-pad-dot${colorBlindMode ? ' is-colorblind' : ''}`}
                  data-symbol={colorBlindMode ? COLORBLIND_SYMBOLS[face] : undefined}
                  aria-hidden="true"
                />
                <span className="face-strip-label">
                  <span className="face-pad-token">{token}</span>
                  <span className="face-pad-dir" aria-hidden="true">
                    {isPrime ? '↺' : '↻'}
                  </span>
                </span>
                {isExpected ? <span className="face-strip-expected-dot" aria-hidden="true" /> : null}
              </button>
              {showKeyboardHints ? (
                <kbd className="face-strip-kbd" aria-hidden="true">
                  {isPrime ? `⇧${hintKey}` : hintKey}
                </kbd>
              ) : null}
            </div>
          )
        })}
      </div>
      <span className="sr-only" aria-live="polite">
        {expectedToken ? `Bước tiếp theo: ${expectedToken}` : ''}
      </span>
    </div>
  )
}

export default function FacePad({
  onFaceMove,
  disabled = false,
  expectedToken = null,
  showKeyboardHints = true,
  keymap = DEFAULT_KEYMAP,
  colorBlindMode = false,
  mode = 'full',
}: FacePadProps) {
  if (mode === 'strip') {
    return (
      <StripFacePad
        onFaceMove={onFaceMove}
        disabled={disabled}
        expectedToken={expectedToken}
        showKeyboardHints={showKeyboardHints}
        keymap={keymap}
        colorBlindMode={colorBlindMode}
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
                <span
                  className={`face-pad-dot${colorBlindMode ? ' is-colorblind' : ''}`}
                  data-symbol={colorBlindMode ? COLORBLIND_SYMBOLS[face] : undefined}
                  aria-hidden="true"
                />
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
