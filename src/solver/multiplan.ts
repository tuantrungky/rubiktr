/**
 * Bộ giải đa phương án (Multi-Plan Solver) — thuần TypeScript, 0 dependency.
 *
 * Sinh tối đa 4 phương án cho cùng một trạng thái Rubik 3x3:
 *  1. lesson     ("Theo bài học"): phương pháp từng tầng bám sát giáo trình 16 bài.
 *  2. easy       ("Dễ làm"): beginner có rút gọn bước trùng liên tiếp (R R -> R2).
 *  3. fast       ("Nhanh"): CFOP rút gọn (Cross tối ưu + F2L từng khe + 2-Look OLL + 2-Look PLL).
 *  4. impossible ("Không tưởng ≤21"): Kociemba Two-Phase (≤21 HTM trong ≤2s, tối ưu tuyệt đối nếu ≤7 bước).
 */

import {
  CubeEngine,
  FACELET_GEOMETRY,
  SOLVED_STATE_STRING,
} from '../../shared/cubeEngine.ts'
import { parseMoves } from '../../shared/notation.ts'
import type { Face, Vec3 } from '../../shared/types.ts'
import {
  bfsMacroSolve,
  isYellowCrossDone,
  isYellowFaceDone,
  simplifyTokens,
  solveBeginnerStaged,
  solveCross,
  solveFirstLayerCorners,
  solveMiddleLayer,
  SolveError,
  validateAndCanonicalize,
  type BeginnerStageId,
  type ColorScheme,
} from './solve.ts'
import { parseCubieState } from './kociemba/coords.ts'
import { searchKociemba, searchKociembaShort } from './kociemba/search.ts'

export type PlanKind = 'lesson' | 'easy' | 'fast' | 'impossible'

export interface StepExplanation {
  readonly stageId: string
  readonly title: string
  readonly explanation: string
  readonly lessonId?: string
  readonly algorithmId?: string
  readonly startIndex: number
  readonly endIndex: number
}

export interface SolvePlanMeta {
  readonly guaranteedUnder22: boolean
  readonly timedOut?: boolean
  readonly canExtend?: boolean
  readonly note?: string
  readonly phase1Length?: number
  readonly phase2Length?: number
}

export interface SolvePlan {
  readonly kind: PlanKind
  readonly name: string
  readonly moves: string[]
  readonly length: number
  readonly elapsedMs: number
  readonly meta: SolvePlanMeta
  readonly stepExplanations: StepExplanation[]
}

export interface MultiPlanProgress {
  readonly plan: PlanKind
  readonly stage: string
  readonly depth1: number
  readonly depth2: number
  readonly elapsedMs: number
}

export interface MultiPlanOptions {
  readonly scramble?: string
  readonly state?: string
  readonly colorScheme?: ColorScheme | null
  readonly plans?: readonly PlanKind[]
  readonly timeBudgetMs?: number
  readonly maxImpossibleMoves?: number
  readonly shouldAbort?: () => boolean
  readonly onProgress?: (progress: MultiPlanProgress) => void
  readonly onPlan?: (plan: SolvePlan) => void
}

export interface MultiPlanResponse {
  readonly state: string
  readonly plans: SolvePlan[]
}

export const DEFAULT_PLANS: readonly PlanKind[] = ['lesson', 'easy', 'fast', 'impossible']

const PLAN_NAMES: Record<PlanKind, string> = {
  lesson: 'Theo bài học',
  easy: 'Dễ làm',
  fast: 'Nhanh',
  impossible: 'Không tưởng ≤21',
}

const nowMs = (): number =>
  typeof performance !== 'undefined' && typeof performance.now === 'function'
    ? performance.now()
    : Date.now()

/* -------------------------------------------------------------------------- */
/*                       Metadata giải thích theo bài học                      */
/* -------------------------------------------------------------------------- */

interface StageMeta {
  readonly title: string
  readonly lessonExplanation: string
  readonly easyExplanation: string
  readonly lessonId: string
  readonly algorithmId?: string
}

