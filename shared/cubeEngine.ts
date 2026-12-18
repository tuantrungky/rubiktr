/**
 * shared/cubeEngine.ts
 *
 * Bộ mô phỏng Rubik 3x3 thuần TypeScript, không DOM / không Three.js.
 *
 * Cách hoạt động:
 *  - Trạng thái = 54 sticker (facelet), mỗi sticker có vị trí 3D nguyên
 *    (x, y, z ∈ {-1, 0, 1}) và pháp tuyến (một trong ±X, ±Y, ±Z).
 *  - Mỗi move xoay một lớp cubie quanh trục bằng góc chính xác ±90°.
 *    Sticker được ánh xạ sang vị trí/pháp tuyến mới bằng toán học thuần,
 *    không hard-code bảng cycle dễ sai.
 *  - Quy ước trục giống hệt SPEC §8.2: +X phải, +Y lên, +Z hướng người xem,
 *    hệ right-handed. R/U/F xoay -90°, L/D/B xoay +90°; M/E/S theo WCA.
 *
 * Mọi hàm ở đây đều deterministic và không có side effect toàn cục.
 */

import type {
  Algorithm,
  AlgorithmCheck,
  Axis,
  AxisConvention,
  AxisMoveSpec,
  BaseMove,
  Face,
  FaceletGeometry,
  Move,
  StickerColor,
  Vec3,
} from './types.ts';
import { invertAlgorithm, parseMoves } from './notation.ts';

/* -------------------------------------------------------------------------- */
/*                              Hình học facelet                               */
/* -------------------------------------------------------------------------- */

/** Thứ tự facelet cố định: U(0-8), R(9-17), F(18-26), D(27-35), L(36-44), B(45-53). */
export const FACE_ORDER: readonly Face[] = ['U', 'R', 'F', 'D', 'L', 'B'];

export const COLOR_BY_FACE: Readonly<Record<Face, StickerColor>> = {
  U: 'U',
  R: 'R',
  F: 'F',
  D: 'D',
  L: 'L',
  B: 'B',
};

function pos(x: number, y: number, z: number): Vec3 {
  return { x, y, z };
}

export const FACE_NORMALS: Readonly<Record<Face, Vec3>> = {
  U: pos(0, 1, 0),
  D: pos(0, -1, 0),
  R: pos(1, 0, 0),
  L: pos(-1, 0, 0),
  F: pos(0, 0, 1),
  B: pos(0, 0, -1),
};

export const FACE_CENTERS: Readonly<Record<Face, Vec3>> = {
  U: pos(0, 1, 0),
  D: pos(0, -1, 0),
  R: pos(1, 0, 0),
  L: pos(-1, 0, 0),
  F: pos(0, 0, 1),
  B: pos(0, 0, -1),
};

function geometryFor(face: Face, row: number, col: number): { position: Vec3; normal: Vec3 } {
  const r = row;
  const c = col;
  switch (face) {
    case 'U':
      // Nhìn từ trên xuống: hàng 0 = phía sau (z = -1), cột 0 = trái (x = -1).
      return { position: pos(c - 1, 1, r - 1), normal: FACE_NORMALS.U };
    case 'R':
      // Nhìn từ bên phải: hàng 0 = trên, cột 0 = phía trước (z = +1).
      return { position: pos(1, 1 - r, 1 - c), normal: FACE_NORMALS.R };
    case 'F':
      // Nhìn từ phía trước: hàng 0 = trên, cột 0 = trái.
      return { position: pos(c - 1, 1 - r, 1), normal: FACE_NORMALS.F };
    case 'D':
      // Nhìn từ dưới lên (lưới trải): hàng 0 = phía trước (z = +1), cột 0 = trái.
      return { position: pos(c - 1, -1, 1 - r), normal: FACE_NORMALS.D };
    case 'L':
      // Nhìn từ bên trái: hàng 0 = trên, cột 0 = phía sau (z = -1).
      return { position: pos(-1, 1 - r, c - 1), normal: FACE_NORMALS.L };
    case 'B':
      // Nhìn từ phía sau: hàng 0 = trên, cột 0 = bên phải khối (x = +1).
      return { position: pos(1 - c, 1 - r, -1), normal: FACE_NORMALS.B };
  }
}

