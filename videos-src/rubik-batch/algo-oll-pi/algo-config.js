/**
 * algo-config.js — SINH TỰ ĐỘNG bởi tools/batch-videos.mjs. KHÔNG SỬA TAY.
 * Nguồn: shared/curriculum.ts (ALGORITHMS) + shared/cubeEngine.ts (AXIS_CONVENTION).
 */
export const ALGO = {
  "id": "algo-oll-pi",
  "name": "OLL thế Pi",
  "englishName": "OLL Pi",
  "notation": "R U2 R2 U' R2 U' R2 U2 R",
  "setupMoves": "R' U2 R2 U R2 U R2 U2 R'",
  "check": {
    "kind": "yellowFace"
  },
  "order": 6,
  "moves": 9,
  "tEnd": 15,
  "tip": "Dùng ngón trỏ đẩy R2, giữ khối không xoay cổ tay.",
  "captions": [
    "Mặt phải xoay thuận — cột trước đi lên",
    "Mặt trên xoay 180° — hàng trước lật nửa vòng",
    "Mặt phải xoay 180° — cột trước lật nửa vòng",
    "Mặt trên xoay ngược — hàng trước sang phải",
    "Mặt phải xoay 180° — cột trước lật nửa vòng",
    "Mặt trên xoay ngược — hàng trước sang phải",
    "Mặt phải xoay 180° — cột trước lật nửa vòng",
    "Mặt trên xoay 180° — hàng trước lật nửa vòng",
    "Mặt phải xoay thuận — cột trước đi lên"
  ]
};
