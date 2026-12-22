/**
 * Bộ giải Rubik 3x3 theo phương pháp sơ cấp (beginner layer-by-layer).
 *
 * Nhận trạng thái 54 sticker do người dùng tô màu (theo thứ tự U R F D L B)
 * và sơ đồ màu (màu tâm của từng mặt). Trả về danh sách move để đưa khối về
 * đúng sơ đồ màu đó. Mọi bước đều deterministic và có kiểm chứng trạng thái
 * hợp lệ trước khi giải.
 */

import {
  AXIS_CONVENTION,
  CubeEngine,
  FACELET_GEOMETRY,
  FACE_ORDER,
  SOLVED_STATE_STRING,
  invertAlgorithm,
  rotateVecAroundAxis,
} from '../../shared/cubeEngine.ts'
import { parseMoves } from '../../shared/notation.ts'
import type { BaseMove, Face, Move, StickerColor, Vec3 } from '../../shared/types.ts'

export type MoveToken = string

/** Màu tâm (theo ký hiệu màu WCA) của từng mặt. */
export type ColorScheme = Record<Face, StickerColor>

export const DEFAULT_SCHEME: ColorScheme = {
  U: 'U',
  R: 'R',
  F: 'F',
  D: 'D',
  L: 'L',
  B: 'B',
}

export class SolveError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'SolveError'
  }
}

const COLOR_SET = new Set<string>(FACE_ORDER)
const CENTER_INDEX: Record<Face, number> = {
  U: 4,
  R: 13,
  F: 22,
  D: 31,
  L: 40,
  B: 49,
}

function normalizeStickers(input: string | readonly string[]): string {
  const chars = typeof input === 'string' ? [...input] : [...input]
  if (chars.length !== 54) {
    throw new SolveError(`Trạng thái khối phải có đúng 54 viên màu (nhận ${chars.length}).`)
  }
  for (const char of chars) {
    if (!COLOR_SET.has(char)) {
      throw new SolveError(`Màu "${char}" không hợp lệ. Chỉ dùng 6 màu WCA: U, D, L, R, F, B.`)
    }
  }
  return chars.join('')
}

/** Suy ra sơ đồ màu từ 6 viên tâm của trạng thái đã tô. */
export function deriveScheme(stickers54: string | readonly string[]): ColorScheme {
  const state = normalizeStickers(stickers54)
  return {
    U: state[CENTER_INDEX.U] as StickerColor,
    R: state[CENTER_INDEX.R] as StickerColor,
    F: state[CENTER_INDEX.F] as StickerColor,
    D: state[CENTER_INDEX.D] as StickerColor,
    L: state[CENTER_INDEX.L] as StickerColor,
    B: state[CENTER_INDEX.B] as StickerColor,
  }
}

function normalizeScheme(scheme: unknown, stickers: string): ColorScheme {
  if (scheme === undefined || scheme === null) {
    return deriveScheme(stickers)
  }
  if (typeof scheme === 'object' && !Array.isArray(scheme)) {
    const record = scheme as Record<string, unknown>
    const result = {} as ColorScheme
    for (const face of FACE_ORDER) {
      const value = record[face]
      if (typeof value !== 'string' || !COLOR_SET.has(value)) {
        throw new SolveError(`Sơ đồ màu thiếu hoặc sai màu cho mặt ${face}.`)
      }
      result[face] = value as StickerColor
    }
    return result
  }
  throw new SolveError('Sơ đồ màu phải là đối tượng gán màu cho 6 mặt U, D, L, R, F, B.')
}

function validateSchemeColors(scheme: ColorScheme): void {
  const oppositePairs: [Face, Face][] = [
    ['U', 'D'],
    ['F', 'B'],
    ['L', 'R'],
  ]
  for (const [a, b] of oppositePairs) {
    if (scheme[a] === scheme[b]) {
      throw new SolveError(
        'Màu tâm hai mặt đối diện không được trùng nhau (U/D, F/B, L/R). Bạn hãy kiểm tra lại 6 viên tâm nhé.',
      )
    }
  }
  const all = new Set(FACE_ORDER.map((face) => scheme[face]))
  if (all.size !== 6) {
    throw new SolveError(
      'Sáu màu tâm phải là 6 màu khác nhau để xác định sơ đồ màu của khối.',
    )
  }
}

