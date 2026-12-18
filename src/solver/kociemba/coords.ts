/**
 * Tọa độ cubie cho bộ giải Kociemba Two-Phase (thuần TypeScript, 0 dependency).
 *
 * Toàn bộ bảng move của cubie được SINH TRỰC TIẾP từ `CubeEngine` +
 * `FACELET_GEOMETRY` (không hard-code chu kỳ move), nên luôn khớp 100% với
 * engine dùng để kiểm chứng lời giải.
 */

import {
  CubeEngine,
  FACELET_GEOMETRY,
  SOLVED_STATE_STRING,
} from '../../../shared/cubeEngine.ts'
import type { Face, Vec3 } from '../../../shared/types.ts'

/* -------------------------------------------------------------------------- */
/*                          Thứ tự cubie (chuẩn Kociemba)                      */
/* -------------------------------------------------------------------------- */

interface CornerSlot {
  readonly position: Vec3
  /** Thứ tự mặt quanh góc, bắt đầu bằng U/D. */
  readonly faces: readonly [Face, Face, Face]
}

interface EdgeSlot {
  readonly position: Vec3
  readonly faces: readonly [Face, Face]
}

const CORNER_SLOTS: readonly CornerSlot[] = [
  { position: { x: 1, y: 1, z: 1 }, faces: ['U', 'R', 'F'] }, // URF
  { position: { x: -1, y: 1, z: 1 }, faces: ['U', 'F', 'L'] }, // UFL
  { position: { x: -1, y: 1, z: -1 }, faces: ['U', 'L', 'B'] }, // ULB
  { position: { x: 1, y: 1, z: -1 }, faces: ['U', 'B', 'R'] }, // UBR
  { position: { x: 1, y: -1, z: 1 }, faces: ['D', 'F', 'R'] }, // DFR
  { position: { x: -1, y: -1, z: 1 }, faces: ['D', 'L', 'F'] }, // DLF
  { position: { x: -1, y: -1, z: -1 }, faces: ['D', 'B', 'L'] }, // DBL
  { position: { x: 1, y: -1, z: -1 }, faces: ['D', 'R', 'B'] }, // DRB
]

const EDGE_SLOTS: readonly EdgeSlot[] = [
  { position: { x: 1, y: 1, z: 0 }, faces: ['U', 'R'] }, // 0 UR
  { position: { x: 0, y: 1, z: 1 }, faces: ['U', 'F'] }, // 1 UF
  { position: { x: -1, y: 1, z: 0 }, faces: ['U', 'L'] }, // 2 UL
  { position: { x: 0, y: 1, z: -1 }, faces: ['U', 'B'] }, // 3 UB
  { position: { x: 1, y: -1, z: 0 }, faces: ['D', 'R'] }, // 4 DR
  { position: { x: 0, y: -1, z: 1 }, faces: ['D', 'F'] }, // 5 DF
  { position: { x: -1, y: -1, z: 0 }, faces: ['D', 'L'] }, // 6 DL
  { position: { x: 0, y: -1, z: -1 }, faces: ['D', 'B'] }, // 7 DB
  { position: { x: 1, y: 0, z: 1 }, faces: ['F', 'R'] }, // 8 FR
  { position: { x: -1, y: 0, z: 1 }, faces: ['F', 'L'] }, // 9 FL
  { position: { x: -1, y: 0, z: -1 }, faces: ['B', 'L'] }, // 10 BL
  { position: { x: 1, y: 0, z: -1 }, faces: ['B', 'R'] }, // 11 BR
]

function samePos(a: Vec3, b: Vec3): boolean {
  return a.x === b.x && a.y === b.y && a.z === b.z
}

function faceletIndexFor(position: Vec3, face: Face): number {
  const geometry = FACELET_GEOMETRY.find(
    (g) => samePos(g.position, position) && g.face === face,
  )
  if (!geometry) throw new Error('Lỗi hình học facelet nội bộ (Kociemba).')
  return geometry.index
}

const CORNER_FACELETS: readonly (readonly number[])[] = CORNER_SLOTS.map((slot) =>
  slot.faces.map((face) => faceletIndexFor(slot.position, face)),
)
const EDGE_FACELETS: readonly (readonly number[])[] = EDGE_SLOTS.map((slot) =>
  slot.faces.map((face) => faceletIndexFor(slot.position, face)),
)