const BEGINNER_STAGE_META: Record<BeginnerStageId, StageMeta> = {
  'white-cross': {
    title: 'Bước 1: Tạo chữ thập trắng (mặt D)',
    lessonExplanation:
      'Đưa 4 cạnh trắng xuống mặt đáy (D) sao cho màu hông của từng cạnh khớp đúng màu tâm.',
    easyExplanation: 'Đưa 4 cạnh trắng xuống đáy, khớp sẵn màu tâm bên hông.',
    lessonId: 'basic-2-white-cross',
    algorithmId: 'algo-cross-land',
  },
  'first-corners': {
    title: 'Bước 2: Hoàn thiện 4 góc tầng 1',
    lessonExplanation:
      "Dùng công thức tay phải R U R' U' (hoặc tay trái) để đặt 4 góc trắng vào đúng vị trí tầng dưới.",
    easyExplanation: 'Lắp đủ 4 góc trắng tầng dưới bằng các tổ hợp R/U/L.',
    lessonId: 'basic-3-first-corners',
    algorithmId: 'algo-right-hand',
  },
  'second-edges': {
    title: 'Bước 3: Xếp 4 cạnh tầng giữa',
    lessonExplanation:
      'Tìm cạnh tầng trên không có màu vàng, đưa về đúng tâm rồi chèn sang trái hoặc phải để hoàn thành tầng 2.',
    easyExplanation: 'Chèn 4 cạnh tầng giữa không phá tầng dưới.',
    lessonId: 'basic-4-second-edges',
    algorithmId: 'algo-second-layer-right',
  },
  'yellow-cross': {
    title: 'Bước 4: Tạo chữ thập vàng (mặt U)',
    lessonExplanation:
      "Dùng công thức F R U R' U' F' (từ thế Chấm → Chữ L → Thanh ngang → Chữ thập vàng).",
    easyExplanation: "Tạo dấu cộng vàng mặt trên bằng F R U R' U' F'.",
    lessonId: 'basic-5-yellow-cross',
    algorithmId: 'algo-yellow-cross',
  },
  'yellow-face': {
    title: 'Bước 5: Lật kín mặt vàng',
    lessonExplanation:
      "Dùng Sune (R U R' U R U2 R') và Antisune để xoay toàn bộ sticker vàng lên mặt trên.",
    easyExplanation: 'Hoàn thiện cả 9 ô vàng ở mặt trên bằng Sune/Antisune.',
    lessonId: 'basic-6-yellow-align',
    algorithmId: 'algo-sune',
  },
  'final-layer': {
    title: 'Bước 6: Hoàn thiện tầng cuối',
    lessonExplanation:
      'Đổi vị trí các góc và cạnh tầng trên (A-Perm / U-Perm) để cả 6 mặt đồng màu.',
    easyExplanation: 'Xếp lại góc và cạnh tầng cuối cho khối đồng màu hoàn toàn.',
    lessonId: 'basic-7-final-solve',
    algorithmId: 'algo-ua-perm',
  },
}

function verifyPlanSolved(canonical: string, moves: readonly string[], kind: PlanKind): void {
  const check = new CubeEngine(canonical).applyMoves(moves)
  if (!check.isSolved()) {
    throw new SolveError(`Phương án "${kind}" chưa đưa được khối về trạng thái đã giải.`)
  }
}

/* -------------------------------------------------------------------------- */
/*                     1. Lesson & 2. Easy (Beginner staged)                  */
/* -------------------------------------------------------------------------- */

function buildLessonPlan(canonical: string): SolvePlan {
  const start = nowMs()
  if (canonical === SOLVED_STATE_STRING) {
    return {
      kind: 'lesson',
      name: PLAN_NAMES.lesson,
      moves: [],
      length: 0,
      elapsedMs: Math.round(nowMs() - start),
      meta: { guaranteedUnder22: true },
      stepExplanations: [],
    }
  }
  const stages = solveBeginnerStaged(canonical)
  const moves: string[] = []
  const stepExplanations: StepExplanation[] = []
  for (const stage of stages) {
    const startIndex = moves.length
    moves.push(...stage.moves)
    const endIndex = moves.length
    const info = BEGINNER_STAGE_META[stage.id]
    stepExplanations.push({
      stageId: stage.id,
      title: info.title,
      explanation: info.lessonExplanation,
      lessonId: info.lessonId,
      algorithmId: info.algorithmId,
      startIndex,
      endIndex,
    })
  }
  verifyPlanSolved(canonical, moves, 'lesson')
  return {
    kind: 'lesson',
    name: PLAN_NAMES.lesson,
    moves,
    length: moves.length,
    elapsedMs: Math.max(0, Math.round(nowMs() - start)),
    meta: { guaranteedUnder22: moves.length <= 21 },
    stepExplanations,
  }
}