/** Chuyển màu người dùng tô thành chữ cái mặt chuẩn (màu tâm = màu mặt). */
function canonicalize(stickers: string, scheme: ColorScheme): string {
  const colorToFace = new Map<string, Face>()
  for (const face of FACE_ORDER) {
    colorToFace.set(scheme[face], face)
  }
  let out = ''
  for (const color of stickers) {
    const face = colorToFace.get(color)
    if (!face) {
      throw new SolveError(`Màu "${color}" không có trong sơ đồ màu đã chọn.`)
    }
    out += face
  }
  // Kiểm tra tâm thực tế khớp sơ đồ màu.
  for (const face of FACE_ORDER) {
    if (out[CENTER_INDEX[face]] !== face) {
      throw new SolveError('Màu tâm không khớp với sơ đồ màu đã chọn.')
    }
  }
  return out
}

/* -------------------------------------------------------------------------- */
/*                       Kiểm tra trạng thái khối hợp lệ                       */
/* -------------------------------------------------------------------------- */

interface CornerSlotDef {
  readonly position: Vec3
  /** Thứ tự 3 mặt quanh góc (bắt đầu bằng mặt U/D, cùng chiều kim đồng hồ). */
  readonly faces: readonly [Face, Face, Face]
}

const CORNER_SLOTS: readonly CornerSlotDef[] = [
  { position: { x: 1, y: 1, z: 1 }, faces: ['U', 'R', 'F'] },
  { position: { x: -1, y: 1, z: 1 }, faces: ['U', 'F', 'L'] },
  { position: { x: -1, y: 1, z: -1 }, faces: ['U', 'L', 'B'] },
  { position: { x: 1, y: 1, z: -1 }, faces: ['U', 'B', 'R'] },
  { position: { x: 1, y: -1, z: 1 }, faces: ['D', 'F', 'R'] },
  { position: { x: -1, y: -1, z: 1 }, faces: ['D', 'L', 'F'] },
  { position: { x: -1, y: -1, z: -1 }, faces: ['D', 'B', 'L'] },
  { position: { x: 1, y: -1, z: -1 }, faces: ['D', 'R', 'B'] },
]

interface EdgeSlotDef {
  readonly position: Vec3
  readonly faces: readonly [Face, Face]
}

function countNonZero(v: Vec3): number {
  return (v.x !== 0 ? 1 : 0) + (v.y !== 0 ? 1 : 0) + (v.z !== 0 ? 1 : 0)
}

const EDGE_SLOTS: readonly EdgeSlotDef[] = [
  { position: { x: 0, y: 1, z: 1 }, faces: ['U', 'F'] },
  { position: { x: 1, y: 1, z: 0 }, faces: ['U', 'R'] },
  { position: { x: 0, y: 1, z: -1 }, faces: ['U', 'B'] },
  { position: { x: -1, y: 1, z: 0 }, faces: ['U', 'L'] },
  { position: { x: 1, y: 0, z: 1 }, faces: ['F', 'R'] },
  { position: { x: 1, y: 0, z: -1 }, faces: ['B', 'R'] },
  { position: { x: -1, y: 0, z: -1 }, faces: ['B', 'L'] },
  { position: { x: -1, y: 0, z: 1 }, faces: ['F', 'L'] },
  { position: { x: 0, y: -1, z: 1 }, faces: ['D', 'F'] },
  { position: { x: 1, y: -1, z: 0 }, faces: ['D', 'R'] },
  { position: { x: 0, y: -1, z: -1 }, faces: ['D', 'B'] },
  { position: { x: -1, y: -1, z: 0 }, faces: ['D', 'L'] },
]

function samePos(a: Vec3, b: Vec3): boolean {
  return a.x === b.x && a.y === b.y && a.z === b.z
}

function faceletIndexAt(position: Vec3, face: Face): number {
  const geometry = FACELET_GEOMETRY.find(
    (g) => samePos(g.position, position) && g.face === face,
  )
  if (!geometry) {
    throw new SolveError('Lỗi hình học facelet nội bộ.')
  }
  return geometry.index
}

function setKey(colors: readonly string[]): string {
  return [...colors].sort().join('')
}

interface ParsedCubies {
  readonly cornerPerm: number[]
  readonly cornerOri: number[]
  readonly edgePerm: number[]
  readonly edgeOri: number[]
}

