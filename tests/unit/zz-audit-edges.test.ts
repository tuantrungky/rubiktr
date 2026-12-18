import { describe, expect, it } from 'vitest'
import { createSolvedCube, CubeEngine, isSolved } from '../../shared/cubeEngine'
import { generateScramble } from '../../shared/scramble'
import { solveCube } from '../../src/solver/solve'

function swapColors(state: string, a: string, b: string): string {
  return state.split('').map((ch) => (ch === a ? b : ch === b ? a : ch)).join('')
}

function scrambleState(scramble: string): CubeEngine {
  return new CubeEngine(createSolvedCube().getStateString()).applyMoves(scramble)
}

function expectSolvedFrom(scramble: string, label: string) {
  const state = scrambleState(scramble)
  const solution = solveCube(state.getStateString())
  expect(isSolved(state.applyMoves(solution)), `${label}: ${scramble} -> ${solution.join(' ')}`).toBe(true)
}

describe('audit solver edge cases', () => {
  it('scramble ngắn 1-12 bước đều giải', () => {
    for (let seed = 1; seed <= 120; seed += 1) {
      for (const length of [1, 2, 3, 5, 8, 12]) {
        expectSolvedFrom(generateScramble({ length, seed }), `seed ${seed} len ${length}`)
      }
    }
  }, 120_000)

  it('sau move slice/wide/x y z vẫn giải được (canonicalize theo center)', () => {
    const pres = ['M', "M'", 'E', "E'", 'S', "S'", 'x', "x'", 'y', 'y2', 'z', "z'"]
    for (let seed = 1; seed <= 120; seed += 1) {
      const pre = pres[seed % pres.length]
      const scramble = generateScramble({ length: 15, seed })
      expectSolvedFrom(`${pre} ${scramble}`, `seed ${seed} pre ${pre}`)
    }
  }, 120_000)

  it('center scheme đảo U/D, R/L, F/B vẫn giải', () => {
    for (const [a, b] of [['U', 'D'], ['R', 'L'], ['F', 'B']] as const) {
      for (let seed = 1; seed <= 20; seed += 1) {
        const scramble = generateScramble({ length: 18, seed })
        const raw = scrambleState(scramble)
        const swapped = new CubeEngine(swapColors(raw.getStateString(), a, b))
        const solution = solveCube(swapped.getStateString())
        expect(isSolved(swapped.applyMoves(solution)), `${a}/${b} seed ${seed}: ${scramble}`).toBe(true)
      }
    }
  }, 120_000)

  it('state sai (đảo 1 edge / xoay 1 corner) bị từ chối', () => {
    const base = createSolvedCube().getStateString()
    const arr = base.split('')
    const tmp = arr[1]
    arr[1] = arr[19]
    arr[19] = tmp
    const flipped = arr.join('')
    const arr2 = base.split('')
    const tmp2 = arr2[8]
    arr2[8] = arr2[18]
    arr2[18] = tmp2
    const twisted = arr2.join('')

    expect(() => solveCube(flipped)).toThrow()
    expect(() => solveCube(twisted)).toThrow()
  })

  it('thời gian giải 300 scramble 20 bước: max < 3s', () => {
    const times: number[] = []
    for (let seed = 1; seed <= 300; seed += 1) {
      const state = scrambleState(generateScramble({ length: 20, seed }))
      const t0 = performance.now()
      solveCube(state.getStateString())
      times.push(performance.now() - t0)
    }
    times.sort((a, b) => a - b)
    const p95 = times[Math.floor(times.length * 0.95)]
    const max = times[times.length - 1]
    console.log(`solver time ms: p50=${times[150].toFixed(0)} p95=${p95.toFixed(0)} max=${max.toFixed(0)}`)
    expect(max).toBeLessThan(3000)
  }, 120_000)
})