function buildFaceletGeometry(): readonly FaceletGeometry[] {
  const result: FaceletGeometry[] = [];
  for (let f = 0; f < FACE_ORDER.length; f += 1) {
    const face = FACE_ORDER[f];
    for (let row = 0; row < 3; row += 1) {
      for (let col = 0; col < 3; col += 1) {
        const { position, normal } = geometryFor(face, row, col);
        result.push({
          index: f * 9 + row * 3 + col,
          face,
          row,
          col,
          position,
          normal,
        });
      }
    }
  }
  return result;
}

export const FACELET_GEOMETRY: readonly FaceletGeometry[] = buildFaceletGeometry();

const GEOMETRY_KEY = (p: Vec3, n: Vec3): string => `${p.x},${p.y},${p.z}|${n.x},${n.y},${n.z}`;

const FACELET_BY_KEY: ReadonlyMap<string, FaceletGeometry> = new Map(
  FACELET_GEOMETRY.map((geometry) => [GEOMETRY_KEY(geometry.position, geometry.normal), geometry]),
);

/** Chỉ số facelet 0..53 từ mặt + hàng + cột. */
export function faceletIndex(face: Face, row: number, col: number): number {
  if (!Number.isInteger(row) || row < 0 || row > 2 || !Number.isInteger(col) || col < 0 || col > 2) {
    throw new RangeError(`Hàng/cột phải trong 0..2 (nhận ${row}, ${col})`);
  }
  return FACE_ORDER.indexOf(face) * 9 + row * 3 + col;
}

/** Lấy geometry theo mặt + hàng + cột. */
export function faceletGeometry(face: Face, row: number, col: number): FaceletGeometry {
  return FACELET_GEOMETRY[faceletIndex(face, row, col)];
}

/** Các facelet của cùng một viên cubie (dùng cho test/3D mapping). */
export function faceletsAtPosition(position: Vec3): readonly FaceletGeometry[] {
  return FACELET_GEOMETRY.filter(
    (geometry) =>
      geometry.position.x === position.x &&
      geometry.position.y === position.y &&
      geometry.position.z === position.z,
  );
}

/* -------------------------------------------------------------------------- */
/*                              Quy ước trục                                   */
/* -------------------------------------------------------------------------- */

const HALF_PI = Math.PI / 2;

function axisSpec(
  base: BaseMove,
  axis: Axis,
  min: number,
  max: number,
  angleRad: number,
  description: string,
): AxisMoveSpec {
  return { base, axis, layerAxis: axis, min, max, angleRad, description };
}

/** Bảng quy ước trục — nguồn sự thật duy nhất cho engine và 3D worker. */
export const AXIS_CONVENTION: AxisConvention = {
  coordinateSystem: 'right-handed',
  axes: {
    x: { direction: 'right', face: 'R' },
    y: { direction: 'up', face: 'U' },
    z: { direction: 'toward-viewer', face: 'F' },
  },
  faces: {
    U: { normal: FACE_NORMALS.U, center: FACE_CENTERS.U },
    D: { normal: FACE_NORMALS.D, center: FACE_CENTERS.D },
    R: { normal: FACE_NORMALS.R, center: FACE_CENTERS.R },
    L: { normal: FACE_NORMALS.L, center: FACE_CENTERS.L },
    F: { normal: FACE_NORMALS.F, center: FACE_CENTERS.F },
    B: { normal: FACE_NORMALS.B, center: FACE_CENTERS.B },
  },
  moves: {
    U: axisSpec('U', 'y', 1, 1, -HALF_PI, 'Xoay mặt trên theo chiều kim đồng hồ khi nhìn từ trên'),
    D: axisSpec('D', 'y', -1, -1, HALF_PI, 'Xoay mặt dưới theo chiều kim đồng hồ khi nhìn từ dưới'),
    L: axisSpec('L', 'x', -1, -1, HALF_PI, 'Xoay mặt trái theo chiều kim đồng hồ khi nhìn từ bên trái'),
    R: axisSpec('R', 'x', 1, 1, -HALF_PI, 'Xoay mặt phải theo chiều kim đồng hồ khi nhìn từ bên phải'),
    F: axisSpec('F', 'z', 1, 1, -HALF_PI, 'Xoay mặt trước theo chiều kim đồng hồ khi nhìn từ phía trước'),
    B: axisSpec('B', 'z', -1, -1, HALF_PI, 'Xoay mặt sau theo chiều kim đồng hồ khi nhìn từ phía sau'),
    M: axisSpec('M', 'x', 0, 0, HALF_PI, 'Xoay lát giữa theo hướng mặt L (WCA)'),
    E: axisSpec('E', 'y', 0, 0, HALF_PI, 'Xoay lát giữa theo hướng mặt D (WCA)'),
    S: axisSpec('S', 'z', 0, 0, -HALF_PI, 'Xoay lát giữa theo hướng mặt F (WCA)'),
    r: axisSpec('r', 'x', 0, 1, -HALF_PI, 'Xoay rộng 2 lớp bên phải (R + M)'),
    l: axisSpec('l', 'x', -1, 0, HALF_PI, 'Xoay rộng 2 lớp bên trái (L + M)'),
    u: axisSpec('u', 'y', 0, 1, -HALF_PI, 'Xoay rộng 2 lớp trên (U + E)'),
    d: axisSpec('d', 'y', -1, 0, HALF_PI, 'Xoay rộng 2 lớp dưới (D + E)'),
    f: axisSpec('f', 'z', 0, 1, -HALF_PI, 'Xoay rộng 2 lớp phía trước (F + S)'),
    b: axisSpec('b', 'z', -1, 0, HALF_PI, 'Xoay rộng 2 lớp phía sau (B + S)'),
    x: axisSpec('x', 'x', -1, 1, -HALF_PI, 'Xoay cả khối theo hướng R'),
    y: axisSpec('y', 'y', -1, 1, -HALF_PI, 'Xoay cả khối theo hướng U'),
    z: axisSpec('z', 'z', -1, 1, -HALF_PI, 'Xoay cả khối theo hướng F'),
  },
  identities: {
    'r = R M\'': 'R M\'',
    'l = L M': 'L M',
    'u = U E\'': 'U E\'',
    'd = D E': 'D E',
    'f = F S': 'F S',
    'b = B S\'': 'B S\'',
    'x = R M\' L\'': 'R M\' L\'',
    'y = U E\' D\'': 'U E\' D\'',
    'z = F S B\'': 'F S B\'',
  },
};

