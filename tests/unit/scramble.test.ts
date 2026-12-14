import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SCRAMBLE_LENGTH,
  createRandomScrambledCube,
  generateScramble,
  isScrambleValid,
  validateScramble,
} from '../../shared/scramble';
import { invertAlgorithm, parseMoves } from '../../shared/notation';
import { SOLVED_STATE_STRING, createSolvedCube } from '../../shared/cubeEngine';

const AXIS: Record<string, string> = {
  U: 'y',
  D: 'y',
  R: 'x',
  L: 'x',
  F: 'z',
  B: 'z',
};

describe('scramble', () => {
  it('generates deterministic valid 20-move scrambles', () => {
    const first = generateScramble({ length: 20, seed: 12345 });
    const second = generateScramble({ length: 20, seed: 12345 });
    expect(first).toBe(second);

    const moves = parseMoves(first);
    expect(moves).toHaveLength(DEFAULT_SCRAMBLE_LENGTH);
    expect(moves.every((move) => ['U', 'D', 'L', 'R', 'F', 'B'].includes(move.base))).toBe(true);
    for (let i = 1; i < moves.length; i += 1) {
      expect(AXIS[moves[i - 1].base]).not.toBe(AXIS[moves[i].base]);
    }
    expect(validateScramble(first)).toEqual({ valid: true, errors: [] });
    expect(isScrambleValid(first)).toBe(true);
  });

  it('rejects wrong length and repeated axes', () => {
    expect(validateScramble('R U').valid).toBe(false);
    expect(validateScramble('').valid).toBe(false);
    expect(validateScramble('R R U2').valid).toBe(false);
  });

  it('accepts a 20-move alternating scramble', () => {
    const scramble = Array.from({ length: 20 }, (_, index) => (index % 2 === 0 ? 'R' : 'U')).join(' ');
    expect(validateScramble(scramble).valid).toBe(true);
  });

  it('generates seeded scrambles of lengths 1/6/12/20 with no neighbouring same axis', () => {
    for (const length of [1, 6, 12, 20]) {
      const scramble = generateScramble({ length, seed: 7000 + length });
      const moves = parseMoves(scramble);
      expect(moves, `length=${length}`).toHaveLength(length);
      expect(moves.every((move) => ['U', 'D', 'L', 'R', 'F', 'B'].includes(move.base)), `length=${length}`).toBe(true);
      for (let i = 1; i < moves.length; i += 1) {
        expect(AXIS[moves[i - 1].base], `length=${length} i=${i}`).not.toBe(AXIS[moves[i].base]);
      }
      const result = validateScramble(scramble);
      if (length === DEFAULT_SCRAMBLE_LENGTH) {
        expect(result).toEqual({ valid: true, errors: [] });
      } else {
        // validateScramble chỉ chấp nhận chuẩn WCA 20 bước.
        expect(result.valid).toBe(false);
        expect(result.errors[0]).toContain('20');
      }
    }
  });

  it('rejects non-positive / fractional scramble lengths', () => {
    expect(() => generateScramble(0)).toThrow(RangeError);
    expect(() => generateScramble(-3)).toThrow(RangeError);
    expect(() => generateScramble(2.5)).toThrow(RangeError);
  });

  it('accepts irregular spacing and prime/double suffixes in a 20-move scramble', () => {
    const suffixes = ['', "'", '2'];
    const tokens = Array.from({ length: 20 }, (_, index) => `${index % 2 === 0 ? 'R' : 'U'}${suffixes[index % 3]}`);
    expect(validateScramble(tokens.join('  \n\t '))).toEqual({ valid: true, errors: [] });
    expect(isScrambleValid(`  ${tokens.join(' ')}  `)).toBe(true);
  });

  it('rejects invalid moves and wide/lowercase moves as WCA scrambles', () => {
    const tokens = Array.from({ length: 20 }, (_, index) => (index % 2 === 0 ? 'R' : 'U'));
    const withToken = (index: number, token: string): string =>
      tokens.map((current, i) => (i === index ? token : current)).join(' ');

    expect(isScrambleValid(withToken(0, 'Q'))).toBe(false);
    expect(isScrambleValid(withToken(0, 'R3'))).toBe(false);
    expect(isScrambleValid(withToken(0, 'r'))).toBe(false);
    expect(isScrambleValid(withToken(0, 'Rw'))).toBe(false);
    expect(isScrambleValid(withToken(2, 'u'))).toBe(false);
    expect(validateScramble(withToken(0, 'Q')).valid).toBe(false);
  });
});

describe('createRandomScrambledCube', () => {
  it('200 seeded cubes are valid, unsolved, consistent and solvable by inverse', () => {
    for (let i = 0; i < 200; i += 1) {
      const cube = createRandomScrambledCube({ seed: `random-cube-${i}` });
      expect(cube.tokens, `i=${i}`).toHaveLength(DEFAULT_SCRAMBLE_LENGTH);
      expect(cube.tokens.join(' '), `i=${i}`).toBe(cube.scramble);
      expect(isScrambleValid(cube.scramble), `i=${i}`).toBe(true);
      expect(cube.stateString, `i=${i}`).not.toBe(SOLVED_STATE_STRING);
      expect(cube.stateString, `i=${i}`).toHaveLength(54);
      expect(createSolvedCube().applyMoves(cube.scramble).getStateString(), `i=${i}`).toBe(cube.stateString);
      // Giải được: áp scramble rồi áp nghịch đảo trở về solved.
      const solved = createSolvedCube()
        .applyMoves(cube.scramble)
        .applyMoves(invertAlgorithm(cube.scramble))
        .getStateString();
      expect(solved, `i=${i}`).toBe(SOLVED_STATE_STRING);
    }
  });

  it('is deterministic for a fixed seed and matches the first generated scramble', () => {
    const first = createRandomScrambledCube({ seed: 12345 });
    const second = createRandomScrambledCube({ seed: 12345 });
    expect(second).toEqual(first);
    expect(first.scramble).toBe(generateScramble({ length: 20, seed: 12345 }));
    expect(first.tokens).toEqual(first.scramble.split(' '));
  });

  it('always produces a 20-move WCA cube even if a different length is requested', () => {
    const cube = createRandomScrambledCube({ length: 6, seed: 7 });
    expect(cube.tokens).toHaveLength(20);
    expect(cube.scramble).toBe(generateScramble({ length: 20, seed: 7 }));
    expect(isScrambleValid(cube.scramble)).toBe(true);
    expect(cube.stateString).not.toBe(SOLVED_STATE_STRING);
  });

  it('unseeded calls still return a valid unsolved cube', () => {
    const cube = createRandomScrambledCube();
    expect(cube.tokens).toHaveLength(20);
    expect(isScrambleValid(cube.scramble)).toBe(true);
    expect(cube.stateString).not.toBe(SOLVED_STATE_STRING);
    expect(createSolvedCube().applyMoves(cube.scramble).getStateString()).toBe(cube.stateString);
  });
});