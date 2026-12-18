/**
 * algo-config.js — SINH TỰ ĐỘNG bởi tools/batch-videos.mjs. KHÔNG SỬA TAY.
 * Nguồn: shared/curriculum.ts (ALGORITHMS) + shared/cubeEngine.ts (AXIS_CONVENTION).
 */
export const ALGO = {
  "id": "algo-sune",
  "name": "Con cá (Sune)",
  "englishName": "Sune",
  "notation": "R U R' U R U2 R'",
  "setupMoves": "R U2 R' U' R U' R'",
  "check": {
    "kind": "yellowFace"
  },
  "order": 6,
  "moves": 7,
  "tEnd": 12.2,
  "tip": "U2 bằng hai ngón trỏ–giữa, giữ nhịp R–U đều.",
  "captions": [
    "Mặt phải xoay thuận — cột trước đi lên",
    "Mặt trên xoay thuận — hàng trước sang trái",
    "Mặt phải xoay ngược — cột trước đi xuống",
    "Mặt trên xoay thuận — hàng trước sang trái",
    "Mặt phải xoay thuận — cột trước đi lên",
    "Mặt trên xoay 180° — hàng trước lật nửa vòng",
    "Mặt phải xoay ngược — cột trước đi xuống"
  ]
};
