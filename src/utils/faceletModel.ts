import { WCA_COLORS } from '../cube3d/constants'

export const FACE_ORDER = ['U', 'R', 'F', 'D', 'L', 'B'] as const
export type FaceLetter = (typeof FACE_ORDER)[number]
export type PaletteColor = keyof typeof WCA_COLORS
export type PaintTool = PaletteColor | 'erase'

export const PALETTE_ORDER: readonly PaletteColor[] = ['U', 'D', 'L', 'R', 'F', 'B']
export const MOBILE_FACE_ORDER: readonly FaceLetter[] = ['U', 'D', 'L', 'R', 'F', 'B']
export const EMPTY = '.'

export const FACE_BASE_INDEX: Record<FaceLetter, number> = {
  U: 0,
  R: 9,
  F: 18,
  D: 27,
  L: 36,
  B: 45,
}

export const CENTER_INDEX: Record<FaceLetter, number> = {
  U: 4,
  R: 13,
  F: 22,
  D: 31,
  L: 40,
  B: 49,
}

export const OPPOSITE_FACE_PAIRS: readonly (readonly [FaceLetter, FaceLetter])[] = [
  ['U', 'D'],
  ['F', 'B'],
  ['L', 'R'],
]

export const CENTER_INDICES: ReadonlySet<number> = new Set<number>(Object.values(CENTER_INDEX))

export const FACE_GRID_PLACEMENT: readonly { face: FaceLetter; row: number; col: number }[] = [
  { face: 'U', row: 1, col: 2 },
  { face: 'L', row: 2, col: 1 },
  { face: 'F', row: 2, col: 2 },
  { face: 'R', row: 2, col: 3 },
  { face: 'B', row: 2, col: 4 },
  { face: 'D', row: 3, col: 2 },
]

export const FACE_LABELS_VI: Record<FaceLetter, string> = {
  U: 'Trên',
  R: 'Phải',
  F: 'Trước',
  D: 'Dưới',
  L: 'Trái',
  B: 'Sau',
}

export const FACE_EDITOR_LABELS: Record<FaceLetter, string> = {
  U: 'U (Trên)',
  R: 'R (Phải)',
  F: 'F (Trước)',
  D: 'D (Dưới)',
  L: 'L (Trái)',
  B: 'B (Sau)',
}

export const COLOR_NAMES: Record<PaletteColor, string> = {
  U: 'Vàng',
  D: 'Trắng',
  F: 'Xanh lá',
  B: 'Xanh dương',
  R: 'Đỏ',
  L: 'Cam',
}

export function isPaletteColor(value: string): value is PaletteColor {
  return value in WCA_COLORS
}

export function isCenterIndex(index: number): boolean {
  return CENTER_INDICES.has(index)
}

export function parseStickers(state: string): (PaletteColor | null)[] {
  const chars = [...state]
  return Array.from({ length: 54 }, (_, index) => {
    const char = chars[index] ?? EMPTY
    return isPaletteColor(char) ? char : null
  })
}

export function encodeStickers(stickers: readonly (PaletteColor | null)[]): string {
  return stickers.map((color) => color ?? EMPTY).join('')
}

export function countColors(
  stickers: readonly (PaletteColor | null)[],
): Record<PaletteColor, number> {
  const result: Record<PaletteColor, number> = { U: 0, D: 0, L: 0, R: 0, F: 0, B: 0 }
  for (const sticker of stickers) {
    if (sticker) result[sticker] += 1
  }
  return result
}

export function countFaceFilled(
  stickers: readonly (PaletteColor | null)[],
): Record<FaceLetter, number> {
  const result = {} as Record<FaceLetter, number>
  for (const face of FACE_ORDER) {
    const base = FACE_BASE_INDEX[face]
    let filled = 0
    for (let cell = 0; cell < 9; cell += 1) {
      if (stickers[base + cell] !== null) filled += 1
    }
    result[face] = filled
  }
  return result
}

/** Kiểm tra 6 viên tâm xác định được sơ đồ màu hợp lệ. */
export function validateCenters(stickers: readonly (PaletteColor | null)[]): string | null {
  const centers = {} as Record<FaceLetter, PaletteColor | null>
  for (const face of FACE_ORDER) centers[face] = stickers[CENTER_INDEX[face]]
  if (FACE_ORDER.some((face) => centers[face] === null)) {
    return 'Sáu viên tâm phải được tô màu để xác định sơ đồ màu.'
  }
  for (const [a, b] of OPPOSITE_FACE_PAIRS) {
    if (centers[a] === centers[b]) {
      return 'Màu tâm hai mặt đối diện không được trùng nhau (U/D, F/B, L/R). Bạn hãy kiểm tra lại nhé.'
    }
  }
  const unique = new Set(FACE_ORDER.map((face) => centers[face]))
  if (unique.size !== 6) {
    return 'Sáu viên tâm phải có 6 màu khác nhau để xác định sơ đồ màu.'
  }
  return null
}

