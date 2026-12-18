/**
 * algo-config.js — SINH TỰ ĐỘNG bởi tools/batch-videos.mjs. KHÔNG SỬA TAY.
 * Nguồn: shared/curriculum.ts (ALGORITHMS) + shared/cubeEngine.ts (AXIS_CONVENTION).
 */
export const ALGO = {
  "id": "algo-niklas",
  "name": "Niklas — đổi vị trí góc",
  "englishName": "Niklas",
  "notation": "U R U' L' U R' U' L",
  "setupMoves": "U R U' L' U R' U' L",
  "check": {
    "kind": "preservesFirstTwoLayers"
  },
  "order": 3,
  "moves": 8,
  "tEnd": 13.6,
  "tip": "Giữ tay trái cho L', tay phải cho R; không xoay cả khối.",
  "captions": [
    "Mặt trên xoay thuận — hàng trước sang trái",
    "Mặt phải xoay thuận — cột trước đi lên",
    "Mặt trên xoay ngược — hàng trước sang phải",
    "Mặt trái xoay ngược — cột trước đi lên",
    "Mặt trên xoay thuận — hàng trước sang trái",
    "Mặt phải xoay ngược — cột trước đi xuống",
    "Mặt trên xoay ngược — hàng trước sang phải",
    "Mặt trái xoay thuận — cột trước đi xuống"
  ]
};