/* -------------------------------------------------------------------------- */
/*                           Phép quay vector                                  */
/* -------------------------------------------------------------------------- */

/** Quay vector nguyên quanh trục một góc ±90° (hoặc 0) — kết quả vẫn nguyên. */
export function rotateVecAroundAxis(v: Vec3, axis: Axis, angleRad: number): Vec3 {
  const c = Math.round(Math.cos(angleRad));
  const s = Math.round(Math.sin(angleRad));
  switch (axis) {
    case 'x':
      return pos(v.x, v.y * c - v.z * s, v.y * s + v.z * c);
    case 'y':
      return pos(v.x * c + v.z * s, v.y, -v.x * s + v.z * c);
    case 'z':
      return pos(v.x * c - v.y * s, v.x * s + v.y * c, v.z);
  }
}

interface Permutation {
  /** forward[i] = facelet đích của sticker đang ở i. */
  readonly forward: Uint8Array;
  /** inverse[j] = facelet nguồn đi tới j. */
  readonly inverse: Uint8Array;
}

const PERMUTATION_CACHE = new Map<BaseMove, Permutation>();

function inLayer(position: Vec3, spec: AxisMoveSpec): boolean {
  const value = position[spec.layerAxis];
  return value >= spec.min && value <= spec.max;
}

function getPermutation(base: BaseMove): Permutation {
  const cached = PERMUTATION_CACHE.get(base);
  if (cached) return cached;

  const spec = AXIS_CONVENTION.moves[base];
  const forward = new Uint8Array(54);
  for (const geometry of FACELET_GEOMETRY) {
    if (!inLayer(geometry.position, spec)) {
      forward[geometry.index] = geometry.index;
      continue;
    }
    const newPos = rotateVecAroundAxis(geometry.position, spec.axis, spec.angleRad);
    const newNormal = rotateVecAroundAxis(geometry.normal, spec.axis, spec.angleRad);
    const target = FACELET_BY_KEY.get(GEOMETRY_KEY(newPos, newNormal));
    if (!target) {
      throw new Error(`Không tìm thấy facelet đích cho ${base} tại ${GEOMETRY_KEY(newPos, newNormal)}`);
    }
    forward[geometry.index] = target.index;
  }

  const inverse = new Uint8Array(54);
  for (let i = 0; i < 54; i += 1) inverse[forward[i]] = i;

  const permutation: Permutation = { forward, inverse };
  PERMUTATION_CACHE.set(base, permutation);
  return permutation;
}

function permute(stickers: readonly StickerColor[], permutation: Uint8Array): StickerColor[] {
  const next: StickerColor[] = new Array(54);
  for (let i = 0; i < 54; i += 1) next[permutation[i]] = stickers[i];
  return next;
}

