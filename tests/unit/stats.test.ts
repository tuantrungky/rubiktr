import { describe, expect, it } from 'vitest';
import type { SolveRecord } from '../../shared/types';
import {
  computeAo5,
  computeAo12,
  computeAverageOfN,
  computeBest,
  computeBestAverageOfN,
  computeMean,
  computeMeanOfValid,
  computeStats,
  effectiveTimeMs,
  formatTimeMs,
  withPenalty,
} from '../../shared/stats';

const validFive: SolveRecord[] = [1000, 2000, 3000, 4000, 5000].map((timeMs) => ({ timeMs }));
const withOneDnf: SolveRecord[] = [...validFive, { timeMs: 9999, penalty: 'DNF' }];
const withOneDnfInFive: SolveRecord[] = [
  { timeMs: 1000 },
  { timeMs: 2000 },
  { timeMs: 3000 },
  { timeMs: 4000 },
  { timeMs: 5000, penalty: 'DNF' },
];
const withTwoDnf: SolveRecord[] = [
  { timeMs: 1000 },
  { timeMs: 2000, penalty: 'DNF' },
  { timeMs: 3000, penalty: 'DNF' },
  { timeMs: 4000 },
  { timeMs: 5000 },
];

describe('stats', () => {
  it('applies +2 and DNF penalties', () => {
    expect(effectiveTimeMs(12345, 'NONE')).toBe(12345);
    expect(effectiveTimeMs(12345, 'PLUS2')).toBe(14345);
    expect(effectiveTimeMs(12345, 'DNF')).toBeNull();
    expect(withPenalty({ timeMs: 12345 }, 'PLUS2').effectiveMs).toBe(14345);
    expect(withPenalty({ timeMs: 12345 }, 'DNF').effectiveMs).toBeNull();
  });

  it('computes averages with 0 or 1 DNF and rejects 2 DNF', () => {
    expect(computeAverageOfN(validFive, 5)).toBe(3000);
    expect(computeAo5(validFive)).toBe(3000);
    expect(computeAo12(validFive)).toBeNull();
    expect(computeAverageOfN(withOneDnf, 5)).toBe(4000);
    expect(computeAo5(withOneDnf)).toBe(4000);
    // 1 DNF: bỏ DNF (chậm nhất) + bỏ 1 nhanh nhất -> avg(2000,3000,4000) = 3000
    expect(computeAverageOfN(withOneDnfInFive, 5)).toBe(3000);
    expect(computeAo5(withOneDnfInFive)).toBe(3000);
    expect(computeAverageOfN(withTwoDnf, 5)).toBeNull();
    expect(computeAo5(withTwoDnf)).toBeNull();
    expect(() => computeAverageOfN(validFive, 2)).toThrow(RangeError);
    expect(computeAverageOfN(validFive.slice(0, 4), 5)).toBeNull();
  });

  it('computes best, mean and valid mean', () => {
    expect(computeBest(validFive)).toBe(1000);
    expect(computeMean(validFive)).toBe(3000);
    expect(computeMean(withOneDnf)).toBeNull();
    expect(computeMeanOfValid(withOneDnf)).toBe(3000);
    expect(computeBest(withOneDnf)).toBe(1000);
    expect(computeBestAverageOfN([1000, 2000, 3000, 4000, 5000, 6000].map((timeMs) => ({ timeMs })), 5)).toBe(3000);
  });

  it('computes a full summary', () => {
    const twelve = Array.from({ length: 12 }, (_, index) => ({ timeMs: 1000 * (index + 1) }));
    const stats = computeStats(twelve);
    expect(stats.totalSolves).toBe(12);
    expect(stats.validSolves).toBe(12);
    expect(stats.bestMs).toBe(1000);
    expect(stats.meanMs).toBe(6500);
    expect(stats.currentAo5Ms).toBe(10000);
    expect(stats.bestAo5Ms).toBe(3000);
    expect(stats.currentAo12Ms).toBe(6500);
    expect(stats.bestAo12Ms).toBe(6500);
  });

  it('formats timer times', () => {
    expect(formatTimeMs(34250)).toBe('34.25');
    expect(formatTimeMs(65000)).toBe('1:05.00');
    expect(formatTimeMs(0)).toBe('0.00');
    expect(formatTimeMs(-1000)).toBe('0.00');
    expect(formatTimeMs(null)).toBe('DNF');
  });
});