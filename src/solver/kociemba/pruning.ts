/**
 * Bảng pruning cho Kociemba Two-Phase (4 bảng Uint8Array ~4.1 MB, dựng 1 lần).
 *
 * - Phase 1: twist×slice (2187×495) và flip×slice (2048×495)
 * - Phase 2: cornerPerm×slicePerm (40320×24) và udEdgePerm×slicePerm (40320×24)
 */

import {
  getMoveTables,
  N_FLIP,
  N_PERM8,
  N_PERM4,
  N_SLICE,
  N_TWIST,
  PHASE1_MOVE_COUNT,
  PHASE2_MOVE_COUNT,
  SLICE_SOLVED,
  type MoveTables,
} from './coords.ts'

export interface PruningTables {
  /** index = twist * 495 + slice */
  readonly twistSlice: Uint8Array
  /** index = flip * 495 + slice */
  readonly flipSlice: Uint8Array
  /** index = cp * 24 + sp */
  readonly cpSlicePerm: Uint8Array
  /** index = ep * 24 + sp */
  readonly udSlicePerm: Uint8Array
}

function fillTable(
  table: Uint8Array,
  size: number,
  moveCount: number,
  startIndex: number,
  advance: (index: number, move: number) => number,
): Uint8Array {
  table.fill(0xff)
  const queue = new Int32Array(size)
  let head = 0
  let tail = 0
  table[startIndex] = 0
  queue[tail++] = startIndex
  while (head < tail) {
    const index = queue[head++]
    const nextDistance = table[index] + 1
    for (let m = 0; m < moveCount; m += 1) {
      const next = advance(index, m)
      if (table[next] === 0xff) {
        table[next] = nextDistance
        queue[tail++] = next
      }
    }
  }
  return table
}

function buildTwistSlice(moves: MoveTables): Uint8Array {
  const table = new Uint8Array(N_TWIST * N_SLICE)
  return fillTable(
    table,
    table.length,
    PHASE1_MOVE_COUNT,
    0 * N_SLICE + SLICE_SOLVED,
    (index, m) => {
      const twist = Math.floor(index / N_SLICE)
      const slice = index - twist * N_SLICE
      return (
        moves.twistMove[twist * PHASE1_MOVE_COUNT + m] * N_SLICE +
        moves.sliceMove[slice * PHASE1_MOVE_COUNT + m]
      )
    },
  )
}

function buildFlipSlice(moves: MoveTables): Uint8Array {
  const table = new Uint8Array(N_FLIP * N_SLICE)
  return fillTable(
    table,
    table.length,
    PHASE1_MOVE_COUNT,
    0 * N_SLICE + SLICE_SOLVED,
    (index, m) => {
      const flip = Math.floor(index / N_SLICE)
      const slice = index - flip * N_SLICE
      return (
        moves.flipMove[flip * PHASE1_MOVE_COUNT + m] * N_SLICE +
        moves.sliceMove[slice * PHASE1_MOVE_COUNT + m]
      )
    },
  )
}

function buildCpSlicePerm(moves: MoveTables): Uint8Array {
  const table = new Uint8Array(N_PERM8 * N_PERM4)
  return fillTable(
    table,
    table.length,
    PHASE2_MOVE_COUNT,
    0 * N_PERM4 + 0,
    (index, m) => {
      const cp = Math.floor(index / N_PERM4)
      const sp = index - cp * N_PERM4
      return (
        moves.cpMove[cp * PHASE2_MOVE_COUNT + m] * N_PERM4 +
        moves.spMove[sp * PHASE2_MOVE_COUNT + m]
      )
    },
  )
}

function buildUdSlicePerm(moves: MoveTables): Uint8Array {
  const table = new Uint8Array(N_PERM8 * N_PERM4)
  return fillTable(
    table,
    table.length,
    PHASE2_MOVE_COUNT,
    0 * N_PERM4 + 0,
    (index, m) => {
      const ep = Math.floor(index / N_PERM4)
      const sp = index - ep * N_PERM4
      return (
        moves.epMove[ep * PHASE2_MOVE_COUNT + m] * N_PERM4 +
        moves.spMove[sp * PHASE2_MOVE_COUNT + m]
      )
    },
  )
}

let tables: PruningTables | null = null

export function getPruningTables(): PruningTables {
  if (tables) return tables
  const moves = getMoveTables()
  const twistSlice = buildTwistSlice(moves)
  const flipSlice = buildFlipSlice(moves)
  const cpSlicePerm = buildCpSlicePerm(moves)
  const udSlicePerm = buildUdSlicePerm(moves)
  tables = { twistSlice, flipSlice, cpSlicePerm, udSlicePerm }
  return tables
}

export function hasPruningTables(): boolean {
  return tables !== null
}