function buildEasyPlan(canonical: string): SolvePlan {
  const start = nowMs()
  if (canonical === SOLVED_STATE_STRING) {
    return {
      kind: 'easy',
      name: PLAN_NAMES.easy,
      moves: [],
      length: 0,
      elapsedMs: Math.round(nowMs() - start),
      meta: { guaranteedUnder22: true },
      stepExplanations: [],
    }
  }
  const rawStages = solveBeginnerStaged(canonical)
  // Rút gọn nội bộ từng giai đoạn trước để không xoá ranh giới giai đoạn bài học.
  const simplifiedStages = rawStages
    .map((stage) => ({
      id: stage.id,
      moves: simplifyTokens(stage.moves),
    }))
    .filter((stage) => stage.moves.length > 0)

  const moves: string[] = []
  const stepExplanations: StepExplanation[] = []

  for (const stage of simplifiedStages) {
    const startIndex = moves.length
    moves.push(...stage.moves)
    const endIndex = moves.length
    const info = BEGINNER_STAGE_META[stage.id]
    stepExplanations.push({
      stageId: stage.id,
      title: info.title,
      explanation: info.easyExplanation,
      lessonId: info.lessonId,
      algorithmId: info.algorithmId,
      startIndex,
      endIndex,
    })
  }

  verifyPlanSolved(canonical, moves, 'easy')
  return {
    kind: 'easy',
    name: PLAN_NAMES.easy,
    moves,
    length: moves.length,
    elapsedMs: Math.max(0, Math.round(nowMs() - start)),
    meta: { guaranteedUnder22: moves.length <= 21 },
    stepExplanations,
  }
}

/* -------------------------------------------------------------------------- */
/*                    3. Fast plan: 2-Look CFOP thuần HTM                     */
/* -------------------------------------------------------------------------- */

interface F2LSlot {
  readonly id: string
  readonly cornerPos: Vec3
  readonly edgePos: Vec3
  readonly triggers: readonly (readonly string[])[]
}

function samePos(a: Vec3, b: Vec3): boolean {
  return a.x === b.x && a.y === b.y && a.z === b.z
}

function makeSlotTriggers(liftA: string, liftAInv: string, liftB: string, liftBInv: string): string[][] {
  return [
    [liftA, 'U', liftAInv],
    [liftA, "U'", liftAInv],
    [liftA, 'U2', liftAInv],
    [liftB, 'U', liftBInv],
    [liftB, "U'", liftBInv],
    [liftB, 'U2', liftBInv],
  ]
}

const F2L_SLOTS: readonly F2LSlot[] = [
  {
    id: 'FR',
    cornerPos: { x: 1, y: -1, z: 1 },
    edgePos: { x: 1, y: 0, z: 1 },
    triggers: makeSlotTriggers('R', "R'", "F'", 'F'),
  },
  {
    id: 'FL',
    cornerPos: { x: -1, y: -1, z: 1 },
    edgePos: { x: -1, y: 0, z: 1 },
    triggers: makeSlotTriggers("L'", 'L', 'F', "F'"),
  },
  {
    id: 'BL',
    cornerPos: { x: -1, y: -1, z: -1 },
    edgePos: { x: -1, y: 0, z: -1 },
    triggers: makeSlotTriggers('L', "L'", "B'", 'B'),
  },
  {
    id: 'BR',
    cornerPos: { x: 1, y: -1, z: -1 },
    edgePos: { x: 1, y: 0, z: -1 },
    triggers: makeSlotTriggers("R'", 'R', 'B', "B'"),
  },
]

