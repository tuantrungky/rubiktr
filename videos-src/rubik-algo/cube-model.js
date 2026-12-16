/**
 * Mô hình cubie 3x3 cho video HyperFrames "Sexy Move".
 *
 * Nguồn sự thật DUY NHẤT chia sẻ giữa:
 *  - composition trình duyệt (index.html)
 *  - script kiểm chứng node (tools/gen-facelet-states.ts)
 *
 * Toán quay chép NGUYÊN VĂN từ shared/cubeEngine.ts của rubik-trainer:
 *  - hệ tọa độ tay phải: x = phải (mặt R), y = lên (mặt U), z = về phía người xem (mặt F)
 *  - rotateVecAroundAxis (cubeEngine.ts:219):
 *      x: (x,  y·c - z·s,  y·s + z·c)
 *      y: (x·c + z·s,  y,  -x·s + z·c)
 *      z: (x·c - y·s,  x·s + y·c,  z)
 *  - R: trục x, lớp x∈[1,1], góc -π/2  (AXIS_CONVENTION.moves.R, cubeEngine.ts:185)
 *  - U: trục y, lớp y∈[1,1], góc -π/2  (AXIS_CONVENTION.moves.U, cubeEngine.ts:182)
 *  - R'/U': cùng trục/lớp, góc +π/2 (đảo dấu).
 *
 * Màu sticker = WCA_COLORS trong src/cube3d/constants.ts.
 */

/** Màu WCA chuẩn (src/cube3d/constants.ts). */
export const WCA_COLORS = {
  U: '#FACC15', // Vàng
  D: '#F8FAFC', // Trắng
  F: '#16A34A', // Xanh lá
  B: '#2563EB', // Xanh dương
  R: '#DC2626', // Đỏ
  L: '#F97316', // Cam
};

export const PLASTIC_COLOR = '#14161C';
export const CUBIE_SIZE = 0.94;
export const STICKER_SIZE = 0.78;
export const STICKER_OFFSET = CUBIE_SIZE / 2 + 0.006;

/** 6 hướng pháp tuyến cục bộ của một cubie. */
export const LOCAL_NORMALS = [
  [1, 0, 0],
  [-1, 0, 0],
  [0, 1, 0],
  [0, -1, 0],
  [0, 0, 1],
  [0, 0, -1],
];

/** Cặp trục song song với từng mặt (để dựng 4 góc của quad). */
export const FACE_AXES = {
  '1,0,0': { u: [0, 1, 0], v: [0, 0, 1] },
  '-1,0,0': { u: [0, 1, 0], v: [0, 0, -1] },
  '0,1,0': { u: [1, 0, 0], v: [0, 0, -1] },
  '0,-1,0': { u: [1, 0, 0], v: [0, 0, 1] },
  '0,0,1': { u: [1, 0, 0], v: [0, 1, 0] },
  '0,0,-1': { u: [1, 0, 0], v: [0, -1, 0] },
};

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

/** Ma trận quay 3x3 chuẩn, tay phải — khớp rotateVecAroundAxis của engine. */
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

/** A·v (ma trận 3x3 nhân vector). */
export function rotVec(M, v) {
  return [
    M[0][0] * v[0] + M[0][1] * v[1] + M[0][2] * v[2],
    M[1][0] * v[0] + M[1][1] * v[1] + M[1][2] * v[2],
    M[2][0] * v[0] + M[2][1] * v[1] + M[2][2] * v[2],
  ];
}

/** A·B (ma trận 3x3). */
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

/**
 * Tạo 26 cubie (bỏ tâm) của khối ĐÃ GIẢI.
 * Mỗi cubie: { p: vị trí, M: cơ sở quay (ban đầu = identity),
 *             stickers: [{ n0: pháp tuyến cục bộ, face, color }] }
 */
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
        cubies.push({ p: [x, y, z], M: identity(), stickers });
      }
    }
  }
  return cubies;
}

/**
 * Xoay một lớp của mô hình cubie theo gócSigned (rad, quay tay phải quanh trục).
 * spec khớp AxisMoveSpec của engine: { axis, layerAxis, min, max }.
 * Chọn lớp theo vị trí ĐÃ LÀM TRÒN (vị trí thực luôn gần số nguyên sau mỗi nước 90°).
 */
export function applyLayerRotation(cubies, spec, angleRad) {
  const R = rotMat(spec.axis, angleRad);
  const axIdx = spec.layerAxis === 'x' ? 0 : spec.layerAxis === 'y' ? 1 : 2;
  for (const cb of cubies) {
    const v = Math.round(cb.p[axIdx]);
    if (v >= spec.min && v <= spec.max) {
      cb.p = rotVec(R, cb.p);
      cb.M = matMul(R, cb.M);
    }
  }
}

/**
 * Chuỗi 54 ký tự mặt (thứ tự FACELET_GEOMETRY: U R F D L B) suy ra từ mô hình
 * cubie — dùng để đối chiếu với CubeEngine.getStateString().
 * geometry: 54 phần tử { index, face, position:[x,y,z], normal:[x,y,z] }.
 */
export function modelStateString(cubies, geometry) {
  const byPos = new Map();
  for (const cb of cubies) {
    byPos.set(`${Math.round(cb.p[0])},${Math.round(cb.p[1])},${Math.round(cb.p[2])}`, cb);
  }
  const out = new Array(54).fill('?');
  for (const g of geometry) {
    const cb = byPos.get(`${g.position[0]},${g.position[1]},${g.position[2]}`);
    if (!cb) throw new Error(`Không tìm thấy cubie tại ${g.position}`);
    for (const s of cb.stickers) {
      const nw = rotVec(cb.M, s.n0);
      if (
        Math.abs(nw[0] - g.normal[0]) < 1e-9 &&
        Math.abs(nw[1] - g.normal[1]) < 1e-9 &&
        Math.abs(nw[2] - g.normal[2]) < 1e-9
      ) {
        out[g.index] = s.face;
        break;
      }
    }
  }
  return out.join('');
}