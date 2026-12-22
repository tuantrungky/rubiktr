import { describe, expect, it } from 'vitest'
import { solveHungarian } from '../../src/camera/hungarian'

function bruteForceMinCost(costs: readonly number[], n: number): number {
  const used = new Array<boolean>(n).fill(false)
  let best = Number.POSITIVE_INFINITY

  function dfs(row: number, acc: number): void {
    if (acc >= best) return
    if (row === n) {
      best = acc
      return
    }
    const base = row * n
    for (let col = 0; col < n; col += 1) {
      if (used[col]) continue
      used[col] = true
      dfs(row + 1, acc + costs[base + col])
      used[col] = false
    }
  }

  dfs(0, 0)
  return best
}

function makeRng(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (1664525 * state + 1013904223) >>> 0
    return state / 0x100000000
  }
}

describe('solveHungarian', () => {
  it('khớp nghiệm tối ưu tuyệt đối với brute force cho mọi ma trận nhỏ n = 1..6', () => {
    const rand = makeRng(20261222)
    for (let n = 1; n <= 6; n += 1) {
      for (let trial = 0; trial < 25; trial += 1) {
        const costs = new Float64Array(n * n)
        for (let i = 0; i < n * n; i += 1) {
          costs[i] = Math.round(rand() * 200) / 2
        }

        const expectedMin = bruteForceMinCost(Array.from(costs), n)
        const { assignment, totalCost } = solveHungarian(costs, n)

        expect(assignment).toHaveLength(n)
        expect(new Set(assignment).size).toBe(n)
        let actualSum = 0
        for (let r = 0; r < n; r += 1) {
          const c = assignment[r]
          expect(c).toBeGreaterThanOrEqual(0)
          expect(c).toBeLessThan(n)
          actualSum += costs[r * n + c]
        }
        expect(totalCost).toBeCloseTo(expectedMin, 6)
        expect(actualSum).toBeCloseTo(expectedMin, 6)
      }
    }
  })

  it('tìm được nghiệm tối ưu dây chuyền trên case Đỏ/Cam/Vàng mà greedy bị sai', () => {
    // 3 ô (U-vàng, R-đỏ, L-cam) × 3 màu × 1 slot = 3×3:
    // - Ô 0 (thật là Vàng) bị ngả ấm: dist(Đỏ)=10, dist(Vàng)=11, dist(Cam)=80
    // - Ô 1 (thật là Cam) bị ngả ấm: dist(Vàng)=12, dist(Cam)=14, dist(Đỏ)=90
    // - Ô 2 (thật là Đỏ): dist(Đỏ)=0, dist(Vàng)=35, dist(Cam)=45
    // Top-1 của Ô 0 là Đỏ (tranh với Ô 2); greedy đổi Ô 0 -> Cam (tốn 80) hoặc Ô 2 -> Cam (tốn 45),
    // còn Hungarian đổi dây chuyền Ô 0 -> Vàng (11) và Ô 1 -> Cam (14), Ô 2 -> Đỏ (0) => tổng 25!
    const cols = 3
    const matrix = new Float64Array([
      11, 10, 80, // Ô 0: [Vàng, Đỏ, Cam]
      12, 90, 14, // Ô 1: [Vàng, Đỏ, Cam]
      35, 0, 45, // Ô 2: [Vàng, Đỏ, Cam]
    ])
    const { assignment, totalCost } = solveHungarian(matrix, cols)
    expect(Array.from(assignment)).toEqual([0, 2, 1])
    expect(totalCost).toBeCloseTo(25, 6)
  })

  it('xử lý an toàn n=0, NaN, +Infinity, -Infinity và ném lỗi khi input sai kích thước', () => {
    const empty = solveHungarian(new Float64Array(0), 0)
    expect(empty.assignment).toHaveLength(0)
    expect(empty.totalCost).toBe(0)

    const dirty = new Float64Array([
      Number.NaN,
      Number.POSITIVE_INFINITY,
      5,
      10,
      Number.NEGATIVE_INFINITY,
      20,
      3,
      8,
      Number.NaN,
    ])
    const res = solveHungarian(dirty, 3)
    expect(new Set(res.assignment).size).toBe(3)
    expect(Number.isFinite(res.totalCost)).toBe(true)
    expect(Array.from(res.assignment)).toEqual([2, 1, 0])

    // Một hàng toàn NaN/Infinity vẫn phải hội tụ thành song ánh hợp lệ.
    const allBadRow = new Float64Array([
      Number.NaN,
      Number.POSITIVE_INFINITY,
      Number.NaN,
      2,
      5,
      9,
      8,
      1,
      6,
    ])
    const badRowRes = solveHungarian(allBadRow, 3)
    expect(new Set(badRowRes.assignment).size).toBe(3)
    expect(Number.isFinite(badRowRes.totalCost)).toBe(true)

    expect(() => solveHungarian(new Float64Array(4), -1)).toThrow(RangeError)
    expect(() => solveHungarian(new Float64Array(3), 2)).toThrow(RangeError)
  })

  it('giải ma trận 48×48 (48 ô × 6 màu × 8 slot) dưới 20ms', () => {
    const rand = makeRng(987654)
    const n = 48
    const costs = new Float64Array(n * n)
    for (let r = 0; r < n; r += 1) {
      for (let color = 0; color < 6; color += 1) {
        const base = rand() * 80
        for (let slot = 0; slot < 8; slot += 1) {
          costs[r * n + color * 8 + slot] = base
        }
      }
    }

    const start = performance.now()
    const { assignment, totalCost } = solveHungarian(costs, n)
    const elapsedMs = performance.now() - start

    expect(assignment).toHaveLength(48)
    expect(new Set(assignment).size).toBe(48)
    expect(Number.isFinite(totalCost)).toBe(true)
    expect(elapsedMs).toBeLessThan(20)
  })
})
