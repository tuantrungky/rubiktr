/**
 * algo-config.js — SINH TỰ ĐỘNG bởi tools/batch-videos.mjs. KHÔNG SỬA TAY.
 * Nguồn: shared/curriculum.ts (ALGORITHMS) + shared/cubeEngine.ts (AXIS_CONVENTION).
 */
export const ALGO = {
  "id": "algo-right-hand",
  "name": "Tay phải (Right Trigger)",
  "englishName": "Right trigger",
  "notation": "R U R' U'",
  "setupMoves": "R U R' U'",
  "check": {
    "kind": "order",
    "value": 6
  },
  "order": 6,
  "moves": 4,
  "tEnd": 8,
  "tip": "Ngón trỏ phải đẩy U, cổ tay phải xoay R, rồi đẩy U' và R'.",
  "captions": [
    "Mặt phải xoay thuận — cột trước đi lên",
    "Mặt trên xoay thuận — hàng trước sang trái",
    "Mặt phải xoay ngược — cột trước đi xuống",
    "Mặt trên xoay ngược — hàng trước sang phải"
  ]
};
