/**
 * pose-model.js — mô hình pose THUẦN cho MỌI chuỗi ký hiệu Rubik 3x3.
 * Bản generic của videos-src/rubik-algo/pose-model.js (giữ nguyên API renderThree).
 *
 * Nguồn sự thật:
 *  - shared/cubeEngine.ts — AXIS_CONVENTION.moves chép NGUYÊN VĂN bên dưới
 *    (axis, layerAxis, min, max, angleRad, description). Không tự chế góc.
 *  - shared/notation.ts — quy ước hậu tố: '' = 1, "'" = -1, '2' = 2.
 *  - src/cube3d/CubeSceneController.ts — pivot quay spec.angleRad * amount.
 *
 * Cấu hình từng video nằm ở ./algo-config.js (do tools/batch-videos.mjs sinh ra
 * từ shared/curriculum.ts). File này KHÔNG đổi giữa các video.
 *
 * poseAt(t) là hàm THUẦN của t: dựng lại 26 cubie gốc, áp các move đã xong
 * trọn góc, rồi đánh dấu move đang chạy (renderer gắn lớp vào pivot).
 * Không Date.now / Math.random / RAF / đồng hồ nội bộ.
 */

import { ALGO } from './algo-config.js';

/** Màu WCA chuẩn (src/cube3d/constants.ts). */
export const WCA_COLORS = {
  U: '#facc15', // Vàng
  D: '#f8fafc', // Trắng
  F: '#16a34a', // Xanh lá
  B: '#2563eb', // Xanh dương
  R: '#dc2626', // Đỏ
  L: '#f97316', // Cam
};

export const PLASTIC_COLOR = '#262b36';
export const CUBIE_SIZE = 0.94;
export const STICKER_SIZE = 0.84;
export const STICKER_OFFSET = CUBIE_SIZE / 2 + 0.006;
export const CORE_RADIUS = 1.42;

/** 6 hướng pháp tuyến cục bộ của một cubie. */
export const LOCAL_NORMALS = [
  [1, 0, 0],
  [-1, 0, 0],
  [0, 1, 0],
  [0, -1, 0],
  [0, 0, 1],
  [0, 0, -1],
];

/** Nhịp thời gian: intro 1.0s, mỗi nước 1.4s, finale 1.4s sau nước cuối. */
export const INTRO_DUR = 1.0;
export const BEAT_DUR = 1.4;
export const FINALE_DUR = 1.4;

const HALF_PI = Math.PI / 2;

function axisSpec(base, axis, min, max, angleRad, description) {
  return { base, axis, layerAxis: axis, min, max, angleRad, description };
}

/**
 * AXIS_CONVENTION — CHÉP NGUYÊN VĂN từ shared/cubeEngine.ts:166-212.
 * Mọi góc lấy từ đây; pose-model không tự đặt góc nào khác.
 */