function parseCubies(state: string): ParsedCubies {
  const cornerHomeBySet = new Map<string, number>()
  CORNER_SLOTS.forEach((slot, index) => {
    cornerHomeBySet.set(setKey(slot.faces), index)
  })
  const edgeHomeBySet = new Map<string, number>()
  EDGE_SLOTS.forEach((slot, index) => {
    edgeHomeBySet.set(setKey(slot.faces), index)
  })

  const cornerPerm: number[] = []
  const cornerOri: number[] = []
  for (const slot of CORNER_SLOTS) {
    const colors = slot.faces.map((face) => state[faceletIndexAt(slot.position, face)])
    const home = cornerHomeBySet.get(setKey(colors))
    if (home === undefined) {
      throw new SolveError(
        'Trạng thái khối không hợp lệ: có viên góc mang màu không thể xuất hiện trên khối Rubik thật.',
      )
    }
    const homeDef = CORNER_SLOTS[home]
    const udColor = homeDef.faces[0] === 'U' || homeDef.faces[0] === 'D' ? homeDef.faces[0] : undefined
    if (!udColor) throw new SolveError('Lỗi dữ liệu góc nội bộ.')
    const ori = colors.indexOf(udColor)
    if (ori < 0) {
      throw new SolveError('Trạng thái khối không hợp lệ: viên góc thiếu màu U/D.')
    }
    cornerPerm.push(home)
    cornerOri.push(ori)
  }

  const edgePerm: number[] = []
  const edgeOri: number[] = []
  for (const slot of EDGE_SLOTS) {
    const colors = slot.faces.map((face) => state[faceletIndexAt(slot.position, face)])
    const home = edgeHomeBySet.get(setKey(colors))
    if (home === undefined) {
      throw new SolveError(
        'Trạng thái khối không hợp lệ: có viên cạnh mang cặp màu không thể có trên khối Rubik thật.',
      )
    }
    const homeDef = EDGE_SLOTS[home]
    const ori = colors[0] === homeDef.faces[0] ? 0 : 1
    edgePerm.push(home)
    edgeOri.push(ori)
  }

  return { cornerPerm, cornerOri, edgePerm, edgeOri }
}

function permutationParity(perm: readonly number[]): number {
  let parity = 0
  for (let i = 0; i < perm.length; i += 1) {
    for (let j = i + 1; j < perm.length; j += 1) {
      if (perm[i] > perm[j]) parity ^= 1
    }
  }
  return parity
}

function validateSolvable(state: string): void {
  const counts = new Map<string, number>()
  for (const char of state) counts.set(char, (counts.get(char) ?? 0) + 1)
  for (const color of FACE_ORDER) {
    if (counts.get(color) !== 9) {
      throw new SolveError('Mỗi màu chỉ có 9 viên — khối chưa đủ màu để giải.')
    }
  }
  for (const face of FACE_ORDER) {
    if (state[CENTER_INDEX[face]] !== face) {
      throw new SolveError(
        'Màu tâm của 6 mặt phải khác nhau và xác định đúng sơ đồ màu.',
      )
    }
  }

  const { cornerPerm, cornerOri, edgePerm, edgeOri } = parseCubies(state)
  if (new Set(cornerPerm).size !== 8 || new Set(edgePerm).size !== 12) {
    throw new SolveError('Trạng thái khối không hợp lệ: có viên bị trùng hoặc thiếu.')
  }
  const cornerSum = cornerOri.reduce((sum, value) => sum + value, 0)
  if (cornerSum % 3 !== 0) {
    throw new SolveError(
      'Trạng thái khối không thể giải được: có viên góc bị xoắn sai (tổng hướng góc không chia hết cho 3).',
    )
  }
  const edgeSum = edgeOri.reduce((sum, value) => sum + value, 0)
  if (edgeSum % 2 !== 0) {
    throw new SolveError(
      'Trạng thái khối không thể giải được: có viên cạnh bị lật sai (tổng hướng cạnh là số lẻ).',
    )
  }
  if (permutationParity(cornerPerm) !== permutationParity(edgePerm)) {
    throw new SolveError(
      'Trạng thái khối không thể giải được: hoán vị góc và cạnh lệch tính chẵn lẻ (không thể tạo bằng các nước xoay hợp lệ).',
    )
  }
}

/* -------------------------------------------------------------------------- */
/*                         Áp dụng move & ghi lại lời giải                     */
/* -------------------------------------------------------------------------- */

function tokenize(moves: readonly Move[]): string[] {
  return moves.map((move) => move.token)
}

function parseTokens(notation: string): string[] {
  return tokenize(parseMoves(notation))
}

function applyTokens(cube: CubeEngine, tokens: readonly string[], output: string[]): void {
  for (const token of tokens) {
    cube.applyMove(token)
    output.push(token)
  }
}

function applyNotation(cube: CubeEngine, notation: string, output: string[]): void {
  applyTokens(cube, parseTokens(notation), output)
}

/* -------------------------------------------------------------------------- */
/*                       Giai đoạn 1: chữ thập trắng (D)                       */
/* -------------------------------------------------------------------------- */

const EDGE_GEOMS = FACELET_GEOMETRY.filter((g) => countNonZero(g.position) === 2)
const EDGE_SLOT_BY_GEOMETRY_INDEX = new Map<number, number>()
EDGE_GEOMS.forEach((g, index) => EDGE_SLOT_BY_GEOMETRY_INDEX.set(g.index, index))
const EDGE_SLOT_BY_KEY = new Map<string, number>()
EDGE_GEOMS.forEach((g, index) => {
  EDGE_SLOT_BY_KEY.set(
    `${g.position.x},${g.position.y},${g.position.z}|${g.normal.x},${g.normal.y},${g.normal.z}`,
    index,
  )
})

