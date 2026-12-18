/**
 * algo-config.js — SINH TỰ ĐỘNG bởi tools/batch-videos.mjs. KHÔNG SỬA TAY.
 * Nguồn: shared/curriculum.ts (ALGORITHMS) + shared/cubeEngine.ts (AXIS_CONVENTION).
 */
export const ALGO = {
  "id": "algo-notation-demo",
  "name": "Chuỗi minh hoạ ký hiệu",
  "englishName": "Notation demo",
  "notation": "R R' U U' F F' L L' D D' B B' R2",
  "setupMoves": "R2 B B' D D' L L' F F' U U' R R'",
  "check": {
    "kind": "order",
    "value": 2
  },
  "order": 2,
  "moves": 13,
  "tEnd": 20.6,
  "tip": "Xoay chậm từng mặt, nhìn kỹ chiều mũi tên trước khi xoay.",
  "captions": [
    "Mặt phải xoay thuận — cột trước đi lên",
    "Mặt phải xoay ngược — cột trước đi xuống",
    "Mặt trên xoay thuận — hàng trước sang trái",
    "Mặt trên xoay ngược — hàng trước sang phải",
    "Mặt trước xoay thuận — hàng trên sang phải",
    "Mặt trước xoay ngược — hàng trên sang trái",
    "Mặt trái xoay thuận — cột trước đi xuống",
    "Mặt trái xoay ngược — cột trước đi lên",
    "Mặt dưới xoay thuận — hàng trước sang phải",
    "Mặt dưới xoay ngược — hàng trước sang trái",
    "Mặt sau xoay thuận — hàng trên sang trái",
    "Mặt sau xoay ngược — hàng trên sang phải",
    "Mặt phải xoay 180° — cột trước lật nửa vòng"
  ]
};
