/**
 * src/cube3d/lessonFocus.ts
 *
 * Hàm thuần xác định tập vị trí cubie `(x,y,z)` thuộc giai đoạn đang học để
 * chế độ X-ray làm mờ các viên không liên quan, giữ sáng viên đích + 6 viên tâm.
 *
 * Dùng trực tiếp `FACELET_GEOMETRY` từ `shared/cubeEngine.ts`; không phụ thuộc
 * DOM hay Three.js nên chạy được cả trong unit test Node.
 */

import { FACELET_GEOMETRY } from '../../shared/cubeEngine'
import type { AlgorithmCategory, StickerColor } from '../../shared/types'

export type LessonFocusGroup =
  | 'cross'
  | 'first-layer'
  | 'second-layer'
  | 'f2l'
  | 'oll-cross'
  | 'oll-corners'
  | 'oll'
  | 'pll-corners'
  | 'pll-edges'
  | 'pll'
  | 'demo'

interface CubiePieceDescriptor {
  readonly key: string
  readonly kind: 'center' | 'edge' | 'corner'
  readonly faceletIndices: readonly number[]
}

export function positionKey(x: number, y: number, z: number): string {
  return `${x},${y},${z}`
}

function buildCubiePieces(): readonly CubiePieceDescriptor[] {
  const byKey = new Map<string, number[]>()
  for (const facelet of FACELET_GEOMETRY) {
    const key = positionKey(facelet.position.x, facelet.position.y, facelet.position.z)
    const list = byKey.get(key)
    if (list) list.push(facelet.index)
    else byKey.set(key, [facelet.index])
  }

  const pieces: CubiePieceDescriptor[] = []
  for (const [key, faceletIndices] of byKey.entries()) {
    const kind =
      faceletIndices.length === 1
        ? 'center'
        : faceletIndices.length === 2
          ? 'edge'
          : 'corner'
    pieces.push({ key, kind, faceletIndices })
  }
  return pieces
}

const CUBIE_PIECES = buildCubiePieces()

export const CENTER_POSITION_KEYS: readonly string[] = CUBIE_PIECES.filter(
  (piece) => piece.kind === 'center',
).map((piece) => piece.key)

export const ALL_CUBIE_POSITION_KEYS: readonly string[] = CUBIE_PIECES.map((piece) => piece.key)

const LESSON_FOCUS_BY_ID: Readonly<Record<string, LessonFocusGroup>> = {
  'basic-1-notation': 'demo',
  'basic-2-white-cross': 'cross',
  'basic-3-first-corners': 'first-layer',
  'basic-4-second-edges': 'second-layer',
  'basic-5-yellow-cross': 'oll-cross',
  'basic-6-yellow-align': 'oll',
  'basic-7-final-solve': 'pll',
  'inter-1-finger-tricks': 'demo',
  'inter-2-f2l-intro': 'f2l',
  'inter-3-lookahead': 'f2l',
  'inter-4-efficiency': 'demo',
  'inter-5-common-mistakes': 'demo',
  'adv-1-cfop-overview': 'demo',
  'adv-2-cross-bottom': 'cross',
  'adv-3-oll-2look': 'oll',
  'adv-4-pll-2look': 'pll',
}

const CATEGORY_TO_GROUP: Readonly<Record<string, LessonFocusGroup>> = {
  cross: 'cross',
  'first-layer': 'first-layer',
  'second-layer': 'second-layer',
  f2l: 'f2l',
  'oll-cross': 'oll-cross',
  'oll-corners': 'oll-corners',
  oll: 'oll',
  'pll-corners': 'pll-corners',
  'pll-edges': 'pll-edges',
  pll: 'pll',
  demo: 'demo',
}

export function resolveLessonFocusGroup(
  category: AlgorithmCategory | string | null | undefined,
  lessonId: string,
): LessonFocusGroup {
  if (category && Object.hasOwn(CATEGORY_TO_GROUP, category)) {
    return CATEGORY_TO_GROUP[category]
  }
  if (Object.hasOwn(LESSON_FOCUS_BY_ID, lessonId)) {
    return LESSON_FOCUS_BY_ID[lessonId]
  }
  return 'demo'
}

function matchesFocusGroup(
  piece: CubiePieceDescriptor,
  colors: readonly StickerColor[],
  group: LessonFocusGroup,
): boolean {
  if (piece.kind === 'center') return true

  switch (group) {
    case 'demo':
      return true
    case 'cross':
      return piece.kind === 'edge' && colors.includes('D')
    case 'first-layer':
      return colors.includes('D')
    case 'second-layer':
      return piece.kind === 'edge' && !colors.includes('U') && !colors.includes('D')
    case 'f2l':
      return (
        (piece.kind === 'corner' && colors.includes('D')) ||
        (piece.kind === 'edge' && !colors.includes('U') && !colors.includes('D'))
      )
    case 'oll-cross':
    case 'pll-edges':
      return piece.kind === 'edge' && colors.includes('U')
    case 'oll-corners':
    case 'pll-corners':
      return piece.kind === 'corner' && colors.includes('U')
    case 'oll':
    case 'pll':
      return colors.includes('U')
  }
}

/**
 * Trả về tập vị trí `"x,y,z"` (với x, y, z ∈ {-1, 0, 1}) của các cubie cần giữ
 * sáng trong chế độ X-ray. Luôn bao gồm đủ 6 viên tâm.
 */
export function getLessonFocusPositions(
  stateString: string,
  category: AlgorithmCategory | string | null | undefined,
  lessonId: string,
): ReadonlySet<string> {
  const group = resolveLessonFocusGroup(category, lessonId)
  if (stateString.length !== 54) {
    return new Set(group === 'demo' ? ALL_CUBIE_POSITION_KEYS : CENTER_POSITION_KEYS)
  }

  const focused = new Set<string>(CENTER_POSITION_KEYS)
  for (const piece of CUBIE_PIECES) {
    if (piece.kind === 'center') continue
    const colors = piece.faceletIndices.map((idx) => stateString[idx] as StickerColor)
    if (matchesFocusGroup(piece, colors, group)) {
      focused.add(piece.key)
    }
  }
  return focused
}