const CROSS_INDICES: readonly number[] = FACELET_GEOMETRY.filter(
  (g) => g.position.y === -1 && Math.abs(g.position.x) + Math.abs(g.position.z) === 1,
).map((g) => g.index)

function isCrossPreserved(state: string): boolean {
  for (const idx of CROSS_INDICES) {
    if (state[idx] !== FACELET_GEOMETRY[idx].face) return false
  }
  return true
}

const SLOT_FACELET_INDICES: ReadonlyMap<string, readonly number[]> = (() => {
  const map = new Map<string, readonly number[]>()
  for (const slot of F2L_SLOTS) {
    const indices = FACELET_GEOMETRY.filter(
      (g) => samePos(g.position, slot.cornerPos) || samePos(g.position, slot.edgePos),
    ).map((g) => g.index)
    map.set(slot.id, indices)
  }
  return map
})()

function isSlotSolved(state: string, slot: F2LSlot): boolean {
  const indices = SLOT_FACELET_INDICES.get(slot.id)!
  for (const idx of indices) {
    if (state[idx] !== FACELET_GEOMETRY[idx].face) return false
  }
  return true
}

const U_MOVES_ONLY: readonly string[][] = [['U'], ["U'"], ['U2']]

/**
 * Tìm chuỗi trigger ngắn nhất để giải thêm một khe F2L `targetSlot` mà vẫn giữ
 * nguyên chữ thập trắng + các khe đã giải (`lockedSlots`).
 */
function findShortF2LSlotSolution(
  cube: CubeEngine,
  targetSlot: F2LSlot,
  unsolvedSlots: readonly F2LSlot[],
  maxNodes = 6000,
): string[] | null {
  const startState = cube.getStateString()
  if (isSlotSolved(startState, targetSlot) && isCrossPreserved(startState)) return []

  const locked = F2L_SLOTS.filter((s) => !unsolvedSlots.some((u) => u.id === s.id))
  const macros: readonly (readonly string[])[] = [
    ...U_MOVES_ONLY,
    ...targetSlot.triggers,
    // Nếu mảnh kẹt ở khe chưa giải khác, cho phép nhấc mảnh đó lên bằng 1 trigger của khe chưa giải.
    ...unsolvedSlots.filter((s) => s.id !== targetSlot.id).flatMap((s) => s.triggers.slice(0, 2)),
  ]

  interface Node {
    readonly state: string
    readonly parent: number
    readonly tokens: readonly string[]
    readonly lastWasU: boolean
  }

  const queue: Node[] = [{ state: startState, parent: -1, tokens: [], lastWasU: false }]
  const visited = new Set<string>([startState])

  for (let qi = 0; qi < queue.length; qi += 1) {
    if (queue.length >= maxNodes) break
    const node = queue[qi]
    for (let mi = 0; mi < macros.length; mi += 1) {
      const tokens = macros[mi]
      const isU = tokens.length === 1
      if (node.lastWasU && isU) continue
      const nextCube = new CubeEngine(node.state)
      nextCube.applyMoves(tokens)
      const nextState = nextCube.getStateString()
      if (visited.has(nextState)) continue
      if (!isCrossPreserved(nextState)) continue
      if (locked.some((slot) => !isSlotSolved(nextState, slot))) continue

      if (isSlotSolved(nextState, targetSlot)) {
        const path: string[] = [...tokens]
        let cursor = qi
        while (cursor > 0) {
          const prev = queue[cursor]
          path.unshift(...prev.tokens)
          cursor = prev.parent
        }
        return simplifyTokens(path)
      }

      visited.add(nextState)
      queue.push({ state: nextState, parent: qi, tokens, lastWasU: isU })
    }
  }
  return null
}

