/**
 * shared/notation.ts
 *
 * Parser, validator và các tiện ích cho ký hiệu xoay Rubik 3x3.
 * Hỗ trợ:
 *  - Mặt: U D L R F B (kèm ' và 2)
 *  - Lát giữa: M E S
 *  - Xoay rộng: r l u d f b (và dạng Rw/Lw/... tương đương)
 *  - Xoay cả khối: x y z
 *
 * Không phụ thuộc DOM hay thư viện ngoài.
 */

import type { BaseMove, Move, MoveSuffix } from './types.js';

export class NotationError extends Error {
  readonly token: string;
  readonly position: number;

  constructor(message: string, token = '', position = -1) {
    super(position >= 0 ? `${message} (token "${token}" tại vị trí ${position})` : message);
    this.name = 'NotationError';
    this.token = token;
    this.position = position;
  }
}

export const BASE_MOVES: readonly BaseMove[] = [
  'U',
  'D',
  'L',
  'R',
  'F',
  'B',
  'M',
  'E',
  'S',
  'r',
  'l',
  'u',
  'd',
  'f',
  'b',
  'x',
  'y',
  'z',
];

const BASE_MOVE_SET = new Set<string>(BASE_MOVES);

/** Các mặt "quay được" bằng chữ hoa + hậu tố w (Rw, Uw', ...). */
const WIDE_UPPER: Readonly<Record<string, BaseMove>> = {
  U: 'u',
  D: 'd',
  L: 'l',
  R: 'r',
  F: 'f',
  B: 'b',
};

const TOKEN_RE = /^([UDRLFB][w]?|[MES]|[udrlfb]|[xyz])(2|'|2')?$/;

/** Chuẩn hoá token: Rw -> r, Rw' -> r', Uw2 -> u2. */
function normalizeToken(token: string): string {
  const match = TOKEN_RE.exec(token);
  if (!match) {
    throw new NotationError('Ký hiệu xoay không hợp lệ', token);
  }

  let baseText = match[1];
  const suffixText = (match[2] ?? '') as MoveSuffix | "2'";

  if (baseText.length === 2 && baseText.endsWith('w')) {
    baseText = WIDE_UPPER[baseText[0]] ?? baseText;
  }

  const suffix: MoveSuffix = suffixText === "2'" ? '2' : suffixText;

  return `${baseText}${suffix}`;
}

/** Parse toàn bộ chuỗi ký hiệu thành mảng Move. Ném NotationError nếu sai. */
export function parseMoves(input: string | readonly string[]): Move[] {
  if (typeof input !== 'string' && !Array.isArray(input)) {
    throw new NotationError('Chuỗi ký hiệu phải là string hoặc mảng string');
  }

  const rawTokens = typeof input === 'string' ? input.trim().split(/\s+/).filter(Boolean) : [...input];

  return rawTokens.map((raw, index) => {
    if (raw.trim() !== raw || raw.length === 0) {
      throw new NotationError('Token rỗng hoặc có khoảng trắng thừa', raw, index);
    }
    const token = normalizeToken(raw);
    const base = token[0] as BaseMove;
    if (!BASE_MOVE_SET.has(base)) {
      throw new NotationError('Move cơ bản không được hỗ trợ', token, index);
    }
    const suffix = token.slice(1) as MoveSuffix;
    return {
      token,
      base,
      suffix,
      amount: suffix === "'" ? -1 : suffix === '2' ? 2 : 1,
    } satisfies Move;
  });
}

/** Kiểm tra một chuỗi có hợp lệ không (không ném lỗi). */
export function isValidNotation(input: string | readonly string[]): boolean {
  try {
    parseMoves(input);
    return true;
  } catch {
    return false;
  }
}

/** Chuẩn hoá khoảng trắng + đổi Rw thành r. Ném lỗi nếu chuỗi sai. */
export function normalizeNotation(input: string | readonly string[]): string {
  return parseMoves(input)
    .map((move) => move.token)
    .join(' ');
}

/** Đảo ngược một move: R -> R', R' -> R, R2 -> R2. */
export function invertMove(move: Move): Move {
  const suffix: MoveSuffix = move.suffix === '2' ? '2' : move.suffix === "'" ? '' : "'";
  return {
    token: `${move.base}${suffix}`,
    base: move.base,
    suffix,
    amount: suffix === '2' ? 2 : suffix === "'" ? -1 : 1,
  };
}

/** Đảo ngược cả chuỗi: "R U' F2" -> "F2 U R'". */
export function invertAlgorithm(input: string | readonly string[]): string {
  const moves = parseMoves(input);
  return moves
    .slice()
    .reverse()
    .map((move) => invertMove(move).token)
    .join(' ');
}

/** Tách move nửa vòng thành hai move 90° cùng chiều. */
export function expandMove(move: Move): Move[] {
  if (move.amount !== 2) return [move];
  const quarter: Move = {
    token: move.base,
    base: move.base,
    suffix: '',
    amount: 1,
  };
  return [quarter, quarter];
}

/** Chuyển mảng Move thành chuỗi chuẩn. */
export function movesToString(moves: readonly Move[]): string {
  return moves.map((move) => move.token).join(' ');
}

/** Trả về true nếu move là xoay cả khối. */
export function isWholeCubeMove(move: Move): boolean {
  return move.base === 'x' || move.base === 'y' || move.base === 'z';
}

/** Chữ cái mặt của move cơ bản (dùng cho hiển thị). */
export function baseMoveFace(base: BaseMove): string {
  return base.toUpperCase();
}
