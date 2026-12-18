import { describe, expect, it } from 'vitest'
import { createSolvedCube, CubeEngine, isSolved } from '../../shared/cubeEngine'
import { generateScramble } from '../../shared/scramble'
import { solveCube } from '../../src/solver/solve'

describe('audit fuzz: solver on 300 seeded scrambles', () => {
  it('mọi scramble 20 bước đều giải được và kết quả đưa về solved', () => {
    const slow: string[] = []
    for (let seed = 1; seed <= 300; seed += 1) {
      const scramble = generateScramble({ length: 20, seed })
      const state = createSolvedCube().applyMoves(scramble).getStateString()
      const started = performance.now()
      const solution = solveCube(state)
      const elapsed = performance.now() - started
      if (elapsed > 1500) slow.push(`${seed}:${elapsed.toFixed(0)}ms`)
      expect(isSolved(new CubeEngine(state).applyMoves(solution)), `seed ${seed}`).toBe(true)
    }
    if (slow.length > 0) console.log('slow solves (>1.5s):', slow.join(', '))
  }, 120_000)
})