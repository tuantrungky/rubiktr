import { describe, expect, it } from 'vitest';
import {
  expandMove,
  invertAlgorithm,
  invertMove,
  isWholeCubeMove,
  isValidNotation,
  movesToString,
  normalizeNotation,
  parseMoves,
} from '../../shared/notation';

describe('notation', () => {
  it('parses tokens with suffix and amount', () => {
    const moves = parseMoves('R U2 F\'');
    expect(moves.map((move) => move.token)).toEqual(['R', 'U2', "F'"]);
    expect(moves.map((move) => move.amount)).toEqual([1, 2, -1]);
  });

  it('accepts arrays and empty input', () => {
    expect(parseMoves(['R', 'U'])).toHaveLength(2);
    expect(parseMoves('')).toEqual([]);
    expect(parseMoves('   ')).toEqual([]);
  });

  it('rejects invalid tokens', () => {
    expect(isValidNotation('R23')).toBe(false);
    expect(isValidNotation('R 2')).toBe(false);
    expect(isValidNotation('X')).toBe(false);
    expect(isValidNotation('Rw')).toBe(true);
  });

  it('normalizes wide moves and whitespace', () => {
    expect(normalizeNotation('  Rw   U ')).toBe('r U');
  });

  it('inverts moves and algorithms', () => {
    expect(invertMove(parseMoves('R2')[0]).token).toBe('R2');
    expect(invertMove(parseMoves("R'")[0]).token).toBe('R');
    expect(invertAlgorithm("R U2 F'")).toBe('F U2 R\'');
  });

  it('expands half turns and formats moves', () => {
    expect(expandMove(parseMoves('R2')[0]).map((move) => move.token)).toEqual(['R', 'R']);
    expect(expandMove(parseMoves("R'")[0]).map((move) => move.token)).toEqual(["R'"]);
    expect(movesToString(parseMoves('R U2'))).toBe('R U2');
  });

  it('recognizes whole cube moves', () => {
    expect(isWholeCubeMove(parseMoves('x')[0])).toBe(true);
    expect(isWholeCubeMove(parseMoves('R')[0])).toBe(false);
  });
});