function solveCfopF2L(cube: CubeEngine): string[] {
  const moves: string[] = []
  let remaining = [...F2L_SLOTS]

  while (remaining.length > 0) {
    // Loại bỏ các khe đã vô tình giải xong.
    const state = cube.getStateString()
    remaining = remaining.filter((slot) => !isSlotSolved(state, slot))
    if (remaining.length === 0) break

    let bestTokens: string[] | null = null
    let bestSlot: F2LSlot | null = null

    for (const slot of remaining) {
      const candidate = findShortF2LSlotSolution(cube, slot, remaining, 3500)
      if (candidate && (!bestTokens || candidate.length < bestTokens.length)) {
        bestTokens = candidate
        bestSlot = slot
      }
    }

    if (bestTokens && bestSlot) {
      cube.applyMoves(bestTokens)
      moves.push(...bestTokens)
      remaining = remaining.filter((slot) => slot.id !== bestSlot!.id)
    } else {
      // Fallback an toàn cho trường hợp hiếm mảnh kẹt sâu nhiều khe: giải tuần tự góc + cạnh.
      const fallback: string[] = []
      solveFirstLayerCorners(cube, fallback)
      solveMiddleLayer(cube, [], fallback)
      moves.push(...simplifyTokens(fallback))
      break
    }
  }

  return simplifyTokens(moves)
}

const CFOP_U_MACROS = ['U', "U'", 'U2'].map((t) => ({ tokens: [t] }))

const CFOP_OLL_CROSS_MACROS = [
  ...CFOP_U_MACROS,
  { tokens: parseMoves("F R U R' U' F'").map((m) => m.token) },
  { tokens: parseMoves("F U R U' R' F'").map((m) => m.token) },
]

/** 7 OCLL chuẩn 2-Look OLL bằng face turn thuần HTM (U/D/L/R/F/B). */
const CFOP_OCLL_MACROS = [
  ...CFOP_U_MACROS,
  { tokens: parseMoves("R U R' U R U2 R'").map((m) => m.token) }, // Sune
  { tokens: parseMoves("R U2 R' U' R U' R'").map((m) => m.token) }, // Antisune
  { tokens: parseMoves("R U R' U R U' R' U R U2 R'").map((m) => m.token) }, // H
  { tokens: parseMoves("R U2 R2 U' R2 U' R2 U2 R").map((m) => m.token) }, // Pi
  { tokens: parseMoves("R2 D R' U2 R D' R' U2 R'").map((m) => m.token) }, // U
  { tokens: parseMoves("L F R' F' L' F R F'").map((m) => m.token) }, // T
  { tokens: parseMoves("F' L F R' F' L' F R").map((m) => m.token) }, // L
]

const CFOP_CORNER_PLL_MACROS = [
  ...CFOP_U_MACROS,
  { tokens: parseMoves("R U R' U' R' F R2 U' R' U' R U R' F'").map((m) => m.token) }, // T-Perm
  { tokens: parseMoves("F R U' R' U' R U R' F' R U R' U' R' F R F'").map((m) => m.token) }, // Y-Perm
]

const CFOP_EDGE_PLL_MACROS = [
  ...CFOP_U_MACROS,
  { tokens: parseMoves("R U' R U R U R U' R' U' R2").map((m) => m.token) }, // Ua-Perm
  { tokens: parseMoves("R2 U R U R' U' R' U' R' U R'").map((m) => m.token) }, // Ub-Perm
  { tokens: parseMoves("R2 U2 R U2 R2 U2 R2 U2 R U2 R2").map((m) => m.token) }, // H-Perm (pure face)
  { tokens: parseMoves("R' U' R U' R U R U' R' U R U R2 U' R'").map((m) => m.token) }, // Z-Perm (pure face)
]

const TOP_CORNER_PAIRS: readonly (readonly [Face, number, number])[] = [
  ['F', 0, 2],
  ['R', 9, 11],
  ['B', 45, 47],
  ['L', 36, 38],
]

function areLastLayerCornersAligned(cube: CubeEngine): boolean {
  const s = cube.getStateString()
  for (const [, a, b] of TOP_CORNER_PAIRS) {
    if (s[a] !== s[b]) return false
  }
  return true
}

