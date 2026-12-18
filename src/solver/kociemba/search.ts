/**
 * Tìm lời giải Kociemba Two-Phase (thuần TypeScript, có ngân sách thời gian).
 *
 * Phase 1: đưa khối về nhóm G1 (hướng góc = 0, hướng cạnh = 0, 4 cạnh giữa
 *          nằm đúng lớp giữa) bằng IDA* với 2 bảng pruning.
 * Phase 2: hoàn thiện chỉ bằng U, D mọi hướng + R2 L2 F2 B2 với 2 bảng pruning.
 */

import {
  applyCubieMoves,
  getMoveTables,
  getPhase1Coords,
  getPhase2Coords,
  isOppositeFace,
  N_PERM4,
  N_SLICE,
  PHASE1_FACE,
  PHASE1_MOVE_COUNT,
  PHASE1_MOVES,
  PHASE2_FACE,
  PHASE2_MOVE_COUNT,
  PHASE2_MOVES,
  SLICE_SOLVED,
  type CubieState,
  type MoveTables,
} from './coords.ts'
import { getPruningTables } from './pruning.ts'

export interface KociembaProgress {
  readonly stage: 'phase1' | 'phase2' | 'done' | 'searching'
  readonly depth1: number
  readonly depth2: number
  readonly elapsedMs: number
}

export interface KociembaSearchOptions {
  /** Tổng số bước HTM tối đa muốn tìm (ví dụ 21 hoặc 25). */
  readonly maxTotal: number
  /** Ngân sách thời gian (ms) cho tìm kiếm; bỏ qua nếu không truyền. */
  readonly timeBudgetMs?: number
  /** Độ sâu tối đa cho phase 1 (mặc định 12). */
  readonly maxPhase1Depth?: number
  readonly shouldAbort?: () => boolean
  readonly onProgress?: (progress: KociembaProgress) => void
  readonly startTime?: number
}

export interface KociembaSearchResult {
  readonly moves: string[] | null
  readonly phase1Length: number
  readonly phase2Length: number
  readonly elapsedMs: number
  /** true nếu hết ngân sách / bị huỷ trước khi tìm thấy. */
  readonly timedOut: boolean
  readonly nodes: number
}

const nowFn: () => number =
  typeof performance !== 'undefined' && typeof performance.now === 'function'
    ? () => performance.now()
    : () => Date.now()

interface SearchContext {
  readonly moves: MoveTables
  readonly tables: ReturnType<typeof getPruningTables>
  readonly phase1Path: Int8Array
  readonly phase2Path: Int8Array
  readonly abort: { value: boolean }
  readonly startTime: number
  readonly timeBudgetMs: number | undefined
  readonly shouldAbort: (() => boolean) | undefined
  nodes: number
}

function isTimeUp(ctx: SearchContext): boolean {
  if (ctx.abort.value) return true
  if (ctx.shouldAbort?.()) {
    ctx.abort.value = true
    return true
  }
  if (ctx.timeBudgetMs !== undefined && nowFn() - ctx.startTime > ctx.timeBudgetMs) {
    ctx.abort.value = true
    return true
  }
  return false
}

function phase2Exact(
  ctx: SearchContext,
  cp: number,
  ep: number,
  sp: number,
  remaining: number,
  totalDepth: number,
  lastFace: number,
): boolean {
  ctx.nodes += 1
  if ((ctx.nodes & 0x3ff) === 0 && isTimeUp(ctx)) return false
  if (remaining === 0) return cp === 0 && ep === 0 && sp === 0
  const heuristic = Math.max(
    ctx.tables.cpSlicePerm[cp * N_PERM4 + sp],
    ctx.tables.udSlicePerm[ep * N_PERM4 + sp],
  )
  if (heuristic > remaining) return false

  const depth = totalDepth - remaining
  const { cpMove, epMove, spMove } = ctx.moves
  for (let m = 0; m < PHASE2_MOVE_COUNT; m += 1) {
    const face = PHASE2_FACE[m]
    if (face === lastFace) continue
    if (lastFace >= 0 && isOppositeFace(face, lastFace) && lastFace > face) continue
    const nextCp = cpMove[cp * PHASE2_MOVE_COUNT + m]
    const nextEp = epMove[ep * PHASE2_MOVE_COUNT + m]
    const nextSp = spMove[sp * PHASE2_MOVE_COUNT + m]
    ctx.phase2Path[depth] = m
    if (phase2Exact(ctx, nextCp, nextEp, nextSp, remaining - 1, totalDepth, face)) {
      return true
    }
    if (ctx.abort.value) return false
  }
  return false
}