const FACE_BASES: readonly BaseMove[] = ['U', 'D', 'L', 'R', 'F', 'B']
const MOVE_TOKENS: readonly { token: string; base: BaseMove; amount: 1 | -1 | 2 }[] = (() => {
  const result: { token: string; base: BaseMove; amount: 1 | -1 | 2 }[] = []
  for (const base of FACE_BASES) {
    result.push({ token: base, base, amount: 1 })
    result.push({ token: `${base}'`, base, amount: -1 })
    result.push({ token: `${base}2`, base, amount: 2 })
  }
  return result
})()

function buildEdgeMovePerm(base: BaseMove, amount: 1 | -1 | 2): Uint8Array {
  const spec = AXIS_CONVENTION.moves[base]
  const angle = spec.angleRad * amount
  const perm = new Uint8Array(24)
  EDGE_GEOMS.forEach((geometry, index) => {
    const value = geometry.position[spec.layerAxis]
    if (value < spec.min || value > spec.max) {
      perm[index] = index
      return
    }
    const nextPos = rotateVecAroundAxis(geometry.position, spec.axis, angle)
    const nextNormal = rotateVecAroundAxis(geometry.normal, spec.axis, angle)
    const target = EDGE_SLOT_BY_KEY.get(
      `${nextPos.x},${nextPos.y},${nextPos.z}|${nextNormal.x},${nextNormal.y},${nextNormal.z}`,
    )
    if (target === undefined) throw new SolveError('Lỗi hoán vị cạnh nội bộ.')
    perm[index] = target
  })
  return perm
}

const EDGE_MOVE_PERMS = MOVE_TOKENS.map((move) => ({
  token: move.token,
  perm: buildEdgeMovePerm(move.base, move.amount),
}))

const POW32 = [1, 32, 1024, 32768, 1048576, 33554432, 1073741824, 34359738368]

function encodeEdgeSlots(slots: readonly number[]): number {
  let key = 0
  for (let i = 0; i < 8; i += 1) key += slots[i] * POW32[i]
  return key
}

function transformEdgeKey(key: number, perm: Uint8Array): number {
  let out = 0
  for (let i = 0; i < 8; i += 1) {
    const slot = Math.floor(key / POW32[i]) % 32
    out += perm[slot] * POW32[i]
  }
  return out
}

const CROSS_PIECES: readonly { colors: readonly [StickerColor, StickerColor]; faces: readonly [Face, Face] }[] = [
  { colors: ['D', 'F'], faces: ['D', 'F'] },
  { colors: ['D', 'R'], faces: ['D', 'R'] },
  { colors: ['D', 'B'], faces: ['D', 'B'] },
  { colors: ['D', 'L'], faces: ['D', 'L'] },
]

const CROSS_POSITIONS: readonly Vec3[] = EDGE_SLOTS.map((slot) => slot.position)

function faceletGeometryAt(pos: Vec3, face: Face) {
  return FACELET_GEOMETRY.find((g) => samePos(g.position, pos) && g.face === face)
}

const CROSS_SOLVED_SLOTS: number[] = (() => {
  const slots: number[] = []
  for (const piece of CROSS_PIECES) {
    const f0 = piece.faces[0]
    const f1 = piece.faces[1]
    const pos = EDGE_SLOTS.find((slot) => setKey(slot.faces) === setKey([f0, f1]))?.position
    if (!pos) throw new SolveError('Lỗi dữ liệu chữ thập nội bộ.')
    const g0 = faceletGeometryAt(pos, f0)
    const g1 = faceletGeometryAt(pos, f1)
    if (!g0 || !g1) throw new SolveError('Lỗi hình học chữ thập nội bộ.')
    slots.push(EDGE_SLOT_BY_GEOMETRY_INDEX.get(g0.index) as number)
    slots.push(EDGE_SLOT_BY_GEOMETRY_INDEX.get(g1.index) as number)
  }
  return slots
})()
const CROSS_SOLVED_KEY = encodeEdgeSlots(CROSS_SOLVED_SLOTS)

let crossDistanceCache: Map<number, number> | null = null

