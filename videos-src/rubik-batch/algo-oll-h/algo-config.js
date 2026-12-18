/**
 * algo-config.js — SINH TỰ ĐỘNG bởi tools/batch-videos.mjs. KHÔNG SỬA TAY.
 * Nguồn: shared/curriculum.ts (ALGORITHMS) + shared/cubeEngine.ts (AXIS_CONVENTION).
 */
export const ALGO = {
  "id": "algo-oll-h",
  "name": "OLL thế H",
  "englishName": "OLL H",
  "notation": "R U2 R' U' R U R' U' R U' R'",
  "setupMoves": "R U R' U R U' R' U R U2 R'",
  "check": {
    "kind": "yellowFace"
  },
  "order": 3,
  "moves": 11,
  "tEnd": 17.8,
  "tip": "Chuỗi R–U lặp đều, chú ý U2 đầu tiên.",
  "captions": [
    "Mặt phải xoay thuận — cột trước đi lên",
    "Mặt trên xoay 180° — hàng trước lật nửa vòng",
    "Mặt phải xoay ngược — cột trước đi xuống",
    "Mặt trên xoay ngược — hàng trước sang phải",
    "Mặt phải xoay thuận — cột trước đi lên",
    "Mặt trên xoay thuận — hàng trước sang trái",
    "Mặt phải xoay ngược — cột trước đi xuống",
    "Mặt trên xoay ngược — hàng trước sang phải",
    "Mặt phải xoay thuận — cột trước đi lên",
    "Mặt trên xoay ngược — hàng trước sang phải",
    "Mặt phải xoay ngược — cột trước đi xuống"
  ]
};