function buildFastPlan(canonical: string): SolvePlan {
  const start = nowMs()
  if (canonical === SOLVED_STATE_STRING) {
    return {
      kind: 'fast',
      name: PLAN_NAMES.fast,
      moves: [],
      length: 0,
      elapsedMs: Math.round(nowMs() - start),
      meta: { guaranteedUnder22: true },
      stepExplanations: [],
    }
  }

  const cube = new CubeEngine(canonical)
  const moves: string[] = []
  const stepExplanations: StepExplanation[] = []

  const pushStage = (
    stageId: string,
    title: string,
    explanation: string,
    lessonId: string,
    algorithmId: string | undefined,
    stageMoves: readonly string[],
  ) => {
    const clean = simplifyTokens(stageMoves)
    if (clean.length === 0) return
    const startIndex = moves.length
    moves.push(...clean)
    stepExplanations.push({
      stageId,
      title,
      explanation,
      lessonId,
      algorithmId,
      startIndex,
      endIndex: moves.length,
    })
  }

  // 1. Cross tối ưu (<=8 HTM)
  const crossRaw: string[] = []
  solveCross(cube, crossRaw)
  pushStage(
    'cfop-cross',
    'Giai đoạn 1: Cross tối ưu ở mặt D',
    'Đưa 4 cạnh trắng xuống thẳng mặt đáy theo đường ngắn nhất.',
    'adv-2-cross-bottom',
    'algo-cross-land',
    crossRaw,
  )

  // 2. F2L từng khe (góc + cạnh đi cùng nhau)
  const f2lMoves = solveCfopF2L(cube)
  pushStage(
    'cfop-f2l',
    'Giai đoạn 2: Ghép 4 cặp F2L',
    'Ghép từng cặp góc + cạnh tầng 1–2 cùng lúc để hoàn thành cả hai tầng dưới nhanh hơn.',
    'inter-2-f2l-intro',
    'algo-f2l-pair-1',
    f2lMoves,
  )

  // 3. 2-Look OLL (Cross vàng + OCLL)
  const ollRaw: string[] = []
  if (!isYellowCrossDone(cube)) {
    const crossU = bfsMacroSolve(cube, isYellowCrossDone, CFOP_OLL_CROSS_MACROS)
    cube.applyMoves(crossU)
    ollRaw.push(...crossU)
  }
  if (!isYellowFaceDone(cube)) {
    const ocll = bfsMacroSolve(cube, isYellowFaceDone, CFOP_OCLL_MACROS)
    cube.applyMoves(ocll)
    ollRaw.push(...ocll)
  }
  pushStage(
    'cfop-oll',
    'Giai đoạn 3: 2-Look OLL (mặt vàng)',
    'Tạo chữ thập vàng rồi dùng đúng 1 trong 7 công thức góc (Sune/Antisune/H/Pi/U/T/L) để kín mặt vàng.',
    'adv-3-oll-2look',
    'algo-sune',
    ollRaw,
  )

  // 4. 2-Look PLL (Góc PLL + Cạnh PLL + AUF)
  const pllRaw: string[] = []
  if (!areLastLayerCornersAligned(cube)) {
    const cPll = bfsMacroSolve(cube, areLastLayerCornersAligned, CFOP_CORNER_PLL_MACROS)
    cube.applyMoves(cPll)
    pllRaw.push(...cPll)
  }
  if (!cube.isSolved()) {
    const ePll = bfsMacroSolve(cube, (c) => c.isSolved(), CFOP_EDGE_PLL_MACROS)
    cube.applyMoves(ePll)
    pllRaw.push(...ePll)
  }
  pushStage(
    'cfop-pll',
    'Giai đoạn 4: 2-Look PLL (hoàn tất khối)',
    'Xếp 4 góc tầng cuối bằng T/Y-Perm rồi xếp 4 cạnh bằng Ua/Ub/H/Z-Perm.',
    'adv-4-pll-2look',
    'algo-t-perm',
    pllRaw,
  )

  verifyPlanSolved(canonical, moves, 'fast')
  return {
    kind: 'fast',
    name: PLAN_NAMES.fast,
    moves,
    length: moves.length,
    elapsedMs: Math.max(0, Math.round(nowMs() - start)),
    meta: { guaranteedUnder22: moves.length <= 21 },
    stepExplanations,
  }
}

/* -------------------------------------------------------------------------- */
/*                  4. Impossible plan: Kociemba Two-Phase                    */
/* -------------------------------------------------------------------------- */