const pieceKey = (chars: readonly string[]): string => [...chars].sort().join('')

const CORNER_HOME_BY_KEY = new Map<string, number>()
CORNER_SLOTS.forEach((slot, index) => {
  CORNER_HOME_BY_KEY.set(pieceKey(slot.faces), index)
})
const EDGE_HOME_BY_KEY = new Map<string, number>()
EDGE_SLOTS.forEach((slot, index) => {
  EDGE_HOME_BY_KEY.set(pieceKey(slot.faces), index)
})

export interface CubieState {
  /** cp[position] = piece id (0..7). */
  readonly cp: Uint8Array
  /** co[position] = hướng xoắn 0..2. */
  readonly co: Uint8Array
  /** ep[position] = piece id (0..11). */
  readonly ep: Uint8Array
  /** eo[position] = hướng lật 0..1. */
  readonly eo: Uint8Array
}

/** Parse chuỗi 54 sticker (màu chuẩn U/R/F/D/L/B) thành cubie state. */
export function parseCubieState(state: string): CubieState {
  const stickers = [...state]
  const cp = new Uint8Array(8)
  const co = new Uint8Array(8)
  const ep = new Uint8Array(12)
  const eo = new Uint8Array(12)

  for (let slot = 0; slot < 8; slot += 1) {
    const colors = CORNER_FACELETS[slot].map((index) => stickers[index])
    const home = CORNER_HOME_BY_KEY.get(pieceKey(colors))
    if (home === undefined) throw new Error('Trạng thái khối không hợp lệ (góc).')
    const homeDef = CORNER_SLOTS[home]
    const udColor = homeDef.faces[0]
    const ori = colors.indexOf(udColor)
    if (ori < 0) throw new Error('Trạng thái khối không hợp lệ (hướng góc).')
    cp[slot] = home
    co[slot] = ori
  }

  for (let slot = 0; slot < 12; slot += 1) {
    const colors = EDGE_FACELETS[slot].map((index) => stickers[index])
    const home = EDGE_HOME_BY_KEY.get(pieceKey(colors))
    if (home === undefined) throw new Error('Trạng thái khối không hợp lệ (cạnh).')
    const homeDef = EDGE_SLOTS[home]
    ep[slot] = home
    eo[slot] = colors[0] === homeDef.faces[0] ? 0 : 1
  }

  return { cp, co, ep, eo }
}

export function cloneCubieState(state: CubieState): CubieState {
  return {
    cp: state.cp.slice(),
    co: state.co.slice(),
    ep: state.ep.slice(),
    eo: state.eo.slice(),
  }
}

export function solvedCubieState(): CubieState {
  return {
    cp: Uint8Array.from([0, 1, 2, 3, 4, 5, 6, 7]),
    co: new Uint8Array(8),
    ep: Uint8Array.from([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]),
    eo: new Uint8Array(12),
  }
}

/* -------------------------------------------------------------------------- */
/*                              Danh sách move                                 */
/* -------------------------------------------------------------------------- */

/** 18 nước cơ bản theo thứ tự: U, U2, U', R, ... (thứ tự mặt U R F D L B). */
export const PHASE1_MOVES: readonly string[] = (() => {
  const result: string[] = []
  for (const face of ['U', 'R', 'F', 'D', 'L', 'B']) {
    result.push(face, `${face}2`, `${face}'`)
  }
  return result
})()

export const PHASE1_MOVE_COUNT = 18

/** Các nước thuộc nhóm G1 (Phase 2): U, D mọi hướng + R2 L2 F2 B2. */
export const PHASE2_MOVES: readonly string[] = ['U', 'U2', "U'", 'D', 'D2', "D'", 'R2', 'L2', 'F2', 'B2']
export const PHASE2_MOVE_COUNT = 10

export const PHASE2_TO_PHASE1: readonly number[] = PHASE2_MOVES.map((token) =>
  PHASE1_MOVES.indexOf(token),
)

