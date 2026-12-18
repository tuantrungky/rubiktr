import { describe, expect, it } from 'vitest'
import { CubeEngine, SOLVED_STATE_STRING } from '../../shared/cubeEngine'
import { generateScramble } from '../../shared/scramble'
import { solveMultiPlan, SolveError, type PlanKind } from '../../src/solver/multiplan'
import type { ColorScheme } from '../../src/solver/solve'

describe('solveMultiPlan', () => {
  it('trả về 0 bước cho trạng thái đã giải ở cả 4 phương án', () => {
    const res = solveMultiPlan({ state: SOLVED_STATE_STRING })
    expect(res.state).toBe(SOLVED_STATE_STRING)
    expect(res.plans).toHaveLength(4)
    for (const plan of res.plans) {
      expect(plan.moves).toEqual([])
      expect(plan.length).toBe(0)
      expect(plan.meta.guaranteedUnder22).toBe(true)
    }
  })

  it('tìm tối ưu tuyệt đối cho các scramble ngắn 1–5 bước', () => {
    for (const scramble of ['R', 'R U', 'R U F', "R U R' U' F"]) {
      const targetLen = scramble.split(/\s+/).length
      const res = solveMultiPlan({ scramble })
      const byKind = Object.fromEntries(res.plans.map((p) => [p.kind, p])) as Record<
        PlanKind,
        (typeof res.plans)[number]
      >
      for (const plan of res.plans) {
        const solved = new CubeEngine(res.state).applyMoves(plan.moves).isSolved()
        expect(solved, `${scramble} (${plan.kind})`).toBe(true)
      }
      expect(byKind.impossible.length, scramble).toBeLessThanOrEqual(targetLen)
      expect(byKind.impossible.meta.guaranteedUnder22).toBe(true)
    }
  })

  it('15 scramble WCA 20 bước: cả 4 plan đều giải đúng, easy <= lesson, impossible <= 21 HTM ≥93%', () => {
    let under22Count = 0
    for (let seed = 1; seed <= 15; seed += 1) {
      const scramble = generateScramble({ length: 20, seed })
      const res = solveMultiPlan({ scramble, timeBudgetMs: 2000 })
      const byKind = Object.fromEntries(res.plans.map((p) => [p.kind, p])) as Record<
        PlanKind,
        (typeof res.plans)[number]
      >

      for (const kind of ['lesson', 'easy', 'fast', 'impossible'] as const) {
        const plan = byKind[kind]
        expect(plan, `seed ${seed} thiếu ${kind}`).toBeDefined()
        expect(plan.length).toBe(plan.moves.length)
        const check = new CubeEngine(res.state).applyMoves(plan.moves)
        expect(check.isSolved(), `seed ${seed} ${kind} không về solved`).toBe(true)

        // Mọi stepExplanations phải khớp chỉ số hợp lệ trong moves[].
        expect(plan.stepExplanations.length).toBeGreaterThan(0)
        for (const stage of plan.stepExplanations) {
          expect(stage.startIndex).toBeGreaterThanOrEqual(0)
          expect(stage.endIndex).toBeGreaterThan(stage.startIndex)
          expect(stage.endIndex).toBeLessThanOrEqual(plan.length)
          expect(stage.explanation.trim().length).toBeGreaterThan(0)
        }
      }

      expect(byKind.easy.length).toBeLessThanOrEqual(byKind.lesson.length)
      expect(byKind.fast.length).toBeLessThanOrEqual(95)
      if (byKind.impossible.length <= 21) {
        under22Count += 1
      }
    }

    expect(under22Count).toBeGreaterThanOrEqual(14)
  }, 30_000)

  it('hỗ trợ sơ đồ màu tuỳ biến (hoán đổi U/D và R/L)', () => {
    const scheme: ColorScheme = { U: 'D', D: 'U', R: 'L', L: 'R', F: 'F', B: 'B' }
    const remap = (s: string) =>
      [...s].map((ch) => scheme[ch as keyof ColorScheme] ?? ch).join('')
    const scrambled = new CubeEngine(SOLVED_STATE_STRING).applyMoves("R U F' L2").getStateString()
    const customState = remap(scrambled)
    const res = solveMultiPlan({ state: customState, colorScheme: scheme })
    for (const plan of res.plans) {
      const check = new CubeEngine(res.state).applyMoves(plan.moves)
      expect(check.isSolved()).toBe(true)
    }
  })

  it('từ chối các trạng thái khối bất hợp lệ với SolveError tiếng Việt', () => {
    // Thiếu màu: thay ký tự đầu 'U' thành 'R' → 10 R, 8 U
    const missing = 'R' + SOLVED_STATE_STRING.slice(1)
    expect(() => solveMultiPlan({ state: missing })).toThrow(SolveError)

    // Hai tâm đối diện trùng màu
    const badCenters = [...SOLVED_STATE_STRING]
    ;[badCenters[4], badCenters[31]] = [badCenters[31], badCenters[4]]
    expect(() => solveMultiPlan({ state: badCenters.join('') })).toThrow(SolveError)

    // Xoắn 1 góc (không chia hết cho 3)
    const twisted = [...SOLVED_STATE_STRING]
    const a = twisted[8]
    const b = twisted[9]
    const c = twisted[20]
    twisted[8] = b
    twisted[9] = c
    twisted[20] = a
    expect(() => solveMultiPlan({ state: twisted.join('') })).toThrow(SolveError)

    // Lật 1 cạnh (tổng hướng lẻ)
    const flipped = [...SOLVED_STATE_STRING]
    ;[flipped[7], flipped[19]] = [flipped[19], flipped[7]]
    expect(() => solveMultiPlan({ state: flipped.join('') })).toThrow(SolveError)
  })
})
