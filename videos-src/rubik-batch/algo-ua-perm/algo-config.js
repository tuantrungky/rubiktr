/**
 * algo-config.js — SINH TỰ ĐỘNG bởi tools/batch-videos.mjs. KHÔNG SỬA TAY.
 * Nguồn: shared/curriculum.ts (ALGORITHMS) + shared/cubeEngine.ts (AXIS_CONVENTION).
 */
export const ALGO = {
  "id": "algo-ua-perm",
  "name": "Ua-Perm",
  "englishName": "Ua permutation",
  "notation": "R U' R U R U R U' R' U' R2",
  "setupMoves": "R2 U R U R' U' R' U' R' U R'",
  "check": {
    "kind": "preservesOll"
  },
  "order": 3,
  "moves": 11,
  "tEnd": 17.8,
  "tip": "Chuỗi R–U dài, giữ tay phải không rời khối; R2 bằng ngón trỏ.",
  "captions": [
    "Mặt phải xoay thuận — cột trước đi lên",
    "Mặt trên xoay ngược — hàng trước sang phải",
    "Mặt phải xoay thuận — cột trước đi lên",
    "Mặt trên xoay thuận — hàng trước sang trái",
    "Mặt phải xoay thuận — cột trước đi lên",
    "Mặt trên xoay thuận — hàng trước sang trái",
    "Mặt phải xoay thuận — cột trước đi lên",
    "Mặt trên xoay ngược — hàng trước sang phải",
    "Mặt phải xoay ngược — cột trước đi xuống",
    "Mặt trên xoay ngược — hàng trước sang phải",
    "Mặt phải xoay 180° — cột trước lật nửa vòng"
  ]
};
