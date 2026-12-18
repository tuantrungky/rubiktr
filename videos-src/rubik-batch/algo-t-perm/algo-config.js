/**
 * algo-config.js — SINH TỰ ĐỘNG bởi tools/batch-videos.mjs. KHÔNG SỬA TAY.
 * Nguồn: shared/curriculum.ts (ALGORITHMS) + shared/cubeEngine.ts (AXIS_CONVENTION).
 */
export const ALGO = {
  "id": "algo-t-perm",
  "name": "T-Perm",
  "englishName": "T permutation",
  "notation": "R U R' U' R' F R2 U' R' U' R U R' F'",
  "setupMoves": "F R U' R' U R U R2 F' R U R U' R'",
  "check": {
    "kind": "preservesOll"
  },
  "order": 2,
  "moves": 14,
  "tEnd": 22,
  "tip": "Chạy như Tay phải rồi chèn F R2; kết thúc F' bằng ngón cái.",
  "captions": [
    "Mặt phải xoay thuận — cột trước đi lên",
    "Mặt trên xoay thuận — hàng trước sang trái",
    "Mặt phải xoay ngược — cột trước đi xuống",
    "Mặt trên xoay ngược — hàng trước sang phải",
    "Mặt phải xoay ngược — cột trước đi xuống",
    "Mặt trước xoay thuận — hàng trên sang phải",
    "Mặt phải xoay 180° — cột trước lật nửa vòng",
    "Mặt trên xoay ngược — hàng trước sang phải",
    "Mặt phải xoay ngược — cột trước đi xuống",
    "Mặt trên xoay ngược — hàng trước sang phải",
    "Mặt phải xoay thuận — cột trước đi lên",
    "Mặt trên xoay thuận — hàng trước sang trái",
    "Mặt phải xoay ngược — cột trước đi xuống",
    "Mặt trước xoay ngược — hàng trên sang trái"
  ]
};
