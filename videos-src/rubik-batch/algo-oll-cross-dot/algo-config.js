/**
 * algo-config.js — SINH TỰ ĐỘNG bởi tools/batch-videos.mjs. KHÔNG SỬA TAY.
 * Nguồn: shared/curriculum.ts (ALGORITHMS) + shared/cubeEngine.ts (AXIS_CONVENTION).
 */
export const ALGO = {
  "id": "algo-oll-cross-dot",
  "name": "Chữ thập vàng — thế chấm",
  "englishName": "OLL cross dot case",
  "notation": "F R U R' U' F' f R U R' U' f'",
  "setupMoves": "f U R U' R' f' F U R U' R' F'",
  "check": {
    "kind": "yellowCross"
  },
  "order": 6,
  "moves": 12,
  "tEnd": 19.2,
  "tip": "Chạy liền hai nửa: thanh ngang trước, chữ L sau, không dừng tay.",
  "captions": [
    "Mặt trước xoay thuận — hàng trên sang phải",
    "Mặt phải xoay thuận — cột trước đi lên",
    "Mặt trên xoay thuận — hàng trước sang trái",
    "Mặt phải xoay ngược — cột trước đi xuống",
    "Mặt trên xoay ngược — hàng trước sang phải",
    "Mặt trước xoay ngược — hàng trên sang trái",
    "2 lớp trước xoay thuận — hàng trên sang phải",
    "Mặt phải xoay thuận — cột trước đi lên",
    "Mặt trên xoay thuận — hàng trước sang trái",
    "Mặt phải xoay ngược — cột trước đi xuống",
    "Mặt trên xoay ngược — hàng trước sang phải",
    "2 lớp trước xoay ngược — hàng trên sang trái"
  ]
};