/** Chuẩn hoá mọi dạng đầu vào của applyMoves thành mảng Move. */
function parseMoveList(moves: string | readonly string[] | readonly Move[]): Move[] {
  if (typeof moves === 'string') return parseMoves(moves);
  if (moves.length === 0) return [];
  if (typeof moves[0] === 'string') return parseMoves(moves as readonly string[]);
  return [...(moves as readonly Move[])];
}

/* -------------------------------------------------------------------------- */
/*                                CubeEngine                                   */
/* -------------------------------------------------------------------------- */

const COLOR_SET = new Set<string>(FACE_ORDER);

function solvedStickers(): StickerColor[] {
  const result: StickerColor[] = [];
  for (const face of FACE_ORDER) {
    for (let i = 0; i < 9; i += 1) result.push(face);
  }
  return result;
}

/** Trạng thái đã giải dưới dạng chuỗi 54 ký tự (thứ tự U R F D L B). */
export const SOLVED_STATE_STRING = solvedStickers().join('');

/**
 * Giới hạn số token cho một lần gọi `applyMoves` để tránh treo UI/API khi
 * nhận chuỗi rác quá dài. `applyMove` (một move) không bị giới hạn này.
 */
export const MAX_APPLY = 500;

export class CubeEngine {
  private stickers: StickerColor[];

  constructor(state?: readonly StickerColor[] | string) {
    this.stickers = solvedStickers();
    if (state !== undefined) this.setState(state);
  }

  /** Đưa khối về trạng thái đã giải. */
  reset(): this {
    this.stickers = solvedStickers();
    return this;
  }

  /** Gán trạng thái từ mảng 54 màu hoặc chuỗi 54 ký tự. */
  setState(state: readonly StickerColor[] | string): this {
    const next = typeof state === 'string' ? [...state] : [...state];
    if (next.length !== 54) {
      throw new RangeError(`Trạng thái phải có đúng 54 sticker (nhận ${next.length})`);
    }
    for (const color of next) {
      if (!COLOR_SET.has(color)) {
        throw new RangeError(`Màu sticker không hợp lệ: "${color}"`);
      }
    }
    this.stickers = next as StickerColor[];
    return this;
  }

  /** Bản sao độc lập. */
  clone(): CubeEngine {
    return new CubeEngine(this.stickers);
  }

  /** Trả về mảng 54 màu (bản copy). */
  getState(): StickerColor[] {
    return [...this.stickers];
  }

  /** Chuỗi 54 ký tự theo thứ tự U R F D L B. */
  getStateString(): string {
    return this.stickers.join('');
  }

  /** Lấy màu sticker theo mặt/hàng/cột. */
  getSticker(face: Face, row: number, col: number): StickerColor {
    return this.stickers[faceletIndex(face, row, col)];
  }

  /** Lấy toàn bộ 9 sticker của một mặt dưới dạng lưới 3x3. */
  getFace(face: Face): StickerColor[][] {
    const base = FACE_ORDER.indexOf(face) * 9;
    return [
      this.stickers.slice(base, base + 3),
      this.stickers.slice(base + 3, base + 6),
      this.stickers.slice(base + 6, base + 9),
    ];
  }

  /** 9 sticker của một mặt dưới dạng mảng phẳng. */
  getFaceFlat(face: Face): StickerColor[] {
    const base = FACE_ORDER.indexOf(face) * 9;
    return this.stickers.slice(base, base + 9);
  }

  /** Setters nội bộ cho worker 2D nếu cần dựng state từ lưới. */
  setSticker(face: Face, row: number, col: number, color: StickerColor): this {
    this.stickers[faceletIndex(face, row, col)] = color;
    return this;
  }

  /** Áp dụng một move đã parse. */
  applyMove(move: Move | string): this {
    const parsed = typeof move === 'string' ? parseMoves(move)[0] : move;
    if (!parsed) throw new Error('Move rỗng');
    this.applyParsedMove(parsed);
    return this;
  }

  /** Áp dụng chuỗi move (string hoặc mảng token). */
  applyMoves(moves: string | readonly string[] | readonly Move[]): this {
    const parsed = parseMoveList(moves);
    if (parsed.length > MAX_APPLY) {
      throw new RangeError(
        `Chuỗi move vượt quá MAX_APPLY=${MAX_APPLY} token (nhận ${parsed.length})`,
      );
    }
    for (const move of parsed) this.applyParsedMove(move);
    return this;
  }