/** Kiểm tra 54 ô màu có 6 viên tâm hợp lệ cho sơ đồ màu hay không. */
export function validateCenterScheme(state: string): string | null {
  return validateCenters(parseStickers(state))
}

/**
 * Kiểm tra trạng thái đã giải hợp lệ cho cả sơ đồ màu tùy chỉnh:
 * đủ 54 ô, 6 viên tâm khác màu nhau, các cặp mặt đối diện khác màu,
 * và toàn bộ 9 ô của mỗi mặt cùng màu với viên tâm mặt đó.
 */
export function isSolvedState(state: string): boolean {
  if ([...state].length !== 54) return false
  const stickers = parseStickers(state)
  if (stickers.some((sticker) => sticker === null)) return false
  if (validateCenters(stickers) !== null) return false
  for (const face of FACE_ORDER) {
    const centerColor = stickers[CENTER_INDEX[face]]
    const base = FACE_BASE_INDEX[face]
    for (let cell = 0; cell < 9; cell += 1) {
      if (stickers[base + cell] !== centerColor) return false
    }
  }
  return true
}

/** Tìm viên tâm khác đang dùng màu `color` (trừ vị trí `index`). */
export function findOtherCenterWithColor(
  stickers: readonly (PaletteColor | null)[],
  index: number,
  color: PaletteColor,
): number | null {
  for (const face of FACE_ORDER) {
    const centerIdx = CENTER_INDEX[face]
    if (centerIdx !== index && stickers[centerIdx] === color) {
      return centerIdx
    }
  }
  return null
}

export function getDuplicateCenterMessage(color: PaletteColor): string {
  return `Màu ${COLOR_NAMES[color]} đã dùng ở viên tâm khác — chọn màu khác.`
}

export interface PaintDiagnostics {
  emptyCount: number
  counts: Record<PaletteColor, number>
  centerError: string | null
  faceCounts: Record<FaceLetter, number>
  nextIncompleteFace: FaceLetter | null
}

export function getPaintDiagnostics(state: string): PaintDiagnostics {
  const stickers = parseStickers(state)
  const counts = countColors(stickers)
  const faceCounts = countFaceFilled(stickers)
  let emptyCount = 0
  for (const sticker of stickers) {
    if (sticker === null) emptyCount += 1
  }
  const nextIncompleteFace = FACE_ORDER.find((face) => faceCounts[face] < 9) ?? null
  return {
    emptyCount,
    counts,
    centerError: validateCenters(stickers),
    faceCounts,
    nextIncompleteFace,
  }
}

export interface PaintActionInput {
  stickers: readonly (PaletteColor | null)[]
  counts: Record<PaletteColor, number>
  index: number
  tool: PaintTool
  lockCenters?: boolean
  limitMessage?: string
}

export interface PaintActionResult {
  nextState: string
  changed: boolean
  error: string | null
}

export const CENTER_LOCKED_MESSAGE = 'Viên tâm cố định — không thể đổi màu.'

export function applyPaintAction({
  stickers,
  counts,
  index,
  tool,
  lockCenters = false,
  limitMessage = 'Mỗi màu tối đa 9 viên — dùng Tẩy để đổi màu.',
}: PaintActionInput): PaintActionResult {
  const currentState = encodeStickers(stickers)
  if (index < 0 || index >= 54) {
    return { nextState: currentState, changed: false, error: null }
  }
  if (lockCenters && isCenterIndex(index)) {
    return {
      nextState: currentState,
      changed: false,
      error: CENTER_LOCKED_MESSAGE,
    }
  }
  const current = stickers[index]
  if (tool === 'erase') {
    if (current === null) {
      return { nextState: currentState, changed: false, error: null }
    }
    const next = [...stickers]
    next[index] = null
    return { nextState: encodeStickers(next), changed: true, error: null }
  }
  if (current === tool) {
    return { nextState: currentState, changed: false, error: null }
  }
  if (isCenterIndex(index) && findOtherCenterWithColor(stickers, index, tool) !== null) {
    return {
      nextState: currentState,
      changed: false,
      error: getDuplicateCenterMessage(tool),
    }
  }
  if (counts[tool] >= 9) {
    return { nextState: currentState, changed: false, error: limitMessage }
  }
  const next = [...stickers]
  next[index] = tool
  return { nextState: encodeStickers(next), changed: true, error: null }
}
