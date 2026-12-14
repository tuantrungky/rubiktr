import { describe, expect, it } from 'vitest';
import {
  isTimerButtonDisabled,
  reduceTimerPhase,
  type TimerPhase,
} from '../../src/components/TimerDisplay';

describe('TimerDisplay phase logic', () => {
  it('never disables the stop action while the timer is running', () => {
    expect(isTimerButtonDisabled('running', true)).toBe(false);
    expect(isTimerButtonDisabled('running', false)).toBe(false);
    expect(isTimerButtonDisabled('idle', true)).toBe(true);
    expect(isTimerButtonDisabled('holding', true)).toBe(true);
    expect(isTimerButtonDisabled('ready', true)).toBe(true);
  });

  it('cannot start holding while disabled', () => {
    expect(reduceTimerPhase('idle', 'press', true)).toBe('idle');
    expect(reduceTimerPhase('idle', 'press', false)).toBe('holding');
    expect(reduceTimerPhase('holding', 'press')).toBe('holding');
  });

  it('goes holding -> ready -> running and back to idle on stop', () => {
    const ready = reduceTimerPhase('holding', 'holdElapsed');
    expect(ready).toBe('ready');
    expect(reduceTimerPhase(ready, 'release')).toBe('running');
    expect(reduceTimerPhase('running', 'stop')).toBe('idle');
  });

  it('releasing during holding cancels instead of starting', () => {
    expect(reduceTimerPhase('holding', 'release')).toBe('idle');
  });

  it('does not start if disabled became true while ready', () => {
    expect(reduceTimerPhase('ready', 'release', true)).toBe('idle');
  });

  it('ignores actions that do not apply to the current phase', () => {
    const untouched: TimerPhase[] = ['idle', 'holding', 'ready', 'running'];
    for (const phase of untouched) {
      expect(reduceTimerPhase(phase, 'holdElapsed')).toBe(
        phase === 'holding' ? 'ready' : phase,
      );
    }
    expect(reduceTimerPhase('idle', 'stop')).toBe('idle');
    expect(reduceTimerPhase('holding', 'reset')).toBe('idle');
  });
});
