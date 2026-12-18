/**
 * algo-config.js — SINH TỰ ĐỘNG bởi tools/batch-videos.mjs. KHÔNG SỬA TAY.
 * Nguồn: shared/curriculum.ts (ALGORITHMS) + shared/cubeEngine.ts (AXIS_CONVENTION).
 */
export const ALGO = {
  "id": "algo-left-hand",
  "name": "Tay trái (Left Trigger)",
  "englishName": "Left trigger",
  "notation": "L' U' L U",
  "setupMoves": "L' U' L U",
  "check": {
    "kind": "order",
    "value": 6
  },
  "order": 6,
  "moves": 4,
  "tEnd": 8,
  "tip": "Ngón trỏ trái đẩy U', cổ tay trái xoay L'.",
  "captions": [
    "Mặt trái xoay ngược — cột trước đi lên",
    "Mặt trên xoay ngược — hàng trước sang phải",
    "Mặt trái xoay thuận — cột trước đi xuống",
    "Mặt trên xoay thuận — hàng trước sang trái"
  ]
};
