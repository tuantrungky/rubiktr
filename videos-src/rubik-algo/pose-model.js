/**
 * pose-model.js — mô hình pose thuần (không DOM, không Three.js, không đồng hồ).
 *
 * Nguồn sự thật:
 *  - shared/cubeEngine.ts (AXIS_CONVENTION + rotateVecAroundAxis)
 *  - src/cube3d/CubeSceneController.ts (animateMove: pivot quay spec.angleRad * amount)
 *  - cube-model.js (toán quay y hệt engine, đã đối chứng 5 trạng thái facelet)
 *
 * poseAt(t) là hàm THUẦN của t: dựng lại 26 cubie gốc, áp các move đã xong
 * trọn ±90°, rồi áp move đang chạy theo smoothstep. Không Date.now/Math.random.
 */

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

export const BEAT_DUR = 1.4;
export const T_END = 8;

/**
 * 4 beat của Sexy Move. Góc lấy NGUYÊN VĂN từ AXIS_CONVENTION.moves:
 *   R : trục x, lớp x=1, -90°   (front đi lên)
 *   U : trục y, lớp y=1, -90°   (front đi sang trái)
 *   R': trục x, lớp x=1, +90°   (front đi xuống)
 *   U': trục y, lớp y=1, +90°   (front đi sang phải)
 */
export const MOVES = [
  { token: 'R', axis: 'x', layerAxis: 'x', min: 1, max: 1, angle: -Math.PI / 2, start: 1.0 },
  { token: 'U', axis: 'y', layerAxis: 'y', min: 1, max: 1, angle: -Math.PI / 2, start: 2.4 },
  { token: "R'", axis: 'x', layerAxis: 'x', min: 1, max: 1, angle: Math.PI / 2, start: 3.8 },
  { token: "U'", axis: 'y', layerAxis: 'y', min: 1, max: 1, angle: Math.PI / 2, start: 5.2 },
];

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

function inLayer(cubie, spec) {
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
 * - move đã xong (t >= start + BEAT_DUR): áp trọn ±90°.
 * - move đang chạy: KHÔNG áp vào p/M (renderer gắn lớp vào pivot và quay
 *   ±90° * smoothstep(progress)), chỉ đánh dấu spinning.
 * - chưa tới: giữ nguyên.
 * Trả thêm `active` = { index, move, progress, eased } để renderer quay pivot.
 */
export function poseAt(t) {
  const cubies = createCubies();
  let active = null;
  for (let i = 0; i < MOVES.length; i += 1) {
    const m = MOVES[i];
    if (t >= m.start + BEAT_DUR) {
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