  private applyParsedMove(move: Move): void {
    const { forward, inverse } = getPermutation(move.base);
    if (move.amount === 1) {
      this.stickers = permute(this.stickers, forward);
    } else if (move.amount === -1) {
      this.stickers = permute(this.stickers, inverse);
    } else {
      this.stickers = permute(permute(this.stickers, forward), forward);
    }
  }

  /** True nếu 6 mặt đều đồng màu (khối đã giải, kể cả đã xoay cả khối). */
  isSolved(): boolean {
    for (let f = 0; f < 6; f += 1) {
      const base = f * 9;
      const color = this.stickers[base];
      for (let i = 1; i < 9; i += 1) {
        if (this.stickers[base + i] !== color) return false;
      }
    }
    return true;
  }

  /** So sánh chính xác toàn bộ 54 sticker với khối khác. */
  equals(other: CubeEngine): boolean {
    for (let i = 0; i < 54; i += 1) {
      if (this.stickers[i] !== other.stickers[i]) return false;
    }
    return true;
  }

  /** True nếu state là hoán vị hợp lệ về số lượng màu (mỗi màu đúng 9 lần). */
  hasValidColorCounts(): boolean {
    const counts = new Map<StickerColor, number>();
    for (const color of this.stickers) counts.set(color, (counts.get(color) ?? 0) + 1);
    return FACE_ORDER.every((face) => counts.get(face) === 9);
  }

  /** Trả về ký hiệu move cần thiết để đi từ state hiện tại tới state đích (nếu có thể). */
  diffFacelets(other: CubeEngine): number[] {
    const result: number[] = [];
    for (let i = 0; i < 54; i += 1) {
      if (this.stickers[i] !== other.stickers[i]) result.push(i);
    }
    return result;
  }
}

/* -------------------------------------------------------------------------- */
/*                        Hàm tiện ích cấp module                              */
/* -------------------------------------------------------------------------- */

export function createSolvedCube(): CubeEngine {
  return new CubeEngine();
}

/** Áp dụng move lên một cube và trả lại chính cube đó. */
export function applyMoves(cube: CubeEngine, moves: string | readonly string[]): CubeEngine {
  return cube.applyMoves(moves);
}

/** Kiểm tra khối đã giải. */
export function isSolved(cube: CubeEngine): boolean {
  return cube.isSolved();
}

/** Lấy chuỗi 54 ký tự của trạng thái đã giải. */
export function solvedStateString(): string {
  return SOLVED_STATE_STRING;
}

/* -------------------------------------------------------------------------- */
/*                            Check predicates                                 */
/* -------------------------------------------------------------------------- */

function rowEquals(row: readonly StickerColor[], color: StickerColor): boolean {
  return row.every((sticker) => sticker === color);
}

export function isFaceUniform(cube: CubeEngine, face: Face): boolean {
  const stickers = cube.getFaceFlat(face);
  return stickers.every((sticker) => sticker === stickers[0]);
}

/** Mặt đồng màu đúng màu chuẩn của nó (U vàng, D trắng, ...). */
export function isFaceSolved(cube: CubeEngine, face: Face): boolean {
  return cube.getFaceFlat(face).every((sticker) => sticker === face);
}

/**
 * Chữ thập trắng ở mặt D: 4 cạnh trắng nằm đúng mặt D và màu hông khớp tâm.
 * Giả định khối đang ở hướng chuẩn (chưa xoay cả khối).
 */
export function isWhiteCrossSolved(cube: CubeEngine): boolean {
  const d = cube.getFace('D');
  const f = cube.getFace('F');
  const r = cube.getFace('R');
  const b = cube.getFace('B');
  const l = cube.getFace('L');
  return (
    d[0][1] === 'D' &&
    d[1][0] === 'D' &&
    d[1][2] === 'D' &&
    d[2][1] === 'D' &&
    f[2][1] === 'F' &&
    r[2][1] === 'R' &&
    b[2][1] === 'B' &&
    l[2][1] === 'L'
  );
}

/** Tầng 1 hoàn chỉnh: cả mặt D trắng + hàng dưới 4 mặt hông đồng màu. */
export function isFirstLayerSolved(cube: CubeEngine): boolean {
  if (!cube.getFaceFlat('D').every((sticker) => sticker === 'D')) return false;
  const f = cube.getFace('F');
  const r = cube.getFace('R');
  const b = cube.getFace('B');
  const l = cube.getFace('L');
  return rowEquals(f[2], 'F') && rowEquals(r[2], 'R') && rowEquals(b[2], 'B') && rowEquals(l[2], 'L');
}

