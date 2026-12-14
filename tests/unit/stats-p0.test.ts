import { describe, expect, it } from 'vitest';
import type { SolveRecord } from '../../shared/types';
import { computeMean, computeMeanOfValid, computeStats, formatTimeMs } from '../../shared/stats';

const fiveValid: SolveRecord[] = [1000, 2000, 3000, 4000, 5000].map((timeMs) => ({ timeMs }));
const oneDnf: SolveRecord[] = [...fiveValid, { timeMs: 9999, penalty: 'DNF' }];
const twoDnfInFive: SolveRecord[] = [
  { timeMs: 1000 },
  { timeMs: 2000, penalty: 'DNF' },
  { timeMs: 3000, penalty: 'DNF' },
  { timeMs: 4000 },
  { timeMs: 5000 },
];
const allDnf: SolveRecord[] = fiveValid.map((solve) => ({ ...solve, penalty: 'DNF' }));

describe('formatTimeMs P0 edge cases', () => {
  it('carries to the next minute at 59.995s and 59.996s', () => {
    expect(formatTimeMs(59995)).toBe('1:00.00');
    expect(formatTimeMs(59996)).toBe('1:00.00');
    expect(formatTimeMs(119995)).toBe('2:00.00');
    expect(formatTimeMs(119996)).toBe('2:00.00');
  });

  it('never renders NaN for non-finite input', () => {
    expect(formatTimeMs(Number.NaN)).toBe('—');
    expect(formatTimeMs(Number.POSITIVE_INFINITY)).toBe('—');
    expect(formatTimeMs(Number.NEGATIVE_INFINITY)).toBe('—');
  });

  it('keeps normal centisecond formatting and clamps negatives', () => {
    expect(formatTimeMs(34250)).toBe('34.25');
    expect(formatTimeMs(59994)).toBe('59.99');
    expect(formatTimeMs(-1000)).toBe('0.00');
    expect(formatTimeMs(0)).toBe('0.00');
    expect(formatTimeMs(null)).toBe('DNF');
  });
});

describe('stats: DNF vs insufficient vs mean', () => {
  it('marks Ao5 as DNF only when the window has >= 2 DNF', () => {
    const two = computeStats(twoDnfInFive);
    expect(two.currentAo5Ms).toBeNull();
    expect(two.currentAo5IsDnf).toBe(true);

    const insufficient = computeStats(fiveValid.slice(0, 4));
    expect(insufficient.currentAo5Ms).toBeNull();
    expect(insufficient.currentAo5IsDnf).toBe(false);
  });

  it('treats one DNF as a valid WCA average, not DNF', () => {
    const stats = computeStats(oneDnf);
    expect(stats.currentAo5Ms).toBe(4000);
    expect(stats.currentAo5IsDnf).toBe(false);
    // WCA Mean vẫn null khi có DNF, nhưng dashboard dùng mean-of-valid.
    expect(computeMean(oneDnf)).toBeNull();
    expect(computeMeanOfValid(oneDnf)).toBe(3000);
    expect(stats.meanMs).toBe(3000);
  });

  it('shows no Mean when every solve is DNF', () => {
    const stats = computeStats(allDnf);
    expect(stats.meanMs).toBeNull();
    expect(computeMeanOfValid(allDnf)).toBeNull();
    expect(stats.currentAo5IsDnf).toBe(true);
  });
});
