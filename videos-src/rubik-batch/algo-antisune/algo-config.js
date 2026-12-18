/**
 * algo-config.js — SINH TỰ ĐỘNG bởi tools/batch-videos.mjs. KHÔNG SỬA TAY.
 * Nguồn: shared/curriculum.ts (ALGORITHMS) + shared/cubeEngine.ts (AXIS_CONVENTION).
 */
export const ALGO = {
  "id": "algo-antisune",
  "name": "Con cá ngược (Antisune)",
  "englishName": "Antisune",
  "notation": "R U2 R' U' R U' R'",
  "setupMoves": "R U R' U R U2 R'",
  "check": {
    "kind": "yellowFace"
  },
  "order": 6,
  "moves": 7,
  "tEnd": 12.2,
  "tip": "Bắt đầu bằng U2, sau đó R' U' R U' R'.",
  "captions": [
    "Mặt phải xoay thuận — cột trước đi lên",
    "Mặt trên xoay 180° — hàng trước lật nửa vòng",
    "Mặt phải xoay ngược — cột trước đi xuống",
    "Mặt trên xoay ngược — hàng trước sang phải",
    "Mặt phải xoay thuận — cột trước đi lên",
    "Mặt trên xoay ngược — hàng trước sang phải",
    "Mặt phải xoay ngược — cột trước đi xuống"
  ]
};
