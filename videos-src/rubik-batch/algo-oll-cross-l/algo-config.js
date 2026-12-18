/**
 * algo-config.js — SINH TỰ ĐỘNG bởi tools/batch-videos.mjs. KHÔNG SỬA TAY.
 * Nguồn: shared/curriculum.ts (ALGORITHMS) + shared/cubeEngine.ts (AXIS_CONVENTION).
 */
export const ALGO = {
  "id": "algo-oll-cross-l",
  "name": "Chữ thập vàng — thế chữ L",
  "englishName": "OLL cross L case",
  "notation": "f R U R' U' f'",
  "setupMoves": "f U R U' R' f'",
  "check": {
    "kind": "yellowCross"
  },
  "order": 6,
  "moves": 6,
  "tEnd": 10.8,
  "tip": "Xoay rộng f bằng cả hai lớp, đặt chữ L ở khoảng 3–6 giờ (trước–phải).",
  "captions": [
    "2 lớp trước xoay thuận — hàng trên sang phải",
    "Mặt phải xoay thuận — cột trước đi lên",
    "Mặt trên xoay thuận — hàng trước sang trái",
    "Mặt phải xoay ngược — cột trước đi xuống",
    "Mặt trên xoay ngược — hàng trước sang phải",
    "2 lớp trước xoay ngược — hàng trên sang trái"
  ]
};