/** Hai tầng đầu (D + vành giữa) đã giải, giữ hướng chuẩn. */
export function isFirstTwoLayersSolved(cube: CubeEngine): boolean {
  if (!cube.getFaceFlat('D').every((sticker) => sticker === 'D')) return false;
  const f = cube.getFace('F');
  const r = cube.getFace('R');
  const b = cube.getFace('B');
  const l = cube.getFace('L');
  return (
    rowEquals(f[1], 'F') &&
    rowEquals(f[2], 'F') &&
    rowEquals(r[1], 'R') &&
    rowEquals(r[2], 'R') &&
    rowEquals(b[1], 'B') &&
    rowEquals(b[2], 'B') &&
    rowEquals(l[1], 'L') &&
    rowEquals(l[2], 'L')
  );
}

/** Chữ thập vàng trên mặt U: 4 cạnh của mặt U đều vàng. */
export function isYellowCrossSolved(cube: CubeEngine): boolean {
  const u = cube.getFace('U');
  return u[0][1] === 'U' && u[1][0] === 'U' && u[1][2] === 'U' && u[2][1] === 'U';
}

/** Cả mặt vàng (OLL) đã xoay đúng hướng. */
export function isYellowFaceSolved(cube: CubeEngine): boolean {
  return cube.getFaceFlat('U').every((sticker) => sticker === 'U');
}

/* -------------------------------------------------------------------------- */
/*                        Kiểm chứng thuật toán                                */
/* -------------------------------------------------------------------------- */

export function evaluateAlgorithmCheck(cube: CubeEngine, check: AlgorithmCheck): boolean {
  switch (check.kind) {
    case 'solved':
      return cube.isSolved();
    case 'whiteCross':
      return isWhiteCrossSolved(cube);
    case 'firstLayer':
      return isFirstLayerSolved(cube);
    case 'firstTwoLayers':
      return isFirstTwoLayersSolved(cube);
    case 'yellowCross':
      return isYellowCrossSolved(cube);
    case 'yellowFace':
      return isYellowFaceSolved(cube);
    case 'preservesFirstTwoLayers':
      return isFirstTwoLayersSolved(cube);
    case 'preservesOll':
      return isFirstTwoLayersSolved(cube) && isYellowFaceSolved(cube);
    case 'notSolved':
      return !cube.isSolved();
    case 'order':
      throw new Error('Check "order" phải được xử lý bởi runAlgorithmCheck, không phải evaluateAlgorithmCheck');
    default: {
      const exhaustive: never = check;
      throw new Error(`Check chưa hỗ trợ: ${String(exhaustive)}`);
    }
  }
}

/**
 * Chạy đúng quy trình validate của SPEC §8.4:
 *   reset() -> apply(setupMoves) -> apply(algorithm) -> expectedCheck.
 * Với check dạng "order", lặp algorithm đúng order lần và so với trạng thái sau setup.
 */
export function runAlgorithmCheck(algorithm: Algorithm): boolean {
  const cube = createSolvedCube();
  cube.applyMoves(algorithm.setupMoves);

  if (algorithm.expectedCheck.kind === 'order') {
    const target = cube.clone();
    const repetitions = algorithm.expectedCheck.value;
    if (!Number.isInteger(repetitions) || repetitions <= 0) return false;
    for (let i = 0; i < repetitions; i += 1) cube.applyMoves(algorithm.notation);
    return cube.equals(target);
  }

  cube.applyMoves(algorithm.notation);
  return evaluateAlgorithmCheck(cube, algorithm.expectedCheck);
}

/** Tìm bậc của thuật toán: lặp n lần từ solved thì về solved. Trả null nếu > max. */
export function algorithmOrder(notation: string, maxOrder = 24): number | null {
  const cube = createSolvedCube();
  for (let n = 1; n <= maxOrder; n += 1) {
    cube.applyMoves(notation);
    if (cube.isSolved()) return n;
  }
  return null;
}

/** Tiện ích: setup + algorithm rồi trả state (không dùng cho production nặng). */
export function stateAfter(algorithm: Pick<Algorithm, 'setupMoves' | 'notation'>): CubeEngine {
  return createSolvedCube().applyMoves(algorithm.setupMoves).applyMoves(algorithm.notation);
}

/** Đảo ngược thuật toán — re-export để worker không phải import notation. */
export { invertAlgorithm };
