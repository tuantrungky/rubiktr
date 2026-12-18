/**
 * algo-config.js — SINH TỰ ĐỘNG bởi tools/batch-videos.mjs. KHÔNG SỬA TAY.
 * Nguồn: shared/curriculum.ts (ALGORITHMS) + shared/cubeEngine.ts (AXIS_CONVENTION).
 */
export const ALGO = {
  "id": "algo-oll-t",
  "name": "OLL thế T",
  "englishName": "OLL T",
  "notation": "r U R' U' r' F R F'",
  "setupMoves": "F R' F' r U R U' r'",
  "check": {
    "kind": "yellowFace"
  },
  "order": 3,
  "moves": 8,
  "tEnd": 13.6,
  "tip": "Xoay rộng r rồi r' bằng cổ tay phải, F bằng ngón trỏ.",
  "captions": [
    "2 lớp phải xoay thuận — cột trước đi lên",
    "Mặt trên xoay thuận — hàng trước sang trái",
    "Mặt phải xoay ngược — cột trước đi xuống",
    "Mặt trên xoay ngược — hàng trước sang phải",
    "2 lớp phải xoay ngược — cột trước đi xuống",
    "Mặt trước xoay thuận — hàng trên sang phải",
    "Mặt phải xoay thuận — cột trước đi lên",
    "Mặt trước xoay ngược — hàng trên sang trái"
  ]
};
