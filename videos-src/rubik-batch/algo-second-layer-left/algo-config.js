/**
 * algo-config.js — SINH TỰ ĐỘNG bởi tools/batch-videos.mjs. KHÔNG SỬA TAY.
 * Nguồn: shared/curriculum.ts (ALGORITHMS) + shared/cubeEngine.ts (AXIS_CONVENTION).
 */
export const ALGO = {
  "id": "algo-second-layer-left",
  "name": "Rẽ trái tầng 2",
  "englishName": "Second layer left insert",
  "notation": "U' L' U L U F U' F'",
  "setupMoves": "F U F' U' L' U' L U",
  "check": {
    "kind": "firstTwoLayers"
  },
  "order": 15,
  "moves": 8,
  "tEnd": 13.6,
  "tip": "Dùng tay trái cho L', tay phải cho F để tránh regrip.",
  "captions": [
    "Mặt trên xoay ngược — hàng trước sang phải",
    "Mặt trái xoay ngược — cột trước đi lên",
    "Mặt trên xoay thuận — hàng trước sang trái",
    "Mặt trái xoay thuận — cột trước đi xuống",
    "Mặt trên xoay thuận — hàng trước sang trái",
    "Mặt trước xoay thuận — hàng trên sang phải",
    "Mặt trên xoay ngược — hàng trước sang phải",
    "Mặt trước xoay ngược — hàng trên sang trái"
  ]
};
