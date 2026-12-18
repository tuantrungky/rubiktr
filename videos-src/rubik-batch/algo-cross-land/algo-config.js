/**
 * algo-config.js — SINH TỰ ĐỘNG bởi tools/batch-videos.mjs. KHÔNG SỬA TAY.
 * Nguồn: shared/curriculum.ts (ALGORITHMS) + shared/cubeEngine.ts (AXIS_CONVENTION).
 */
export const ALGO = {
  "id": "algo-cross-land",
  "name": "Hạ cánh chữ thập bằng bước 180°",
  "englishName": "Cross landing",
  "notation": "F2 R2 B2 L2",
  "setupMoves": "L2 B2 R2 F2",
  "check": {
    "kind": "whiteCross"
  },
  "order": 6,
  "moves": 4,
  "tEnd": 8,
  "tip": "Dùng hai ngón đẩy liên tiếp cho mỗi bước 180°, giữ nhịp đều.",
  "captions": [
    "Mặt trước xoay 180° — hàng trên lật nửa vòng",
    "Mặt phải xoay 180° — cột trước lật nửa vòng",
    "Mặt sau xoay 180° — hàng trên lật nửa vòng",
    "Mặt trái xoay 180° — cột trước lật nửa vòng"
  ]
};