function getCrossDistances(): Map<number, number> {
  if (crossDistanceCache) return crossDistanceCache
  const dist = new Map<number, number>()
  dist.set(CROSS_SOLVED_KEY, 0)
  const queue: number[] = [CROSS_SOLVED_KEY]
  for (let qi = 0; qi < queue.length; qi += 1) {
    const key = queue[qi]
    const currentDistance = dist.get(key) as number
    for (const move of EDGE_MOVE_PERMS) {
      const nextKey = transformEdgeKey(key, move.perm)
      if (!dist.has(nextKey)) {
        dist.set(nextKey, currentDistance + 1)
        queue.push(nextKey)
      }
    }
  }
  crossDistanceCache = dist
  return dist
}

function crossStateFromCube(state: string): number[] {
  const slots: number[] = []
  for (const piece of CROSS_PIECES) {
    const [c0, c1] = piece.colors
    let found = false
    for (const pos of CROSS_POSITIONS) {
      const facelets = EDGE_GEOMS.filter((g) => samePos(g.position, pos))
      const colors = facelets.map((g) => state[g.index])
      if (setKey(colors) !== setKey(piece.colors)) continue
      const idx0 = facelets.findIndex((g) => state[g.index] === c0)
      const idx1 = facelets.findIndex((g) => state[g.index] === c1)
      slots.push(
        EDGE_SLOT_BY_GEOMETRY_INDEX.get(facelets[idx0].index) as number,
        EDGE_SLOT_BY_GEOMETRY_INDEX.get(facelets[idx1].index) as number,
      )
      found = true
      break
    }
    if (!found) throw new SolveError('Không tìm thấy viên cạnh chữ thập trên khối.')
  }
  return slots
}

function solveCross(cube: CubeEngine, output: string[]): void {
  const dist = getCrossDistances()
  let slots = crossStateFromCube(cube.getStateString())
  let key = encodeEdgeSlots(slots)
  let guard = 0
  while (key !== CROSS_SOLVED_KEY) {
    guard += 1
    if (guard > 100) throw new SolveError('Không giải được chữ thập.')
    const currentDistance = dist.get(key)
    if (currentDistance === undefined) {
      throw new SolveError('Trạng thái khối không thể giải được (chữ thập ngoài không gian hợp lệ).')
    }
    let progressed = false
    for (const move of EDGE_MOVE_PERMS) {
      const nextKey = transformEdgeKey(key, move.perm)
      if (dist.get(nextKey) === currentDistance - 1) {
        cube.applyMove(move.token)
        output.push(move.token)
        slots = slots.map((slot) => move.perm[slot])
        key = nextKey
        progressed = true
        break
      }
    }
    if (!progressed) throw new SolveError('Không tìm được bước giải chữ thập.')
  }
}

/* -------------------------------------------------------------------------- */
/*                    Giai đoạn 2: góc tầng 1 (mặt D trắng)                    */
/* -------------------------------------------------------------------------- */

interface CornerGoal {
  readonly pos: Vec3
  readonly src: Vec3
  readonly colors: readonly [StickerColor, StickerColor, StickerColor]
  readonly sequence: string
}

const D_CORNER_GOALS: readonly CornerGoal[] = [
  {
    pos: { x: 1, y: -1, z: 1 },
    src: { x: 1, y: 1, z: 1 },
    colors: ['D', 'F', 'R'],
    sequence: "R U R' U'",
  },
  {
    pos: { x: -1, y: -1, z: 1 },
    src: { x: -1, y: 1, z: 1 },
    colors: ['D', 'L', 'F'],
    sequence: "L' U' L U",
  },
  {
    pos: { x: 1, y: -1, z: -1 },
    src: { x: 1, y: 1, z: -1 },
    colors: ['D', 'R', 'B'],
    sequence: "R' U' R U",
  },
  {
    pos: { x: -1, y: -1, z: -1 },
    src: { x: -1, y: 1, z: -1 },
    colors: ['D', 'B', 'L'],
    sequence: "B' U' B U",
  },
]

const ALL_CORNER_POSITIONS: readonly Vec3[] = CORNER_SLOTS.map((slot) => slot.position)

function cornerColorsAt(state: string, pos: Vec3): string[] {
  return FACELET_GEOMETRY.filter((g) => samePos(g.position, pos)).map((g) => state[g.index])
}

function cornerSlotSolved(cube: CubeEngine, goal: CornerGoal): boolean {
  const state = cube.getStateString()
  return FACELET_GEOMETRY.filter((g) => samePos(g.position, goal.pos)).every(
    (g) => state[g.index] === g.face,
  )
}

function findCornerPiecePos(state: string, colors: readonly string[]): Vec3 {
  for (const pos of ALL_CORNER_POSITIONS) {
    if (setKey(cornerColorsAt(state, pos)) === setKey(colors)) return pos
  }
  throw new SolveError('Không tìm thấy viên góc cần giải.')
}