/** Mặt của từng move trong phase 1: 0..5 = U R F D L B. */
export const PHASE1_FACE: readonly number[] = Array.from({ length: 18 }, (_, index) =>
  Math.floor(index / 3),
)
/** Mặt của từng move trong phase 2 (U,D,R,L,F,B → index trong 6 mặt). */
export const PHASE2_FACE: readonly number[] = PHASE2_MOVES.map((token) =>
  ['U', 'R', 'F', 'D', 'L', 'B'].indexOf(token[0]),
)

const FACE_OPPOSITE = [3, 4, 5, 0, 1, 2] as const

export function isOppositeFace(a: number, b: number): boolean {
  return FACE_OPPOSITE[a] === b
}

/* -------------------------------------------------------------------------- */
/*                       Move effect sinh từ CubeEngine                       */
/* -------------------------------------------------------------------------- */

interface MoveEffect {
  /** cornerSrc[dest] = vị trí nguồn của viên góc đi tới dest. */
  readonly cornerSrc: Uint8Array
  readonly cornerOriAdd: Uint8Array
  /** edgeSrc[dest] = vị trí nguồn của viên cạnh đi tới dest. */
  readonly edgeSrc: Uint8Array
  readonly edgeOriAdd: Uint8Array
}

function buildMoveEffect(token: string): MoveEffect {
  const moved = new CubeEngine(SOLVED_STATE_STRING).applyMove(token).getStateString()
  const parsed = parseCubieState(moved)
  return {
    cornerSrc: parsed.cp.slice(),
    cornerOriAdd: parsed.co.slice(),
    edgeSrc: parsed.ep.slice(),
    edgeOriAdd: parsed.eo.slice(),
  }
}

export const PHASE1_EFFECTS: readonly MoveEffect[] = PHASE1_MOVES.map(buildMoveEffect)

/** Áp dụng một move phase 1 lên cubie state (trả về state mới). */
export function applyCubieMove(state: CubieState, moveIndex: number): CubieState {
  const effect = PHASE1_EFFECTS[moveIndex]
  const next: CubieState = {
    cp: new Uint8Array(8),
    co: new Uint8Array(8),
    ep: new Uint8Array(12),
    eo: new Uint8Array(12),
  }
  for (let dest = 0; dest < 8; dest += 1) {
    const src = effect.cornerSrc[dest]
    next.cp[dest] = state.cp[src]
    next.co[dest] = (state.co[src] + effect.cornerOriAdd[dest]) % 3
  }
  for (let dest = 0; dest < 12; dest += 1) {
    const src = effect.edgeSrc[dest]
    next.ep[dest] = state.ep[src]
    next.eo[dest] = (state.eo[src] + effect.edgeOriAdd[dest]) % 2
  }
  return next
}

/** Áp dụng chuỗi token move lên cubie state. */
export function applyCubieMoves(state: CubieState, tokens: readonly string[]): CubieState {
  let current = state
  for (const token of tokens) {
    const index = PHASE1_MOVES.indexOf(token)
    if (index < 0) throw new Error(`Move không hỗ trợ: ${token}`)
    current = applyCubieMove(current, index)
  }
  return current
}

/* -------------------------------------------------------------------------- */
/*                              Các tọa độ                                     */
/* -------------------------------------------------------------------------- */

export const N_TWIST = 2187
export const N_FLIP = 2048
export const N_SLICE = 495
export const N_PERM8 = 40320
export const N_PERM4 = 24

/* ------------------------------ Combination ------------------------------- */

const SLICE_MASKS: number[] = []
const SLICE_MASK_TO_INDEX = new Int16Array(4096).fill(-1)
for (let mask = 0; mask < 4096; mask += 1) {
  let bits = 0
  for (let b = mask; b !== 0; b &= b - 1) bits += 1
  if (bits === 4) {
    SLICE_MASK_TO_INDEX[mask] = SLICE_MASKS.length
    SLICE_MASKS.push(mask)
  }
}

export const SLICE_SOLVED = SLICE_MASK_TO_INDEX[0b1111_0000_0000]

export function sliceMaskToCoord(mask: number): number {
  return SLICE_MASK_TO_INDEX[mask]
}

export function sliceCoordToMask(coord: number): number {
  return SLICE_MASKS[coord]
}

/* -------------------------------- Encode ---------------------------------- */

export function encodeTwist(co: ArrayLike<number>): number {
  let value = 0
  for (let i = 6; i >= 0; i -= 1) value = value * 3 + co[i]
  return value
}

