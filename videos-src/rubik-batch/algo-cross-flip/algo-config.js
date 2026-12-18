/**
 * algo-config.js — SINH TỰ ĐỘNG bởi tools/batch-videos.mjs. KHÔNG SỬA TAY.
 * Nguồn: shared/curriculum.ts (ALGORITHMS) + shared/cubeEngine.ts (AXIS_CONVENTION).
 */
export const ALGO = {
  "id": "algo-cross-flip",
  "name": "Lật cạnh trắng xuống chữ thập",
  "englishName": "Cross edge flip",
  "notation": "F' U L' U'",
  "setupMoves": "U L U' F",
  "check": {
    "kind": "whiteCross"
  },
  "order": 10,
  "moves": 4,
  "tEnd": 8,
  "tip": "Xoay F' bằng ngón trỏ phải, giữ khối chắc để không lệch tâm.",
  "captions": [
    "Mặt trước xoay ngược — hàng trên sang trái",
    "Mặt trên xoay thuận — hàng trước sang trái",
    "Mặt trái xoay ngược — cột trước đi lên",
    "Mặt trên xoay ngược — hàng trước sang phải"
  ]
};
