/**
 * algo-config.js — SINH TỰ ĐỘNG bởi tools/batch-videos.mjs. KHÔNG SỬA TAY.
 * Nguồn: shared/curriculum.ts (ALGORITHMS) + shared/cubeEngine.ts (AXIS_CONVENTION).
 */
export const ALGO = {
  "id": "algo-z-perm",
  "name": "Z-Perm",
  "englishName": "Z permutation",
  "notation": "M2 U M2 U M' U2 M2 U2 M' U2",
  "setupMoves": "U2 M U2 M2 U2 M U' M2 U' M2",
  "check": {
    "kind": "preservesOll"
  },
  "order": 2,
  "moves": 10,
  "tEnd": 16.4,
  "tip": "Luyện riêng M' và U2 trước khi ghép cả chuỗi.",
  "captions": [
    "Lát giữa xoay 180° — cột trước lật nửa vòng",
    "Mặt trên xoay thuận — hàng trước sang trái",
    "Lát giữa xoay 180° — cột trước lật nửa vòng",
    "Mặt trên xoay thuận — hàng trước sang trái",
    "Lát giữa xoay ngược — cột trước đi lên",
    "Mặt trên xoay 180° — hàng trước lật nửa vòng",
    "Lát giữa xoay 180° — cột trước lật nửa vòng",
    "Mặt trên xoay 180° — hàng trước lật nửa vòng",
    "Lát giữa xoay ngược — cột trước đi lên",
    "Mặt trên xoay 180° — hàng trước lật nửa vòng"
  ]
};