function buildImpossibleExplanations(
  moves: readonly string[],
  phase1Length: number,
  phase2Length: number,
  isShortOptimal: boolean,
): StepExplanation[] {
  if (moves.length === 0) return []
  if (isShortOptimal) {
    return [
      {
        stageId: 'kociemba-optimal',
        title: `Lời giải tối ưu (${moves.length} bước)`,
        explanation:
          'Khối chỉ cách trạng thái hoàn chỉnh vài nước, bộ giải tìm ra đường ngắn nhất tuyệt đối.',
        startIndex: 0,
        endIndex: moves.length,
      },
    ]
  }
  const explanations: StepExplanation[] = []
  if (phase1Length > 0) {
    explanations.push({
      stageId: 'kociemba-phase1',
      title: `Pha 1: Đưa khối về nhóm G1 (${phase1Length} bước)`,
      explanation:
        'Định hướng lại toàn bộ góc, cạnh và gom 4 cạnh lớp giữa vào đúng tầng giữa cùng lúc.',
      startIndex: 0,
      endIndex: phase1Length,
    })
  }
  if (phase2Length > 0 && phase1Length < moves.length) {
    explanations.push({
      stageId: 'kociemba-phase2',
      title: `Pha 2: Hoàn thiện bằng nửa vòng & U/D (${moves.length - phase1Length} bước)`,
      explanation:
        'Chỉ dùng U, D và các bước xoay 180° (R2, L2, F2, B2) để đưa mọi viên về đúng vị trí.',
      startIndex: phase1Length,
      endIndex: moves.length,
    })
  }
  return explanations
}

function buildImpossiblePlan(canonical: string, options: MultiPlanOptions): SolvePlan {
  const start = nowMs()
  if (canonical === SOLVED_STATE_STRING) {
    return {
      kind: 'impossible',
      name: PLAN_NAMES.impossible,
      moves: [],
      length: 0,
      elapsedMs: Math.round(nowMs() - start),
      meta: { guaranteedUnder22: true, phase1Length: 0, phase2Length: 0 },
      stepExplanations: [],
    }
  }

  const cubie = parseCubieState(canonical)
  const targetMax = options.maxImpossibleMoves ?? 21
  const budgetMs = options.timeBudgetMs ?? 2000

  // Tầng 1: scramble ngắn (<= 7 bước) -> tìm tối ưu tuyệt đối < 20ms.
  const shortRes = searchKociembaShort(cubie, Math.min(7, targetMax), 25)
  if (shortRes.moves) {
    verifyPlanSolved(canonical, shortRes.moves, 'impossible')
    return {
      kind: 'impossible',
      name: PLAN_NAMES.impossible,
      moves: shortRes.moves,
      length: shortRes.moves.length,
      elapsedMs: Math.max(0, Math.round(nowMs() - start)),
      meta: {
        guaranteedUnder22: shortRes.moves.length <= 21,
        canExtend: false,
        phase1Length: shortRes.phase1Length,
        phase2Length: shortRes.phase2Length,
      },
      stepExplanations: buildImpossibleExplanations(
        shortRes.moves,
        shortRes.phase1Length,
        shortRes.phase2Length,
        true,
      ),
    }
  }

  // Tầng 2: Kociemba Two-Phase với ngân sách thời gian (mặc định 2000ms).
  const res = searchKociemba(cubie, {
    maxTotal: targetMax,
    timeBudgetMs: budgetMs,
    maxPhase1Depth: Math.min(12, targetMax),
    shouldAbort: options.shouldAbort,
    onProgress: options.onProgress
      ? (p) =>
          options.onProgress?.({
            plan: 'impossible',
            stage: p.stage,
            depth1: p.depth1,
            depth2: p.depth2,
            elapsedMs: p.elapsedMs,
          })
      : undefined,
  })

  if (res.moves) {
    verifyPlanSolved(canonical, res.moves, 'impossible')
    return {
      kind: 'impossible',
      name: PLAN_NAMES.impossible,
      moves: res.moves,
      length: res.moves.length,
      elapsedMs: Math.max(0, Math.round(nowMs() - start)),
      meta: {
        guaranteedUnder22: res.moves.length <= 21,
        timedOut: false,
        canExtend: res.moves.length > 18,
        phase1Length: res.phase1Length,
        phase2Length: res.phase2Length,
      },
      stepExplanations: buildImpossibleExplanations(
        res.moves,
        res.phase1Length,
        res.phase2Length,
        false,
      ),
    }
  }

  // Fallback nếu hết ngân sách trước khi xuống tới <=21 (hoặc bị abort): nới maxTotal lên 25 với 400ms.
  if (!options.shouldAbort?.()) {
    const fallbackRes = searchKociemba(cubie, {
      maxTotal: Math.max(25, targetMax + 4),
      timeBudgetMs: 450,
      maxPhase1Depth: 11,
      shouldAbort: options.shouldAbort,
    })
    if (fallbackRes.moves) {
      verifyPlanSolved(canonical, fallbackRes.moves, 'impossible')
      return {
        kind: 'impossible',
        name: PLAN_NAMES.impossible,
        moves: fallbackRes.moves,
        length: fallbackRes.moves.length,
        elapsedMs: Math.max(0, Math.round(nowMs() - start)),
        meta: {
          guaranteedUnder22: fallbackRes.moves.length <= 21,
          timedOut: true,
          canExtend: true,
          note:
            fallbackRes.moves.length <= 21
              ? undefined
              : `Gần tối ưu (${fallbackRes.moves.length} HTM, hết ${(budgetMs / 1000).toFixed(1)}s) — bấm Tìm thêm +3s`,
          phase1Length: fallbackRes.phase1Length,
          phase2Length: fallbackRes.phase2Length,
        },
        stepExplanations: buildImpossibleExplanations(
          fallbackRes.moves,
          fallbackRes.phase1Length,
          fallbackRes.phase2Length,
          false,
        ),
      }
    }
  }

  // Fallback cuối cùng nếu Worker bị ngắt sớm hoặc hết sạch thời gian: dùng CFOP nhanh.
  const fastFallback = buildFastPlan(canonical)
  return {
    ...fastFallback,
    kind: 'impossible',
    name: PLAN_NAMES.impossible,
    elapsedMs: Math.max(0, Math.round(nowMs() - start)),
    meta: {
      guaranteedUnder22: fastFallback.length <= 21,
      timedOut: true,
      canExtend: true,
      note: 'Hết thời gian tìm kiếm — dùng tạm lời giải nhanh, bấm Tìm thêm +3s để tìm ≤21 bước',
    },
  }
}

