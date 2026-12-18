/**
 * algo-config.js — SINH TỰ ĐỘNG bởi tools/batch-videos.mjs. KHÔNG SỬA TAY.
 * Nguồn: shared/curriculum.ts (ALGORITHMS) + shared/cubeEngine.ts (AXIS_CONVENTION).
 */
export const ALGO = {
  "id": "algo-second-layer-right",
  "name": "Rẽ phải tầng 2",
  "englishName": "Second layer right insert",
  "notation": "U R U' R' U' F' U F",
  "setupMoves": "F' U' F U R U R' U'",
  "check": {
    "kind": "firstTwoLayers"
  },
  "order": 15,
  "moves": 8,
  "tEnd": 13.6,
  "tip": "Căn chữ T ngược, đẩy U rồi thực hiện cặp R–F liền mạch.",
  "captions": [
    "Mặt trên xoay thuận — hàng trước sang trái",
    "Mặt phải xoay thuận — cột trước đi lên",
    "Mặt trên xoay ngược — hàng trước sang phải",
    "Mặt phải xoay ngược — cột trước đi xuống",
    "Mặt trên xoay ngược — hàng trước sang phải",
    "Mặt trước xoay ngược — hàng trên sang trái",
    "Mặt trên xoay thuận — hàng trước sang trái",
    "Mặt trước xoay thuận — hàng trên sang phải"
  ]
};
