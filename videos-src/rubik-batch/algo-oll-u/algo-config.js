/**
 * algo-config.js — SINH TỰ ĐỘNG bởi tools/batch-videos.mjs. KHÔNG SỬA TAY.
 * Nguồn: shared/curriculum.ts (ALGORITHMS) + shared/cubeEngine.ts (AXIS_CONVENTION).
 */
export const ALGO = {
  "id": "algo-oll-u",
  "name": "OLL thế U",
  "englishName": "OLL U",
  "notation": "R2 D R' U2 R D' R' U2 R'",
  "setupMoves": "R U2 R D R' U2 R D' R2",
  "check": {
    "kind": "yellowFace"
  },
  "order": 3,
  "moves": 9,
  "tEnd": 15,
  "tip": "D và D' bằng ngón áp út, giữ tay phải liên tục.",
  "captions": [
    "Mặt phải xoay 180° — cột trước lật nửa vòng",
    "Mặt dưới xoay thuận — hàng trước sang phải",
    "Mặt phải xoay ngược — cột trước đi xuống",
    "Mặt trên xoay 180° — hàng trước lật nửa vòng",
    "Mặt phải xoay thuận — cột trước đi lên",
    "Mặt dưới xoay ngược — hàng trước sang trái",
    "Mặt phải xoay ngược — cột trước đi xuống",
    "Mặt trên xoay 180° — hàng trước lật nửa vòng",
    "Mặt phải xoay ngược — cột trước đi xuống"
  ]
};