function solveFirstLayerCorners(cube: CubeEngine, output: string[]): void {
  for (const goal of D_CORNER_GOALS) {
    let guard = 0
    while (!cornerSlotSolved(cube, goal)) {
      guard += 1
      if (guard > 120) throw new SolveError('Không giải được góc tầng 1.')
      const pos = findCornerPiecePos(cube.getStateString(), goal.colors)
      if (pos.y < 0) {
        const occupied = D_CORNER_GOALS.find((item) => samePos(item.pos, pos))
        if (!occupied) throw new SolveError('Không xác định được vị trí góc tầng 1.')
        applyNotation(cube, occupied.sequence, output)
        continue
      }
      // Xoay U để đưa viên góc về đúng cột phía trên vị trí đích.
      let rotations = 0
      while (rotations < 4) {
        const current = findCornerPiecePos(cube.getStateString(), goal.colors)
        if (samePos(current, goal.src)) break
        applyTokens(cube, ['U'], output)
        rotations += 1
      }
      applyNotation(cube, goal.sequence, output)
    }
  }
}

/* -------------------------------------------------------------------------- */
/*                     Giai đoạn 3: cạnh tầng 2 (F2L)                          */
/* -------------------------------------------------------------------------- */

const Y_FACE_MAP: Record<string, string> = {
  U: 'U',
  D: 'D',
  F: 'L',
  R: 'F',
  B: 'R',
  L: 'B',
}

function mapNotationY(notation: string, times: number): string {
  const identity: Record<string, string> = {
    U: 'U',
    D: 'D',
    F: 'F',
    R: 'R',
    B: 'B',
    L: 'L',
  }
  let map: Record<string, string> = identity
  for (let t = 0; t < times; t += 1) {
    const next: Record<string, string> = {}
    for (const key of Object.keys(map)) next[key] = Y_FACE_MAP[map[key]]
    map = next
  }
  return parseMoves(notation)
    .map((move) => `${map[move.base]}${move.suffix}`)
    .join(' ')
}

const MIDDLE_RIGHT = "U R U' R' U' F' U F"
const MIDDLE_LEFT = "U' F' U F U R U' R'"

interface MiddleGoal {
  readonly pos: Vec3
  readonly colors: readonly [StickerColor, StickerColor]
  readonly right: string
  readonly left: string
}

const MIDDLE_GOALS: readonly MiddleGoal[] = [
  {
    pos: { x: 1, y: 0, z: 1 },
    colors: ['F', 'R'],
    right: mapNotationY(MIDDLE_RIGHT, 0),
    left: mapNotationY(MIDDLE_LEFT, 0),
  },
  {
    pos: { x: -1, y: 0, z: 1 },
    colors: ['F', 'L'],
    right: mapNotationY(MIDDLE_RIGHT, 1),
    left: mapNotationY(MIDDLE_LEFT, 1),
  },
  {
    pos: { x: -1, y: 0, z: -1 },
    colors: ['B', 'L'],
    right: mapNotationY(MIDDLE_RIGHT, 2),
    left: mapNotationY(MIDDLE_LEFT, 2),
  },
  {
    pos: { x: 1, y: 0, z: -1 },
    colors: ['B', 'R'],
    right: mapNotationY(MIDDLE_RIGHT, 3),
    left: mapNotationY(MIDDLE_LEFT, 3),
  },
]

const ALL_EDGE_POSITIONS: readonly Vec3[] = EDGE_SLOTS.map((slot) => slot.position)

function edgeColorsAt(state: string, pos: Vec3): string[] {
  return FACELET_GEOMETRY.filter((g) => samePos(g.position, pos)).map((g) => state[g.index])
}

function middleSlotSolved(cube: CubeEngine, goal: MiddleGoal): boolean {
  const state = cube.getStateString()
  return FACELET_GEOMETRY.filter((g) => samePos(g.position, goal.pos)).every(
    (g) => state[g.index] === g.face,
  )
}

function findEdgePiecePos(state: string, colors: readonly string[]): Vec3 {
  for (const pos of ALL_EDGE_POSITIONS) {
    if (setKey(edgeColorsAt(state, pos)) === setKey(colors)) return pos
  }
  throw new SolveError('Không tìm thấy viên cạnh tầng 2.')
}

const U_SETUPS: readonly string[][] = [[], ['U'], ['U2'], ["U'"]]