/** Tìm lời giải phase 2 dài ≤ limit; trả về độ dài thực tế hoặc null. */
function searchPhase2(
  ctx: SearchContext,
  cp: number,
  ep: number,
  sp: number,
  limit: number,
  initialLastFace: number,
): number | null {
  if (cp === 0 && ep === 0 && sp === 0) return 0
  const heuristic = Math.max(
    ctx.tables.cpSlicePerm[cp * N_PERM4 + sp],
    ctx.tables.udSlicePerm[ep * N_PERM4 + sp],
  )
  if (heuristic > limit) return null
  for (let depth = heuristic; depth <= limit; depth += 1) {
    if (isTimeUp(ctx)) return null
    ctx.phase2Path[0] = 0
    const found = phase2Exact(ctx, cp, ep, sp, depth, depth, initialLastFace)
    if (ctx.abort.value) return null
    if (found) return depth
  }
  return null
}

export function searchKociemba(
  cubieState: CubieState,
  options: KociembaSearchOptions,
): KociembaSearchResult {
  const moveTables = getMoveTables()
  const tables = getPruningTables()
  const startTime = options.startTime ?? nowFn()
  const maxTotal = Math.floor(options.maxTotal)
  const maxPhase1Depth = options.maxPhase1Depth ?? Math.min(12, maxTotal)
  const { twist, flip, slice } = getPhase1Coords(cubieState)

  if (twist === 0 && flip === 0 && slice === SLICE_SOLVED) {
    const p2 = getPhase2Coords(cubieState)
    if (p2.cp === 0 && p2.ep === 0 && p2.sp === 0) {
      return {
        moves: [],
        phase1Length: 0,
        phase2Length: 0,
        elapsedMs: nowFn() - startTime,
        timedOut: false,
        nodes: 0,
      }
    }
  }

  const ctx: SearchContext = {
    moves: moveTables,
    tables,
    phase1Path: new Int8Array(maxPhase1Depth + 1),
    phase2Path: new Int8Array(maxTotal + 1),
    abort: { value: false },
    startTime,
    timeBudgetMs: options.timeBudgetMs,
    shouldAbort: options.shouldAbort,
    nodes: 0,
  }
  let lastReport = startTime
  const report = (stage: KociembaProgress['stage'], depth1: number, depth2: number, force = false) => {
    if (!options.onProgress) return
    const now = nowFn()
    if (!force && now - lastReport < 80) return
    lastReport = now
    options.onProgress({ stage, depth1, depth2, elapsedMs: Math.round(now - startTime) })
  }

  let found: { moves: string[]; phase1Length: number; phase2Length: number } | null = null

  const tryPhase2 = (depth1: number): { moves: string[]; phase1Length: number; phase2Length: number } | null => {
    const pathTokens: string[] = []
    for (let i = 0; i < depth1; i += 1) {
      pathTokens.push(PHASE1_MOVES[ctx.phase1Path[i]])
    }
    const state = applyCubieMoves(cubieState, pathTokens)
    const { cp, ep, sp } = getPhase2Coords(state)
    const limit = maxTotal - depth1
    if (cp === 0 && ep === 0 && sp === 0) {
      return { moves: pathTokens, phase1Length: depth1, phase2Length: 0 }
    }
    const heuristic = Math.max(
      tables.cpSlicePerm[cp * N_PERM4 + sp],
      tables.udSlicePerm[ep * N_PERM4 + sp],
    )
    if (heuristic > limit) return null
    report('phase2', depth1, heuristic)
    const initialLastFace = depth1 > 0 ? PHASE1_FACE[ctx.phase1Path[depth1 - 1]] : -1
    const foundDepth = searchPhase2(ctx, cp, ep, sp, limit, initialLastFace)
    if (foundDepth === null) return null
    const result = [...pathTokens]
    for (let i = 0; i < foundDepth; i += 1) result.push(PHASE2_MOVES[ctx.phase2Path[i]])
    return { moves: result, phase1Length: depth1, phase2Length: foundDepth }
  }

  const { twistMove, flipMove, sliceMove } = moveTables
  const dfsPhase1 = (
    twistVal: number,
    flipVal: number,
    sliceVal: number,
    remaining: number,
    depth: number,
    lastFace: number,
  ): boolean => {
    ctx.nodes += 1
    if ((ctx.nodes & 0x3ff) === 0 && isTimeUp(ctx)) return false
    const heuristic = Math.max(
      tables.twistSlice[twistVal * N_SLICE + sliceVal],
      tables.flipSlice[flipVal * N_SLICE + sliceVal],
    )
    if (heuristic > remaining) return false
    if (remaining === 0) {
      if (twistVal !== 0 || flipVal !== 0 || sliceVal !== SLICE_SOLVED) return false
      const solution = tryPhase2(depth)
      if (solution) {
        found = solution
        return true
      }
      return false
    }
    // Về G1 sớm hơn độ sâu mục tiêu: đã xử lý ở vòng lặp sâu nhỏ hơn.
    if (twistVal === 0 && flipVal === 0 && sliceVal === SLICE_SOLVED) return false
    for (let m = 0; m < PHASE1_MOVE_COUNT; m += 1) {
      const face = PHASE1_FACE[m]
      if (face === lastFace) continue
      if (lastFace >= 0 && isOppositeFace(face, lastFace) && lastFace > face) continue
      ctx.phase1Path[depth] = m
      if (
        dfsPhase1(
          twistMove[twistVal * PHASE1_MOVE_COUNT + m],
          flipMove[flipVal * PHASE1_MOVE_COUNT + m],
          sliceMove[sliceVal * PHASE1_MOVE_COUNT + m],
          remaining - 1,
          depth + 1,
          face,
        )
      ) {
        return true
      }
      if (ctx.abort.value) return false
    }
    return false
  }

  const startHeuristic = Math.max(
    tables.twistSlice[twist * N_SLICE + slice],
    tables.flipSlice[flip * N_SLICE + slice],
  )
  const maxD1 = Math.min(maxPhase1Depth, maxTotal)
  for (let depth1 = startHeuristic; depth1 <= maxD1; depth1 += 1) {
    if (isTimeUp(ctx)) break
    report('phase1', depth1, 0, true)
    dfsPhase1(twist, flip, slice, depth1, 0, -1)
    if (found) break
    if (ctx.abort.value) break
  }

  const resultFound = found as { moves: string[]; phase1Length: number; phase2Length: number } | null
  if (resultFound) {
    report('done', resultFound.phase1Length, resultFound.phase2Length, true)
    return {
      moves: resultFound.moves,
      phase1Length: resultFound.phase1Length,
      phase2Length: resultFound.phase2Length,
      elapsedMs: nowFn() - startTime,
      timedOut: false,
      nodes: ctx.nodes,
    }
  }
  report('searching', 0, 0, true)
  return {
    moves: null,
    phase1Length: 0,
    phase2Length: 0,
    elapsedMs: nowFn() - startTime,
    timedOut: ctx.abort.value || isTimeUp(ctx),
    nodes: ctx.nodes,
  }
}

/**
 * Tìm lời giải tối ưu tuyệt đối cho scramble ngắn (≤ maxDepth, mặc định 7 nước).
 * Thường kết thúc trong <15ms.
 */
export function searchKociembaShort(
  cubieState: CubieState,
  maxDepth = 7,
  timeBudgetMs = 30,
): KociembaSearchResult {
  getMoveTables()
  getPruningTables()
  const startTime = nowFn()
  for (let depth = 0; depth <= maxDepth; depth += 1) {
    const res = searchKociemba(cubieState, {
      maxTotal: depth,
      maxPhase1Depth: depth,
      timeBudgetMs,
      startTime,
    })
    if (res.moves) return res
    if (res.timedOut) break
  }
  return {
    moves: null,
    phase1Length: 0,
    phase2Length: 0,
    elapsedMs: nowFn() - startTime,
    timedOut: false,
    nodes: 0,
  }
}
