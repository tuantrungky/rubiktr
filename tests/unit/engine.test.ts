import { describe, expect, it } from 'vitest';
import {
  AXIS_CONVENTION,
  FACELET_GEOMETRY,
  MAX_APPLY,
  SOLVED_STATE_STRING,
  applyMoves,
  algorithmOrder,
  createSolvedCube,
  faceletIndex,
  faceletsAtPosition,
  isFirstLayerSolved,
  isFirstTwoLayersSolved,
  isSolved,
  isWhiteCrossSolved,
  isYellowCrossSolved,
  isYellowFaceSolved,
  solvedStateString,
} from '../../shared/cubeEngine';

describe('cube engine', () => {
  it('starts solved and exposes faces', () => {
    const cube = createSolvedCube();
    expect(isSolved(cube)).toBe(true);
    expect(cube.getFace('U')).toEqual([
      ['U', 'U', 'U'],
      ['U', 'U', 'U'],
      ['U', 'U', 'U'],
    ]);
    expect(cube.getFaceFlat('D')).toEqual([
      'D', 'D', 'D', 'D', 'D', 'D', 'D', 'D', 'D',
    ]);
  });

  it('supports inverse and 180 moves', () => {
    const cube = createSolvedCube();
    const scramble = "R U R' U'";
    const inverse = "U R U' R'";
    // Line 39: scramble the cube (mutates cube)
    expect(isSolved(applyMoves(cube, scramble))).toBe(false);
    // Use a fresh cube for the inverse check
    const freshCube = createSolvedCube();
    expect(isSolved(applyMoves(applyMoves(freshCube, scramble), inverse))).toBe(true);
    // Test R2 on fresh cubes (applyMoves mutates, so use clone semantics or fresh cubes)
    const cube2 = createSolvedCube();
    expect(isSolved(applyMoves(cube2, 'R2'))).toBe(false);
    const cube3 = createSolvedCube();
    expect(isSolved(applyMoves(cube3, 'R2 R2'))).toBe(true);
  });

  it('supports wide, slice and whole-cube moves', () => {
    const cube = createSolvedCube();
    expect(isSolved(applyMoves(cube, 'r2 r2'))).toBe(true);
    expect(isSolved(applyMoves(cube, 'M2 M2'))).toBe(true);
    expect(isSolved(applyMoves(cube, 'x x x x'))).toBe(true);
    expect(isSolved(applyMoves(cube, 'x'))).toBe(true);
  });

  it('rejects invalid moves and enforces MAX_APPLY', () => {
    const cube = createSolvedCube();
    expect(() => applyMoves(cube, 'R23')).toThrow();
    expect(() => applyMoves(cube, 'R 2')).toThrow();
    expect(() =>
      applyMoves(
        cube,
        Array.from({ length: MAX_APPLY + 1 }, () => 'R').join(' '),
      ),
    ).toThrow(/MAX_APPLY/);
    expect(isSolved(applyMoves(cube, []))).toBe(true);
  });

  it('exposes facelet geometry and solved state', () => {
    const cube = createSolvedCube();
    expect(FACELET_GEOMETRY).toHaveLength(54);
    expect(faceletIndex('U', 0, 0)).toBe(0);
    expect(faceletsAtPosition({ x: 1, y: 1, z: 1 })).toHaveLength(3);
    expect(faceletsAtPosition({ x: 1, y: 1, z: 0 })).toHaveLength(2);
    expect(AXIS_CONVENTION.moves).toHaveProperty('R');
    expect(solvedStateString()).toBe(SOLVED_STATE_STRING);
    expect(isFirstLayerSolved(cube)).toBe(true);
    expect(isFirstTwoLayersSolved(cube)).toBe(true);
    expect(isWhiteCrossSolved(cube)).toBe(true);
    expect(isYellowCrossSolved(cube)).toBe(true);
    expect(isYellowFaceSolved(cube)).toBe(true);
  });

  it('computes known algorithm orders', () => {
    expect(algorithmOrder("R U R' U'", 10)).toBe(6);
    expect(algorithmOrder('R2', 10)).toBe(2);
    expect(algorithmOrder('x', 10)).toBe(1); // whole-cube orientation counts as solved
  });
});