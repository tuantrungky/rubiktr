/**
 * algo-config.js — SINH TỰ ĐỘNG bởi tools/batch-videos.mjs. KHÔNG SỬA TAY.
 * Nguồn: shared/curriculum.ts (ALGORITHMS) + shared/cubeEngine.ts (AXIS_CONVENTION).
 */
export const ALGO = {
  "id": "algo-final-corners",
  "name": "Xoay góc cuối R' D' R D",
  "englishName": "Corner twist",
  "notation": "R' D' R D",
  "setupMoves": "R' D' R D",
  "check": {
    "kind": "order",
    "value": 6
  },
  "order": 6,
  "moves": 4,
  "tEnd": 8,
  "tip": "Chỉ xoay R và D, tuyệt đối không xoay cả khối; U để đổi góc.",
  "captions": [
    "Mặt phải xoay ngược — cột trước đi xuống",
    "Mặt dưới xoay ngược — hàng trước sang trái",
    "Mặt phải xoay thuận — cột trước đi lên",
    "Mặt dưới xoay thuận — hàng trước sang phải"
  ]
};