/* -------------------------------------------------------------------------- */
/*                                 API chính                                  */
/* -------------------------------------------------------------------------- */

function resolveInputState(options: MultiPlanOptions): string {
  if (typeof options.state === 'string' && options.state.trim() !== '') {
    const { canonical } = validateAndCanonicalize(options.state.trim(), options.colorScheme)
    return canonical
  }
  if (typeof options.scramble === 'string') {
    const trimmed = options.scramble.trim()
    if (trimmed === '') return SOLVED_STATE_STRING
    const cube = new CubeEngine(SOLVED_STATE_STRING)
    cube.applyMoves(trimmed)
    const state = cube.getStateString()
    const { canonical } = validateAndCanonicalize(state, options.colorScheme)
    return canonical
  }
  throw new SolveError('Cần truyền chuỗi scramble hoặc trạng thái 54 ô màu để giải.')
}

export function solveMultiPlan(options: MultiPlanOptions): MultiPlanResponse {
  const canonical = resolveInputState(options)
  const requested = options.plans && options.plans.length > 0 ? options.plans : DEFAULT_PLANS
  const plans: SolvePlan[] = []

  for (const kind of requested) {
    if (options.shouldAbort?.()) break
    let plan: SolvePlan
    switch (kind) {
      case 'lesson':
        plan = buildLessonPlan(canonical)
        break
      case 'easy':
        plan = buildEasyPlan(canonical)
        break
      case 'fast':
        plan = buildFastPlan(canonical)
        break
      case 'impossible':
        plan = buildImpossiblePlan(canonical, options)
        break
    }
    plans.push(plan)
    options.onPlan?.(plan)
  }

  return { state: canonical, plans }
}

export { SolveError, type ColorScheme }