export function decodeTwist(twist: number, out: Uint8Array): void {
  let sum = 0
  let value = twist
  for (let i = 0; i < 7; i += 1) {
    const ori = value % 3
    value = (value - ori) / 3
    out[i] = ori
    sum += ori
  }
  out[7] = (3 - (sum % 3)) % 3
}

export function encodeFlip(eo: ArrayLike<number>): number {
  let value = 0
  for (let i = 10; i >= 0; i -= 1) value = value * 2 + eo[i]
  return value
}

export function decodeFlip(flip: number, out: Uint8Array): void {
  let sum = 0
  let value = flip
  for (let i = 0; i < 11; i += 1) {
    const ori = value & 1
    value >>>= 1
    out[i] = ori
    sum += ori
  }
  out[11] = sum % 2
}

export function encodeSlice(ep: ArrayLike<number>): number {
  let mask = 0
  for (let pos = 0; pos < 12; pos += 1) {
    if (ep[pos] >= 8) mask |= 1 << pos
  }
  return SLICE_MASK_TO_INDEX[mask]
}

/* ----------------------------- Permutations ------------------------------- */

const FACTORIAL = [1, 1, 2, 6, 24, 120, 720, 5040, 40320]

export function rankPerm(perm: ArrayLike<number>, n: number): number {
  let rank = 0
  for (let i = 0; i < n; i += 1) {
    let smaller = 0
    const value = perm[i]
    for (let j = i + 1; j < n; j += 1) {
      if (perm[j] < value) smaller += 1
    }
    rank += smaller * FACTORIAL[n - 1 - i]
  }
  return rank
}

export function unrankPerm(rank: number, n: number, out?: Uint8Array): Uint8Array {
  const result = out ?? new Uint8Array(n)
  const available: number[] = []
  for (let i = 0; i < n; i += 1) available.push(i)
  let remaining = rank
  for (let i = 0; i < n; i += 1) {
    const fact = FACTORIAL[n - 1 - i]
    const index = Math.floor(remaining / fact)
    remaining -= index * fact
    result[i] = available.splice(index, 1)[0]
  }
  return result
}

/** Tọa độ phase 1 của một cubie state. */
export interface Phase1Coords {
  readonly twist: number
  readonly flip: number
  readonly slice: number
}

export function getPhase1Coords(state: CubieState): Phase1Coords {
  return {
    twist: encodeTwist(state.co),
    flip: encodeFlip(state.eo),
    slice: encodeSlice(state.ep),
  }
}

export interface Phase2Coords {
  readonly cp: number
  readonly ep: number
  readonly sp: number
}

export function getPhase2Coords(state: CubieState): Phase2Coords {
  const cp = state.cp
  const ep = state.ep
  const ud = new Uint8Array(8)
  for (let i = 0; i < 8; i += 1) ud[i] = ep[i]
  const sp = new Uint8Array(4)
  for (let i = 0; i < 4; i += 1) sp[i] = ep[8 + i] - 8
  return {
    cp: rankPerm(cp, 8),
    ep: rankPerm(ud, 8),
    sp: rankPerm(sp, 4),
  }
}

/* -------------------------------------------------------------------------- */
/*                              Bảng move                                     */
/* -------------------------------------------------------------------------- */

function buildTwistMove(): Uint16Array {
  const table = new Uint16Array(N_TWIST * PHASE1_MOVE_COUNT)
  const co = new Uint8Array(8)
  const next = new Uint8Array(8)
  for (let twist = 0; twist < N_TWIST; twist += 1) {
    decodeTwist(twist, co)
    for (let m = 0; m < PHASE1_MOVE_COUNT; m += 1) {
      const effect = PHASE1_EFFECTS[m]
      for (let dest = 0; dest < 8; dest += 1) {
        const src = effect.cornerSrc[dest]
        next[dest] = (co[src] + effect.cornerOriAdd[dest]) % 3
      }
      table[twist * PHASE1_MOVE_COUNT + m] = encodeTwist(next)
    }
  }
  return table
}