function solveMiddleLayer(
  cube: CubeEngine,
  solvedGoals: MiddleGoal[],
  output: string[],
): void {
  for (const goal of MIDDLE_GOALS) {
    let guard = 0
    while (!middleSlotSolved(cube, goal)) {
      guard += 1
      if (guard > 120) throw new SolveError('Không giải được cạnh tầng 2.')
      const state = cube.getStateString()
      const pos = findEdgePiecePos(state, goal.colors)
      if (pos.y === 1) {
        let applied = false
        for (const setup of U_SETUPS) {
          for (const algorithm of [goal.right, goal.left]) {
            const candidate = cube.clone()
            const tokens = [...setup, ...parseTokens(algorithm)]
            candidate.applyMoves(tokens)
            if (
              middleSlotSolved(candidate, goal) &&
              solvedGoals.every((previous) => middleSlotSolved(candidate, previous))
            ) {
              applyTokens(cube, tokens, output)
              applied = true
              break
            }
          }
          if (applied) break
        }
        if (applied) continue
      }
      // Viên đang kẹt ở một ô cạnh tầng 2 nào đó (kể cả bị lật): đẩy nó lên U.
      const occupied = MIDDLE_GOALS.find((item) => samePos(item.pos, pos))
      if (!occupied) {
        throw new SolveError('Không xác định được vị trí cạnh tầng 2.')
      }
      applyNotation(cube, occupied.right, output)
    }
    solvedGoals.push(goal)
  }
}

/* -------------------------------------------------------------------------- */
/*                    Giai đoạn 4-6: tầng cuối (màu vàng U)                    */
/* -------------------------------------------------------------------------- */

interface MacroMove {
  readonly tokens: readonly string[]
}

function macro(notation: string): MacroMove {
  return { tokens: parseTokens(notation) }
}

const ALG_YELLOW_CROSS = "F R U R' U' F'"
const ALG_SUNE = "R U R' U R U2 R'"
const ALG_ANTISUNE = "R U2 R' U' R U' R'"
const ALG_A_PERM = "R' F R' B2 R F' R' B2 R2"
const ALG_UA_PERM = "R U' R U R U R U' R' U' R2"
const ALG_UB_PERM = "R2 U R U R' U' R' U' R' U R'"

const U_MACROS: readonly MacroMove[] = [macro('U'), macro("U'"), macro('U2')]

const YELLOW_CROSS_MACROS: readonly MacroMove[] = [...U_MACROS, macro(ALG_YELLOW_CROSS)]
const YELLOW_FACE_MACROS: readonly MacroMove[] = [
  ...U_MACROS,
  macro(ALG_SUNE),
  macro(ALG_ANTISUNE),
]
const PLL_MACROS: readonly MacroMove[] = [
  ...U_MACROS,
  macro(ALG_A_PERM),
  macro(invertAlgorithm(ALG_A_PERM)),
  macro(ALG_UA_PERM),
  macro(ALG_UB_PERM),
]

function isYellowFaceDone(cube: CubeEngine): boolean {
  // Trạng thái chuẩn: mặt U phải toàn màu U.
  return cube.getFaceFlat('U').every((color) => color === 'U')
}

function isYellowCrossDone(cube: CubeEngine): boolean {
  const u = cube.getFace('U')
  return u[0][1] === 'U' && u[1][0] === 'U' && u[1][2] === 'U' && u[2][1] === 'U'
}

/**
 * Tìm chuỗi macro ngắn nhất (BFS deterministic) đưa khối tới điều kiện đích.
 * Mỗi macro đều bảo toàn 2 tầng đầu nên không gian trạng thái nhỏ.
 */
function bfsMacroSolve(
  cube: CubeEngine,
  goal: (candidate: CubeEngine) => boolean,
  macros: readonly MacroMove[],
  maxNodes = 250_000,
): string[] {
  if (goal(cube)) return []
  interface Node {
    state: string
    parent: number
    tokens: readonly string[]
  }
  const nodes: Node[] = [{ state: cube.getStateString(), parent: -1, tokens: [] }]
  const visited = new Set<string>([nodes[0].state])
  for (let index = 0; index < nodes.length; index += 1) {
    if (nodes.length > maxNodes) break
    const node = nodes[index]
    for (const macroMove of macros) {
      const candidate = new CubeEngine(node.state)
      candidate.applyMoves(macroMove.tokens)
      const nextState = candidate.getStateString()
      if (visited.has(nextState)) continue
      visited.add(nextState)
      const nextNode: Node = {
        state: nextState,
        parent: index,
        tokens: macroMove.tokens,
      }
      if (goal(candidate)) {
        const path: string[] = []
        let cursor = nodes.length
        nodes.push(nextNode)
        while (cursor > 0) {
          const current = nodes[cursor]
          path.unshift(...current.tokens)
          cursor = current.parent
        }
        return path
      }
      nodes.push(nextNode)
    }
  }
  throw new SolveError('Không tìm được lời giải cho tầng cuối.')
}

/* -------------------------------------------------------------------------- */
/*                         Rút gọn chuỗi move kết quả                          */
/* -------------------------------------------------------------------------- */

