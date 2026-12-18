/**
 * algo-config.js — SINH TỰ ĐỘNG bởi tools/batch-videos.mjs. KHÔNG SỬA TAY.
 * Nguồn: shared/curriculum.ts (ALGORITHMS) + shared/cubeEngine.ts (AXIS_CONVENTION).
 */
export const ALGO = {
  "id": "algo-ub-perm",
  "name": "Ub-Perm",
  "englishName": "Ub permutation",
  "notation": "R2 U R U R' U' R' U' R' U R'",
  "setupMoves": "R U' R U R U R U' R' U' R2",
  "check": {
    "kind": "preservesOll"
  },
  "order": 3,
  "moves": 11,
  "tEnd": 17.8,
  "tip": "Mở đầu R2 bằng ngón trỏ, sau đó giữ nhịp U–R đều.",
  "captions": [
    "Mặt phải xoay 180° — cột trước lật nửa vòng",
    "Mặt trên xoay thuận — hàng trước sang trái",
    "Mặt phải xoay thuận — cột trước đi lên",
    "Mặt trên xoay thuận — hàng trước sang trái",
    "Mặt phải xoay ngược — cột trước đi xuống",
    "Mặt trên xoay ngược — hàng trước sang phải",
    "Mặt phải xoay ngược — cột trước đi xuống",
    "Mặt trên xoay ngược — hàng trước sang phải",
    "Mặt phải xoay ngược — cột trước đi xuống",
    "Mặt trên xoay thuận — hàng trước sang trái",
    "Mặt phải xoay ngược — cột trước đi xuống"
  ]
};