function buildFlipMove(): Uint16Array {
  const table = new Uint16Array(N_FLIP * PHASE1_MOVE_COUNT)
  const eo = new Uint8Array(12)
  const next = new Uint8Array(12)
  for (let flip = 0; flip < N_FLIP; flip += 1) {
    decodeFlip(flip, eo)
    for (let m = 0; m < PHASE1_MOVE_COUNT; m += 1) {
      const effect = PHASE1_EFFECTS[m]
      for (let dest = 0; dest < 12; dest += 1) {
        const src = effect.edgeSrc[dest]
        next[dest] = (eo[src] + effect.edgeOriAdd[dest]) % 2
      }
      table[flip * PHASE1_MOVE_COUNT + m] = encodeFlip(next)
    }
  }
  return table
}

function buildSliceMove(): Uint16Array {
  const table = new Uint16Array(N_SLICE * PHASE1_MOVE_COUNT)
  // destOfSrc[m][src] = đích của vị trí src sau move m.
  const destOfSrc: Uint8Array[] = PHASE1_EFFECTS.map((effect) => {
    const dest = new Uint8Array(12)
    for (let d = 0; d < 12; d += 1) dest[effect.edgeSrc[d]] = d
    return dest
  })
  for (let slice = 0; slice < N_SLICE; slice += 1) {
    const mask = SLICE_MASKS[slice]
    for (let m = 0; m < PHASE1_MOVE_COUNT; m += 1) {
      const map = destOfSrc[m]
      let newMask = 0
      for (let src = 0; src < 12; src += 1) {
        if ((mask & (1 << src)) !== 0) newMask |= 1 << map[src]
      }
      table[slice * PHASE1_MOVE_COUNT + m] = SLICE_MASK_TO_INDEX[newMask]
    }
  }
  return table
}

function buildPermMove(
  n: number,
  size: number,
  moveSrc: readonly ArrayLike<number>[],
  moveCount: number,
): Uint16Array {
  const table = new Uint16Array(size * moveCount)
  const perm = new Uint8Array(n)
  const next = new Uint8Array(n)
  for (let rank = 0; rank < size; rank += 1) {
    unrankPerm(rank, n, perm)
    for (let m = 0; m < moveCount; m += 1) {
      const src = moveSrc[m]
      for (let dest = 0; dest < n; dest += 1) next[dest] = perm[src[dest]]
      table[rank * moveCount + m] = rankPerm(next, n)
    }
  }
  return table
}

export interface MoveTables {
  readonly twistMove: Uint16Array
  readonly flipMove: Uint16Array
  readonly sliceMove: Uint16Array
  readonly cpMove: Uint16Array
  readonly epMove: Uint16Array
  readonly spMove: Uint16Array
}

let cachedMoveTables: MoveTables | null = null

export function getMoveTables(): MoveTables {
  if (cachedMoveTables) return cachedMoveTables

  const phase2CornerSrc: readonly ArrayLike<number>[] = PHASE2_TO_PHASE1.map(
    (m) => PHASE1_EFFECTS[m].cornerSrc,
  )
  const phase2UdSrc: readonly ArrayLike<number>[] = PHASE2_TO_PHASE1.map((m) => {
    const src = PHASE1_EFFECTS[m].edgeSrc
    const result = new Uint8Array(8)
    for (let i = 0; i < 8; i += 1) result[i] = src[i]
    return result
  })
  const phase2SliceSrc: readonly ArrayLike<number>[] = PHASE2_TO_PHASE1.map((m) => {
    const src = PHASE1_EFFECTS[m].edgeSrc
    const result = new Uint8Array(4)
    for (let i = 0; i < 4; i += 1) {
      const value = src[8 + i]
      if (value < 8 || value > 11) throw new Error('Move phase 2 không bảo toàn lớp giữa.')
      result[i] = value - 8
    }
    return result
  })

  cachedMoveTables = {
    twistMove: buildTwistMove(),
    flipMove: buildFlipMove(),
    sliceMove: buildSliceMove(),
    cpMove: buildPermMove(8, N_PERM8, phase2CornerSrc, PHASE2_MOVE_COUNT),
    epMove: buildPermMove(8, N_PERM8, phase2UdSrc, PHASE2_MOVE_COUNT),
    spMove: buildPermMove(4, N_PERM4, phase2SliceSrc, PHASE2_MOVE_COUNT),
  }
  return cachedMoveTables
}
