import { describe, expect, it } from 'vitest'
import { detectNewPb, effectiveSolveMs } from '../../src/utils/pb'

describe('effectiveSolveMs', () => {
  it('returns timeMs for ok, adds 2000ms for plus2, and returns null for dnf', () => {
    expect(effectiveSolveMs(12340, 'ok')).toBe(12340)
    expect(effectiveSolveMs(12340, 'plus2')).toBe(14340)
    expect(effectiveSolveMs(12340, 'dnf')).toBeNull()
  })
})

describe('detectNewPb', () => {
  it('returns false when there is no previous PB (prevBestMs === null)', () => {
    expect(detectNewPb(null, 10000, 'ok')).toBe(false)
    expect(detectNewPb(null, 10000, 'plus2')).toBe(false)
    expect(detectNewPb(null, 10000, 'dnf')).toBe(false)
  })

  it('returns false when effective time equals previous PB', () => {
    expect(detectNewPb(15000, 15000, 'ok')).toBe(false)
    expect(detectNewPb(15000, 13000, 'plus2')).toBe(false)
  })

  it('returns true when ok solve is strictly faster than previous PB', () => {
    expect(detectNewPb(30000, 29999, 'ok')).toBe(true)
    expect(detectNewPb(30000, 12500, 'ok')).toBe(true)
  })

  it('returns false when ok solve is slower than previous PB', () => {
    expect(detectNewPb(15000, 16000, 'ok')).toBe(false)
  })

  it('returns true when +2 penalty solve is still faster than previous PB', () => {
    expect(detectNewPb(30000, 27000, 'plus2')).toBe(true)
  })

  it('returns false when +2 penalty pushes solve past previous PB', () => {
    expect(detectNewPb(30000, 28500, 'plus2')).toBe(false)
    expect(detectNewPb(30000, 29000, 'plus2')).toBe(false)
  })

  it('returns false for DNF even when raw time is faster than previous PB', () => {
    expect(detectNewPb(30000, 10000, 'dnf')).toBe(false)
  })

  it('returns false for invalid non-positive or non-finite inputs', () => {
    expect(detectNewPb(0, 1000, 'ok')).toBe(false)
    expect(detectNewPb(30000, 0, 'ok')).toBe(false)
    expect(detectNewPb(30000, Number.NaN, 'ok')).toBe(false)
    expect(detectNewPb(Number.NaN, 1000, 'ok')).toBe(false)
  })
})