export const AXIS_CONVENTION = {
  coordinateSystem: 'right-handed',
  axes: {
    x: { direction: 'right', face: 'R' },
    y: { direction: 'up', face: 'U' },
    z: { direction: 'toward-viewer', face: 'F' },
  },
  faces: {
    U: { normal: { x: 0, y: 1, z: 0 }, center: { x: 0, y: 1, z: 0 } },
    D: { normal: { x: 0, y: -1, z: 0 }, center: { x: 0, y: -1, z: 0 } },
    R: { normal: { x: 1, y: 0, z: 0 }, center: { x: 1, y: 0, z: 0 } },
    L: { normal: { x: -1, y: 0, z: 0 }, center: { x: -1, y: 0, z: 0 } },
    F: { normal: { x: 0, y: 0, z: 1 }, center: { x: 0, y: 0, z: 1 } },
    B: { normal: { x: 0, y: 0, z: -1 }, center: { x: 0, y: 0, z: -1 } },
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
/*                          Parser ký hiệu → danh sách move                    */
/* -------------------------------------------------------------------------- */

const WIDE_UPPER = { U: 'u', D: 'd', L: 'l', R: 'r', F: 'f', B: 'b' };
const TOKEN_RE = /^([UDRLFB]w?|[MES]|[udrlfb]|[xyz])(2'?|')?$/;

/**
 * Parse chuỗi ký hiệu thành move đầy đủ (axis/layer/góc lấy từ AXIS_CONVENTION).
 * Hỗ trợ: U D L R F B, M E S, r l u d f b (và Rw/Lw/...), x y z, hậu tố ' và 2.
 */
export function parseNotation(notation) {
  const raw = String(notation).trim().split(/\s+/).filter(Boolean);
  if (raw.length === 0) throw new Error('Chuỗi ký hiệu rỗng');

  return raw.map((text, index) => {
    const clean = text.replace(/[\u2019\u2032]/g, "'");
    const match = TOKEN_RE.exec(clean);
    if (!match) throw new Error(`Ký hiệu không hợp lệ: "${text}" (vị trí ${index})`);

    let base = match[1];
    if (base.length === 2 && base.endsWith('w')) base = WIDE_UPPER[base[0]];
    const suffix = match[2] === "2'" ? '2' : (match[2] ?? '');
    const amount = suffix === "'" ? -1 : suffix === '2' ? 2 : 1;

    const spec = AXIS_CONVENTION.moves[base];
    if (!spec) throw new Error(`Move cơ bản không được hỗ trợ: "${text}" (vị trí ${index})`);

    return {
      token: `${base}${suffix}`,
      base,
      suffix,
      amount,
      axis: spec.axis,
      layerAxis: spec.layerAxis,
      min: spec.min,
      max: spec.max,
      angleRad: spec.angleRad,
      description: spec.description,
    };
  });
}

/**
 * MOVES: mỗi move kèm góc đã nhân hệ số (2 → ±π), thời điểm bắt đầu, caption/tip.
 * API giữ tương thích renderThree: { token, axis, layerAxis, min, max, angle, start }.
 */
export const MOVES = parseNotation(ALGO.notation).map((move, index) => ({
  index,
  token: move.token,
  base: move.base,
  suffix: move.suffix,
  amount: move.amount,
  axis: move.axis,
  layerAxis: move.layerAxis,
  min: move.min,
  max: move.max,
  angle: move.angleRad * move.amount,
  angleRad: move.angleRad,
  start: INTRO_DUR + index * BEAT_DUR,
  description: move.description,
  caption: ALGO.captions[index],
  tip: ALGO.tip,
}));

/** T_END = intro 1.0 + n * 1.4 + finale 1.4. */
export const T_END = INTRO_DUR + MOVES.length * BEAT_DUR + FINALE_DUR;

/** Mốc bắt đầu finale. */
export const FINALE_START = T_END - FINALE_DUR;

/* -------------------------------------------------------------------------- */
/*                              Hình học cubie                                 */
/* -------------------------------------------------------------------------- */

function faceOfDirection(n) {
  if (n[0] === 1) return 'R';
  if (n[0] === -1) return 'L';
  if (n[1] === 1) return 'U';
  if (n[1] === -1) return 'D';
  if (n[2] === 1) return 'F';
  return 'B';
}

function identity() {
  return [
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1],
  ];
}

/** Ma trận quay 3x3 tay phải — khớp rotateVecAroundAxis của engine. */
export function rotMat(axis, ang) {
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  if (axis === 'x') {
    return [
      [1, 0, 0],
      [0, c, -s],
      [0, s, c],
    ];
  }
  if (axis === 'y') {
    return [
      [c, 0, s],
      [0, 1, 0],
      [-s, 0, c],
    ];
  }
  return [
    [c, -s, 0],
    [s, c, 0],
    [0, 0, 1],
  ];
}

export function rotVec(M, v) {
  return [
    M[0][0] * v[0] + M[0][1] * v[1] + M[0][2] * v[2],
    M[1][0] * v[0] + M[1][1] * v[1] + M[1][2] * v[2],
    M[2][0] * v[0] + M[2][1] * v[1] + M[2][2] * v[2],
  ];
}

export function matMul(A, B) {
  const C = [
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
  ];
  for (let i = 0; i < 3; i += 1) {
    for (let j = 0; j < 3; j += 1) {
      C[i][j] = A[i][0] * B[0][j] + A[i][1] * B[1][j] + A[i][2] * B[2][j];
    }
  }
  return C;
}

/** 26 cubie của khối đã giải (bỏ tâm). Sticker gắn theo pháp tuyến cục bộ. */
export function createCubies() {
  const cubies = [];
  for (let x = -1; x <= 1; x += 1) {
    for (let y = -1; y <= 1; y += 1) {
      for (let z = -1; z <= 1; z += 1) {
        if (x === 0 && y === 0 && z === 0) continue;
        const coord = [x, y, z];
        const stickers = [];
        LOCAL_NORMALS.forEach((n, i) => {
          const ax = Math.floor(i / 2);
          const sign = i % 2 === 0 ? 1 : -1;
          if (coord[ax] === sign) {
            const face = faceOfDirection(n);
            stickers.push({ n0: n, face, color: WCA_COLORS[face] });
          }
        });
        cubies.push({ home: [x, y, z], p: [x, y, z], M: identity(), stickers, spinning: false });
      }
    }
  }
  return cubies;
}

export function inLayer(cubie, spec) {
  const idx = spec.layerAxis === 'x' ? 0 : spec.layerAxis === 'y' ? 1 : 2;
  const v = Math.round(cubie.p[idx]);
  return v >= spec.min && v <= spec.max;
}

export function applyLayerRotation(cubies, spec, angleRad) {
  const R = rotMat(spec.axis, angleRad);
  for (const cb of cubies) {
    if (!inLayer(cb, spec)) continue;
    cb.p = rotVec(R, cb.p);
    cb.M = matMul(R, cb.M);
  }
}

/** smoothstep — trùng easing của bản SVG cũ (p*p*(3-2*p)). */
export function smoothstep(p) {
  const c = Math.min(1, Math.max(0, p));
  return c * c * (3 - 2 * c);
}

/**
 * Pose tại thời điểm t: mảng 26 cubie { home, p, M, stickers, spinning }.
 * - move đã xong (t >= start + BEAT_DUR): áp trọn góc (angle).
 * - move đang chạy: KHÔNG áp vào p/M (renderer gắn lớp vào pivot và quay
 *   angle * smoothstep(progress)), chỉ đánh dấu spinning.
 * - chưa tới: giữ nguyên.
 * Trả thêm `active` = { index, move, progress, eased } để renderer quay pivot.
 */
const SETUP_MOVES =
  typeof ALGO.setupMoves === 'string' && ALGO.setupMoves.trim() !== ''
    ? parseNotation(ALGO.setupMoves).map((move) => ({
        axis: move.axis,
        layerAxis: move.layerAxis,
        min: move.min,
        max: move.max,
        angle: move.angleRad * move.amount,
      }))
    : [];

export function poseAt(t) {
  const cubies = createCubies();
  for (let i = 0; i < SETUP_MOVES.length; i += 1) {
    const m = SETUP_MOVES[i];
    applyLayerRotation(cubies, m, m.angle);
  }
  let active = null;
  for (let i = 0; i < MOVES.length; i += 1) {
    const m = MOVES[i];
    // EPS: 1.0 + 6*1.4 không bằng 1.0 + 5*1.4 + 1.4 trong số thực nhị phân.
    if (t >= m.start + BEAT_DUR - 1e-6) {
      applyLayerRotation(cubies, m, m.angle);
    } else if (t >= m.start) {
      const progress = (t - m.start) / BEAT_DUR;
      active = { index: i, move: m, progress, eased: smoothstep(progress) };
      for (const cb of cubies) {
        if (inLayer(cb, m)) cb.spinning = true;
      }
      break;
    }
  }
  return { cubies, active };
}

export { ALGO };
