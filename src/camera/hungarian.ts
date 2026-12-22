const MAX_FINITE_COST = 1e9

export interface HungarianResult {
  readonly assignment: Int32Array
  readonly totalCost: number
}

/**
 * Chuẩn hoá giá trị chi phí về số thực hữu hạn trong [-MAX_FINITE_COST, MAX_FINITE_COST].
 * Các giá trị NaN hoặc +Infinity được quy về chi phí lớn hữu hạn để thuật toán
 * Hungarian luôn hội tụ an toàn.
 */
function sanitizeCost(value: number): number {
  if (Number.isNaN(value) || value === Number.POSITIVE_INFINITY) {
    return MAX_FINITE_COST
  }
  if (value === Number.NEGATIVE_INFINITY) {
    return -MAX_FINITE_COST
  }
  if (value > MAX_FINITE_COST) return MAX_FINITE_COST
  if (value < -MAX_FINITE_COST) return -MAX_FINITE_COST
  return value
}

/**
 * Giải bài toán gán tối thiểu chi phí n×n bằng thuật toán Hungarian (Kuhn-Munkres /
 * Jonker-Volgenant dùng mảng 1 chiều Float64Array), độ phức tạp O(n³), 0 dependency.
 *
 * @param costMatrix Ma trận n×n dạng phẳng row-major (độ dài >= n * n).
 * @param n Kích thước ma trận vuông (ví dụ 48 cho 48 ô × 6 màu × 8 slot).
 * @returns `assignment[row] = col` là cột tối ưu được gán cho mỗi hàng, kèm `totalCost`.
 */
export function solveHungarian(
  costMatrix: Float64Array | readonly number[],
  n: number,
): HungarianResult {
  if (!Number.isInteger(n) || n < 0) {
    throw new RangeError(`Kích thước ma trận Hungarian không hợp lệ: ${n}`)
  }
  if (n === 0) {
    return { assignment: new Int32Array(0), totalCost: 0 }
  }
  if (costMatrix.length < n * n) {
    throw new RangeError(
      `Ma trận chi phí cần ít nhất ${n * n} phần tử (nhận ${costMatrix.length}).`,
    )
  }

  // Chuẩn hoá toàn bộ ma trận sang Float64Array hữu hạn và trừ min mỗi hàng
  // để giữ thế vị (potentials) nhỏ, ổn định số học.
  const sanitized = new Float64Array(n * n)
  const normalized = new Float64Array(n * n)
  for (let i = 0; i < n; i += 1) {
    const rowOffset = i * n
    let rowMin = Number.POSITIVE_INFINITY
    for (let j = 0; j < n; j += 1) {
      const c = sanitizeCost(costMatrix[rowOffset + j])
      sanitized[rowOffset + j] = c
      if (c < rowMin) rowMin = c
    }
    for (let j = 0; j < n; j += 1) {
      normalized[rowOffset + j] = sanitized[rowOffset + j] - rowMin
    }
  }

  // Thuật toán 1-indexed O(n^3): u, v là thế vị hàng/cột; p[j] là hàng gán cho cột j.
  const u = new Float64Array(n + 1)
  const v = new Float64Array(n + 1)
  const p = new Int32Array(n + 1)
  const way = new Int32Array(n + 1)
  const minv = new Float64Array(n + 1)
  const used = new Uint8Array(n + 1)

  for (let i = 1; i <= n; i += 1) {
    p[0] = i
    let j0 = 0
    minv.fill(Number.POSITIVE_INFINITY)
    used.fill(0)

    do {
      used[j0] = 1
      const i0 = p[j0]
      const rowOffset = (i0 - 1) * n
      let delta = Number.POSITIVE_INFINITY
      let j1 = 0

      for (let j = 1; j <= n; j += 1) {
        if (used[j] === 0) {
          const cur = normalized[rowOffset + (j - 1)] - u[i0] - v[j]
          if (cur < minv[j]) {
            minv[j] = cur
            way[j] = j0
          }
          if (minv[j] < delta) {
            delta = minv[j]
            j1 = j
          }
        }
      }

      for (let j = 0; j <= n; j += 1) {
        if (used[j] !== 0) {
          u[p[j]] += delta
          v[j] -= delta
        } else {
          minv[j] -= delta
        }
      }

      j0 = j1
    } while (p[j0] !== 0)

    do {
      const j1 = way[j0]
      p[j0] = p[j1]
      j0 = j1
    } while (j0 !== 0)
  }

  const assignment = new Int32Array(n)
  for (let j = 1; j <= n; j += 1) {
    const row = p[j] - 1
    if (row >= 0 && row < n) {
      assignment[row] = j - 1
    }
  }

  let totalCost = 0
  for (let i = 0; i < n; i += 1) {
    totalCost += sanitized[i * n + assignment[i]]
  }

  return { assignment, totalCost }
}
