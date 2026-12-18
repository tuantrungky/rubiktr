/**
 * algo-config.js — SINH TỰ ĐỘNG bởi tools/batch-videos.mjs. KHÔNG SỬA TAY.
 * Nguồn: shared/curriculum.ts (ALGORITHMS) + shared/cubeEngine.ts (AXIS_CONVENTION).
 */
export const ALGO = {
  "id": "algo-h-perm",
  "name": "H-Perm",
  "englishName": "H permutation",
  "notation": "M2 U M2 U2 M2 U M2",
  "setupMoves": "M2 U' M2 U2 M2 U' M2",
  "check": {
    "kind": "preservesOll"
  },
  "order": 2,
  "moves": 7,
  "tEnd": 12.2,
  "tip": "M2 bằng ngón giữa phải; giữ khối chắc vì có xoay lát giữa.",
  "captions": [
    "Lát giữa xoay 180° — cột trước lật nửa vòng",
    "Mặt trên xoay thuận — hàng trước sang trái",
    "Lát giữa xoay 180° — cột trước lật nửa vòng",
    "Mặt trên xoay 180° — hàng trước lật nửa vòng",
    "Lát giữa xoay 180° — cột trước lật nửa vòng",
    "Mặt trên xoay thuận — hàng trước sang trái",
    "Lát giữa xoay 180° — cột trước lật nửa vòng"
  ]
};