export function simplifyTokens(tokens: readonly string[]): MoveToken[] {
  const stack: { base: string; amount: number }[] = []
  for (const token of tokens) {
    const move = parseMoves(token)[0]
    const base = move.base
    const amount = move.amount === -1 ? 3 : move.amount === 2 ? 2 : 1
    const top = stack[stack.length - 1]
    if (top && top.base === base) {
      const combined = (top.amount + amount) % 4
      stack.pop()
      if (combined === 1) stack.push({ base, amount: 1 })
      else if (combined === 2) stack.push({ base, amount: 2 })
      else if (combined === 3) stack.push({ base, amount: 3 })
      continue
    }
    stack.push({ base, amount })
  }
  return stack.map(({ base, amount }) => {
    if (amount === 1) return base
    if (amount === 2) return `${base}2`
    return `${base}'`
  })
}

export interface ValidatedCubeInput {
  readonly canonical: string
  readonly scheme: ColorScheme
}

export function validateAndCanonicalize(
  stickers54: string | readonly string[],
  scheme?: ColorScheme | null,
): ValidatedCubeInput {
  const stickers = normalizeStickers(stickers54)
  const counts = new Map<string, number>()
  for (const char of stickers) counts.set(char, (counts.get(char) ?? 0) + 1)
  for (const color of FACE_ORDER) {
    if (counts.get(color) !== 9) {
      throw new SolveError('Mỗi màu chỉ có 9 viên — khối chưa đủ màu để giải.')
    }
  }

  const resolvedScheme = normalizeScheme(scheme, stickers)
  validateSchemeColors(resolvedScheme)
  const canonical = canonicalize(stickers, resolvedScheme)
  validateSolvable(canonical)
  return { canonical, scheme: resolvedScheme }
}

export type BeginnerStageId =
  | 'white-cross'
  | 'first-corners'
  | 'second-edges'
  | 'yellow-cross'
  | 'yellow-face'
  | 'final-layer'

export interface BeginnerStageSlice {
  readonly id: BeginnerStageId
  readonly moves: string[]
}

export { solveCross, solveFirstLayerCorners, solveMiddleLayer, bfsMacroSolve, isYellowCrossDone, isYellowFaceDone }

export function solveBeginnerStaged(canonical: string): BeginnerStageSlice[] {
  if (canonical === SOLVED_STATE_STRING) return []

  const cube = new CubeEngine(canonical)
  const stages: BeginnerStageSlice[] = []

  const crossMoves: string[] = []
  solveCross(cube, crossMoves)
  if (crossMoves.length > 0) stages.push({ id: 'white-cross', moves: crossMoves })

  const cornerMoves: string[] = []
  solveFirstLayerCorners(cube, cornerMoves)
  if (cornerMoves.length > 0) stages.push({ id: 'first-corners', moves: cornerMoves })

  const middleMoves: string[] = []
  solveMiddleLayer(cube, [], middleMoves)
  if (middleMoves.length > 0) stages.push({ id: 'second-edges', moves: middleMoves })

  const crossLayerMoves = bfsMacroSolve(cube, isYellowCrossDone, YELLOW_CROSS_MACROS)
  const yellowCrossMoves: string[] = []
  applyTokens(cube, crossLayerMoves, yellowCrossMoves)
  if (yellowCrossMoves.length > 0) stages.push({ id: 'yellow-cross', moves: yellowCrossMoves })

  const faceMoves = bfsMacroSolve(cube, isYellowFaceDone, YELLOW_FACE_MACROS)
  const yellowFaceMoves: string[] = []
  applyTokens(cube, faceMoves, yellowFaceMoves)
  if (yellowFaceMoves.length > 0) stages.push({ id: 'yellow-face', moves: yellowFaceMoves })

  const finalMoves = bfsMacroSolve(cube, (candidate) => candidate.isSolved(), PLL_MACROS)
  const finalLayerMoves: string[] = []
  applyTokens(cube, finalMoves, finalLayerMoves)
  if (finalLayerMoves.length > 0) stages.push({ id: 'final-layer', moves: finalLayerMoves })

  if (!cube.isSolved()) {
    throw new SolveError('Bộ giải chưa đưa được khối về trạng thái đã giải.')
  }

  return stages
}

/* -------------------------------------------------------------------------- */
/*                                  API chính                                  */
/* -------------------------------------------------------------------------- */

export function solveCube(
  stickers54: string | readonly string[],
  scheme?: ColorScheme | null,
): MoveToken[] {
  const { canonical } = validateAndCanonicalize(stickers54, scheme)

  if (canonical === SOLVED_STATE_STRING) return []

  const stages = solveBeginnerStaged(canonical)
  return simplifyTokens(stages.flatMap((stage) => stage.moves))
}
