/**
 * shared/scramble.ts
 *
 * Sinh scramble 20 bước kiểu WCA (random-move):
 *  - Chỉ dùng 6 mặt U D L R F B với hậu tố "", "'", "2".
 *  - Không có 2 bước liên tiếp cùng trục (U/D, L/R, F/B) để tránh
 *    các cặp xoay vô nghĩa như R L hay U D.
 *  - Hỗ trợ seed để tái lập kết quả (test, debug, chia sẻ scramble).
 */

import type { BaseMove, Face } from './types.ts';
import { isValidNotation, parseMoves } from './notation.ts';
import { createSolvedCube, SOLVED_STATE_STRING } from './cubeEngine.ts';

export const DEFAULT_SCRAMBLE_LENGTH = 20;
export const SCRAMBLE_FACES: readonly Face[] = ['U', 'D', 'L', 'R', 'F', 'B'];
export const SCRAMBLE_SUFFIXES = ['', "'", '2'] as const;

/** Trục của từng mặt — dùng để chặn 2 move liên tiếp cùng trục. */
export const FACE_AXIS: Readonly<Record<BaseMove, 'x' | 'y' | 'z'>> = {
  U: 'y',
  D: 'y',
  L: 'x',
  R: 'x',
  F: 'z',
  B: 'z',
  M: 'x',
  E: 'y',
  S: 'z',
  r: 'x',
  l: 'x',
  u: 'y',
  d: 'y',
  f: 'z',
  b: 'z',
  x: 'x',
  y: 'y',
  z: 'z',
};

export interface ScrambleOptions {
  /** Số bước, mặc định 20. */
  readonly length?: number;
  /** Seed số hoặc chuỗi; bỏ trống thì dùng Math.random. */
  readonly seed?: number | string;
}

/** Hash chuỗi/số thành uint32 (FNV-1a) để tạo seed ổn định. */
export function hashSeed(seed: number | string): number {
  if (typeof seed === 'number' && Number.isFinite(seed)) {
    return (Math.floor(seed) >>> 0) || 0x9e3779b9;
  }
  const text = String(seed);
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0 || 0x9e3779b9;
}

/** PRNG nhỏ, nhanh, tất định (mulberry32). */
export function createSeededRandom(seed: number | string): () => number {
  let state = hashSeed(seed);
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randomItem<T>(items: readonly T[], random: () => number): T {
  return items[Math.floor(random() * items.length)];
}

/**
 * Sinh scramble. Có thể gọi:
 *   generateScramble()
 *   generateScramble(20)
 *   generateScramble({ length: 20, seed: 12345 })
 */
export function generateScramble(options: number | ScrambleOptions = {}): string {
  const normalized: ScrambleOptions = typeof options === 'number' ? { length: options } : options;
  const length = normalized.length ?? DEFAULT_SCRAMBLE_LENGTH;
  if (!Number.isInteger(length) || length <= 0) {
    throw new RangeError(`Độ dài scramble phải là số nguyên dương (nhận ${length})`);
  }

  const random = normalized.seed === undefined ? Math.random : createSeededRandom(normalized.seed);
  const moves: string[] = [];
  let previousAxis: 'x' | 'y' | 'z' | null = null;

  while (moves.length < length) {
    const face = randomItem(SCRAMBLE_FACES, random);
    const axis = FACE_AXIS[face];
    if (axis === previousAxis) continue;
    const suffix = randomItem(SCRAMBLE_SUFFIXES, random);
    moves.push(`${face}${suffix}`);
    previousAxis = axis;
  }

  return moves.join(' ');
}

/** Kiểm tra scramble có hợp lệ để lưu/áp dụng không. */
export function validateScramble(scramble: string | readonly string[]): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];
  if (!isValidNotation(scramble)) {
    errors.push('Ký hiệu xoay không hợp lệ');
    return { valid: false, errors };
  }

  let moves;
  try {
    moves = parseMoves(scramble);
  } catch (error) {
    errors.push(error instanceof Error ? error.message : 'Không parse được scramble');
    return { valid: false, errors };
  }

  if (moves.length !== DEFAULT_SCRAMBLE_LENGTH) {
    errors.push(`Scramble phải có đúng ${DEFAULT_SCRAMBLE_LENGTH} bước (nhận ${moves.length})`);
  }
  if (moves.length === 0) {
    return { valid: false, errors };
  }

  for (let i = 1; i < moves.length; i += 1) {
    const previous = moves[i - 1];
    const current = moves[i];
    if (
      (FACE_AXIS[previous.base] as string | undefined) === (FACE_AXIS[current.base] as string | undefined)
    ) {
      errors.push(`Hai bước liên tiếp cùng trục tại vị trí ${i}: "${previous.token}" và "${current.token}"`);
    }
    if (!SCRAMBLE_FACES.includes(current.base as Face)) {
      errors.push(`Scramble WCA chỉ dùng 6 mặt U D L R F B (gặp "${current.token}")`);
    }
  }
  if (!SCRAMBLE_FACES.includes(moves[0].base as Face)) {
    errors.push(`Scramble WCA chỉ dùng 6 mặt U D L R F B (gặp "${moves[0].token}")`);
  }

  // Áp thử lên engine để chắc chắn không có move lạ.
  try {
    createSolvedCube().applyMoves(scramble);
  } catch (error) {
    errors.push(error instanceof Error ? error.message : 'Không áp dụng được scramble');
  }

  return { valid: errors.length === 0, errors };
}

/** True nếu scramble áp dụng được và đúng chuẩn 20 bước không trùng trục. */
export function isScrambleValid(scramble: string | readonly string[]): boolean {
  return validateScramble(scramble).valid;
}

export interface ScrambledCube {
  readonly scramble: string;
  readonly tokens: readonly string[];
  readonly stateString: string;
}

/**
 * Khối ngẫu nhiên giải được ngay: luôn 20 move WCA (seed từ options, length bị bỏ qua theo spec Random).
 * Retry tối đa 10 lần để không hiển thị khối trùng solved; khi có seed cố định, seed thử lại
 * được biến thiên để các lần retry không lặp cùng một chuỗi.
 */
export function createRandomScrambledCube(options: ScrambleOptions = {}): ScrambledCube {
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const seed =
      options.seed === undefined || attempt === 0 ? options.seed : `${options.seed}#${attempt}`;
    const scramble = generateScramble({ length: DEFAULT_SCRAMBLE_LENGTH, seed });
    const stateString = createSolvedCube().applyMoves(scramble).getStateString();
    if (stateString !== SOLVED_STATE_STRING && isScrambleValid(scramble)) {
      return { scramble, tokens: scramble.split(' '), stateString };
    }
  }
  throw new Error('Không sinh được khối ngẫu nhiên hợp lệ');
}
