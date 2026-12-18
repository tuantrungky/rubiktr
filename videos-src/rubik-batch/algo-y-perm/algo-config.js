/**
 * algo-config.js — SINH TỰ ĐỘNG bởi tools/batch-videos.mjs. KHÔNG SỬA TAY.
 * Nguồn: shared/curriculum.ts (ALGORITHMS) + shared/cubeEngine.ts (AXIS_CONVENTION).
 */
export const ALGO = {
  "id": "algo-y-perm",
  "name": "Y-Perm",
  "englishName": "Y permutation",
  "notation": "F R U' R' U' R U R' F' R U R' U' R' F R F'",
  "setupMoves": "F R' F' R U R U' R' F R U' R' U R U R' F'",
  "check": {
    "kind": "preservesOll"
  },
  "order": 2,
  "moves": 17,
  "tEnd": 26.2,
  "tip": "Bắt đầu bằng F, giữ nhịp R–U; kiên nhẫn luyện từng cụm.",
  "captions": [
    "Mặt trước xoay thuận — hàng trên sang phải",
    "Mặt phải xoay thuận — cột trước đi lên",
    "Mặt trên xoay ngược — hàng trước sang phải",
    "Mặt phải xoay ngược — cột trước đi xuống",
    "Mặt trên xoay ngược — hàng trước sang phải",
    "Mặt phải xoay thuận — cột trước đi lên",
    "Mặt trên xoay thuận — hàng trước sang trái",
    "Mặt phải xoay ngược — cột trước đi xuống",
    "Mặt trước xoay ngược — hàng trên sang trái",
    "Mặt phải xoay thuận — cột trước đi lên",
    "Mặt trên xoay thuận — hàng trước sang trái",
    "Mặt phải xoay ngược — cột trước đi xuống",
    "Mặt trên xoay ngược — hàng trước sang phải",
    "Mặt phải xoay ngược — cột trước đi xuống",
    "Mặt trước xoay thuận — hàng trên sang phải",
    "Mặt phải xoay thuận — cột trước đi lên",
    "Mặt trước xoay ngược — hàng trên sang trái"
  ]
};
