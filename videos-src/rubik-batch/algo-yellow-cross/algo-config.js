/**
 * algo-config.js — SINH TỰ ĐỘNG bởi tools/batch-videos.mjs. KHÔNG SỬA TAY.
 * Nguồn: shared/curriculum.ts (ALGORITHMS) + shared/cubeEngine.ts (AXIS_CONVENTION).
 */
export const ALGO = {
  "id": "algo-yellow-cross",
  "name": "Tạo chữ thập vàng",
  "englishName": "Yellow cross (line)",
  "notation": "F R U R' U' F'",
  "setupMoves": "F U R U' R' F'",
  "check": {
    "kind": "yellowCross"
  },
  "order": 6,
  "moves": 6,
  "tEnd": 10.8,
  "tip": "F bằng ngón trỏ phải, kết thúc F' bằng ngón cái phải.",
  "captions": [
    "Mặt trước xoay thuận — hàng trên sang phải",
    "Mặt phải xoay thuận — cột trước đi lên",
    "Mặt trên xoay thuận — hàng trước sang trái",
    "Mặt phải xoay ngược — cột trước đi xuống",
    "Mặt trên xoay ngược — hàng trước sang phải",
    "Mặt trước xoay ngược — hàng trên sang trái"
  ]
};
