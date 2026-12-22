import { describe, expect, it } from 'vitest'
import { createSolvedCube, FACELET_GEOMETRY, SOLVED_STATE_STRING } from '../../shared/cubeEngine'
import { createRandomScrambledCube } from '../../shared/scramble'
import {
  ALL_CUBIE_POSITION_KEYS,
  CENTER_POSITION_KEYS,
  getLessonFocusPositions,
  positionKey,
} from '../../src/cube3d/lessonFocus'

function colorsAtPosition(stateString: string, key: string): string[] {
  return FACELET_GEOMETRY.filter(
    (f) => positionKey(f.position.x, f.position.y, f.position.z) === key,
  ).map((f) => stateString[f.index])
}

describe('getLessonFocusPositions', () => {
  it('always includes all 6 center positions across every group and random states', () => {
    expect(CENTER_POSITION_KEYS).toHaveLength(6)
    const groups = [
      ['cross', 'basic-2-white-cross'],
      ['first-layer', 'basic-3-first-corners'],
      ['second-layer', 'basic-4-second-edges'],
      ['f2l', 'inter-2-f2l-intro'],
      ['oll-cross', 'basic-5-yellow-cross'],
      ['oll-corners', 'basic-6-yellow-align'],
      ['oll', 'adv-3-oll-2look'],
      ['pll-corners', 'adv-4-pll-2look'],
      ['pll-edges', 'adv-4-pll-2look'],
      ['pll', 'basic-7-final-solve'],
      ['demo', 'basic-1-notation'],
      [null, 'basic-2-white-cross'],
      [undefined, 'basic-4-second-edges'],
    ] as const

    const states = [
      SOLVED_STATE_STRING,
      createRandomScrambledCube().stateString,
      createRandomScrambledCube().stateString,
    ]

    for (const state of states) {
      for (const [category, lessonId] of groups) {
        const focus = getLessonFocusPositions(state, category, lessonId)
        for (const centerKey of CENTER_POSITION_KEYS) {
          expect(
            focus.has(centerKey),
            `Thiếu tâm ${centerKey} cho (${String(category)}, ${lessonId})`,
          ).toBe(true)
        }
      }
    }
  })

  it('selects 4 white edges + 6 centers for cross even after moves/scrambles', () => {
    const moved = createSolvedCube().applyMoves("F' U L' U'").getStateString()
    for (const state of [SOLVED_STATE_STRING, moved, createRandomScrambledCube().stateString]) {
      const focus = getLessonFocusPositions(state, 'cross', 'basic-2-white-cross')
      expect(focus.size).toBe(10)
      for (const key of focus) {
        if (CENTER_POSITION_KEYS.includes(key)) continue
        const colors = colorsAtPosition(state, key)
        expect(colors).toHaveLength(2)
        expect(colors).toContain('D')
      }
    }
  })

  it('selects 4 white edges + 4 white corners + 6 centers for first-layer', () => {
    const scrambled = createRandomScrambledCube().stateString
    const focus = getLessonFocusPositions(scrambled, 'first-layer', 'basic-3-first-corners')
    expect(focus.size).toBe(14)
    for (const key of focus) {
      if (CENTER_POSITION_KEYS.includes(key)) continue
      expect(colorsAtPosition(scrambled, key)).toContain('D')
    }

    const inferred = getLessonFocusPositions(scrambled, 'trigger', 'basic-3-first-corners')
    expect([...inferred].sort()).toEqual([...focus].sort())
  })

  it('selects 4 middle-layer edges (no U, no D) + 6 centers for second-layer', () => {
    const scrambled = createRandomScrambledCube().stateString
    const focus = getLessonFocusPositions(scrambled, 'second-layer', 'basic-4-second-edges')
    expect(focus.size).toBe(10)
    for (const key of focus) {
      if (CENTER_POSITION_KEYS.includes(key)) continue
      const colors = colorsAtPosition(scrambled, key)
      expect(colors).toHaveLength(2)
      expect(colors).not.toContain('U')
      expect(colors).not.toContain('D')
    }
  })

  it('selects yellow last-layer pieces correctly for OLL and PLL variants', () => {
    const scrambled = createRandomScrambledCube().stateString

    const ollCross = getLessonFocusPositions(scrambled, 'oll-cross', 'basic-5-yellow-cross')
    expect(ollCross.size).toBe(10)
    for (const key of ollCross) {
      if (CENTER_POSITION_KEYS.includes(key)) continue
      const colors = colorsAtPosition(scrambled, key)
      expect(colors).toHaveLength(2)
      expect(colors).toContain('U')
    }

    const ollAll = getLessonFocusPositions(scrambled, 'oll', 'adv-3-oll-2look')
    expect(ollAll.size).toBe(14)
    for (const key of ollAll) {
      if (CENTER_POSITION_KEYS.includes(key)) continue
      expect(colorsAtPosition(scrambled, key)).toContain('U')
    }

    const pllCorners = getLessonFocusPositions(scrambled, 'pll-corners', 'adv-4-pll-2look')
    expect(pllCorners.size).toBe(10)
    for (const key of pllCorners) {
      if (CENTER_POSITION_KEYS.includes(key)) continue
      const colors = colorsAtPosition(scrambled, key)
      expect(colors).toHaveLength(3)
      expect(colors).toContain('U')
    }

    const pllAll = getLessonFocusPositions(scrambled, 'pll', 'adv-4-pll-2look')
    expect(pllAll.size).toBe(14)
  })

  it('keeps all 26 valid cubie keys for demo and returns valid coordinates on random scrambles', () => {
    const focus = getLessonFocusPositions(SOLVED_STATE_STRING, 'demo', 'basic-1-notation')
    expect(focus.size).toBe(26)
    expect([...focus].sort()).toEqual([...ALL_CUBIE_POSITION_KEYS].sort())

    for (let i = 0; i < 10; i += 1) {
      const scrambled = createRandomScrambledCube().stateString
      const pll = getLessonFocusPositions(scrambled, 'pll', 'basic-7-final-solve')
      expect(pll.size).toBe(14)
      for (const key of pll) {
        expect(key).toMatch(/^-?[01],-?[01],-?[01]$/)
        expect(key).not.toBe('0,0,0')
      }
    }
  })

  it('handles malformed state strings safely without throwing', () => {
    const fallback = getLessonFocusPositions('short', 'cross', 'basic-2-white-cross')
    expect(fallback.size).toBe(6)
    for (const centerKey of CENTER_POSITION_KEYS) {
      expect(fallback.has(centerKey)).toBe(true)
    }
  })
})
