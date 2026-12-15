/**
 * SAQ — kiểm chứng độc lập solver solveCube (src/solver/solve.ts).
 *
 * Báo cáo-only: KHÔNG sửa solver. Nếu có failure, in scramble cụ thể
 * (seeded PRNG → tái hiện được) để master-orc xử lý.
 *
 * Chạy: npx vitest run tests/unit/saq-solver-check.test.ts
 */
import { describe, expect, it } from 'vitest'
import {
  CubeEngine,
  FACELET_GEOMETRY,
  SOLVED_STATE_STRING,
  createSolvedCube,
  isSolved,
} from '../../shared/cubeEngine'
import { SolveError, solveCube, type ColorScheme } from '../../src/solver/solve'

/* ------------------------------ tiện ích -------------------------------- */

/** LCG deterministic — failure tái hiện được với cùng seed. */
const makeRng = (seed: number): (() => number) => {
  let value = seed
  return () => {
    value = (value * 9301 + 49297) % 233280
    return value / 233280
  }
}

const FACES = ['U', 'D', 'L', 'R', 'F', 'B'] as const
const SUFFIXES = ['', "'", '2']

function randomScramble(rng: () => number, length = 20): string {
  const tokens: string[] = []
  let previous = ''
  for (let i = 0; i < length; i += 1) {
    let face = FACES[Math.floor(rng() * FACES.length)]
    while (face === previous) face = FACES[Math.floor(rng() * FACES.length)]
    previous = face
    tokens.push(face + SUFFIXES[Math.floor(rng() * SUFFIXES.length)])
  }
  return tokens.join(' ')
}

/** Chạy fn, bắt lỗi; fail test nếu không ném lỗi hoặc ném lỗi không phải SolveError. */
function captureSolveError(fn: () => unknown): SolveError {
  let thrown: unknown = null
  try {
    fn()
  } catch (err) {
    thrown = err
  }
  if (thrown === null) {
    throw new Error('expected solveCube to throw SolveError but it returned normally')
  }
  if (!(thrown instanceof SolveError)) {
    throw new Error(`expected SolveError but got: ${String(thrown)}`)
  }
  return thrown
}

/* ------------------------------- test ------------------------------------ */

describe('SAQ kiểm chứng độc lập solveCube', () => {
  it('30 scramble ngẫu nhiên: solveCube → apply lời giải bằng CubeEngine → isSolved', { timeout: 120_000 }, () => {
    const rng = makeRng(20261215)
    const failures: { scramble: string; error: string }[] = []
    const lengths: number[] = []

    for (let trial = 1; trial <= 30; trial += 1) {
      const scramble = randomScramble(rng)
      const state = createSolvedCube().applyMoves(scramble).getStateString()
      try {
        const solution = solveCube(state)
        if (isSolved(new CubeEngine(state).applyMoves(solution))) {
          lengths.push(solution.length)
        } else {
          failures.push({ scramble, error: 'apply lời giải xong nhưng khối KHÔNG solved' })
        }
      } catch (err) {
        failures.push({
          scramble,
          error: err instanceof Error ? `${err.name}: ${err.message}` : String(err),
        })
      }
    }

    const pass = 30 - failures.length
    const min = lengths.length > 0 ? Math.min(...lengths) : 0
    const max = lengths.length > 0 ? Math.max(...lengths) : 0
    const avg =
      lengths.length > 0
        ? lengths.reduce((sum, n) => sum + n, 0) / lengths.length
        : 0
    console.log(`[SAQ-verify] scramble ngẫu nhiên: ${pass}/30 pass`)
    console.log(`[SAQ-verify] số nước: min=${min} avg=${avg.toFixed(1)} max=${max}`)
    if (failures.length > 0) {
      console.log('[SAQ-verify] DANH SÁCH LỖI (báo cáo master-orc, KHÔNG sửa solver):')
      for (const f of failures) {
        console.log(`[SAQ-verify]   scramble="${f.scramble}" → ${f.error}`)
      }
    }
    expect(failures).toEqual([])
  })

  it('thừa màu (1 màu 10 viên) → SolveError tiếng Việt, không crash', () => {
    // Facelet 0 thuộc mặt U (không phải tâm): đổi U→R ⇒ U còn 8, R thành 10.
    const chars = [...SOLVED_STATE_STRING]
    expect(chars[0]).toBe('U')
    chars[0] = 'R'
    const err = captureSolveError(() => solveCube(chars.join('')))
    console.log(`[SAQ-verify] thừa màu (R=10): "${err.message}"`)
    expect(err.message).toMatch(/Mỗi màu chỉ có 9 viên/)
  })

  it('thiếu màu (1 màu 8 viên) → SolveError tiếng Việt, không crash', () => {
    // Facelet 32 thuộc mặt D (không phải tâm): đổi D→B ⇒ D còn 8, B thành 10.
    const chars = [...SOLVED_STATE_STRING]
    expect(chars[32]).toBe('D')
    chars[32] = 'B'
    const err = captureSolveError(() => solveCube(chars.join('')))
    console.log(`[SAQ-verify] thiếu màu (D=8): "${err.message}"`)
    expect(err.message).toMatch(/Mỗi màu chỉ có 9 viên/)
  })

  it('tâm trùng màu với mặt đối diện → SolveError tiếng Việt', () => {
    // (a) Scheme suy ra từ tâm: hoán đổi tâm D với 1 viên U bất kỳ
    //     (số màu vẫn đủ 9/9 nhưng U-tâm == D-tâm).
    const chars = [...SOLVED_STATE_STRING]
    chars[0] = 'D' // viên U thường → màu D
    chars[31] = 'U' // tâm D → màu U
    const errA = captureSolveError(() => solveCube(chars.join('')))
    console.log(`[SAQ-verify] tâm trùng (derive): "${errA.message}"`)
    expect(errA.message).toMatch(/đối diện/)

    // (b) Scheme truyền tường minh với U == D.
    const dupScheme: ColorScheme = { U: 'U', R: 'R', F: 'F', D: 'U', L: 'L', B: 'B' }
    const errB = captureSolveError(() => solveCube(SOLVED_STATE_STRING, dupScheme))
    console.log(`[SAQ-verify] tâm trùng (scheme truyền vào): "${errB.message}"`)
    expect(errB.message).toMatch(/đối diện/)
  })

  it('trạng thái không thể có (lật 1 cạnh) → SolveError tiếng Việt, không treo', () => {
    // Lật cạnh U-F: hoán đổi 2 facelet tại vị trí (0, 1, 1).
    const edgeGeoms = FACELET_GEOMETRY.filter(
      (g) => g.position.x === 0 && g.position.y === 1 && g.position.z === 1,
    )
    expect(edgeGeoms.length).toBe(2)
    const chars = [...SOLVED_STATE_STRING]
    ;[chars[edgeGeoms[0].index], chars[edgeGeoms[1].index]] = [
      chars[edgeGeoms[1].index],
      chars[edgeGeoms[0].index],
    ]
    const err = captureSolveError(() => solveCube(chars.join('')))
    console.log(`[SAQ-verify] lật 1 cạnh: "${err.message}"`)
    expect(err.message).toMatch(/cạnh bị lật sai/)
  })

  it('khối đã giải → trả mảng rỗng (sanity)', () => {
    expect(solveCube(SOLVED_STATE_STRING)).toEqual([])
  })
})