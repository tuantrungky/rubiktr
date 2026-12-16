# F2 rework: animation xoay từng trục U/F/L/R/D/B + panel demo

Workdir: /home/tpine/Documents/13-12-2026/rubik-trainer
Stack: React 19 + TypeScript + Vite, three ^0.187.0. UI copy tiếng Việt, WCAG.

## Bối cảnh (đã kiểm chứng)
- shared/cubeEngine.ts AXIS_CONVENTION (dòng ~166-199) là nguồn sự thật: mỗi mặt U/D/L/R/F/B có axis (x/y/z), layerAxis, min/max, angleRad riêng; cả M/E/S (lát giữa) và x/y/z (xoay cả khối).
- src/cube3d/CubeSceneController.ts: animateMove() dùng pivotGroup + attach layer + tweenRotation theo spec.axis/angleRad (380ms, easeInOutCubic), queueTail tuần tự, snap về lưới, highlightLayer hiện CHỈ bật khi reducedMotion. OrbitControls đã có (giữ nguyên, không phá).

## Việc cần làm
1. **Highlight lớp đang quay ở chế độ thường**: trong animateMove, gọi highlightLayer(layer) NGAY KHI bắt đầu tween (cả nhánh reducedMotion lẫn thường) để người dùng thấy rõ lớp nào đang xoay; clearHighlight phải chạy khi tween xong/thất bại/dispose (kiểm tra mọi đường thoát: reducedMotion return sớm, generation đổi, cancelActiveTween, dispose). Không để sticker kẹt trắng.
2. **Thêm panel demo trục** trong src/App.tsx (gần Cube3DView, dạng hàng nút như FacePad): 6 nút U, F, L, R, D, B (đúng thứ tự này) + tuỳ chọn đảo chiều (nút chuyển đổi "↺ / ↻" hoặc checkbox "Xoay ngược"). Bấm nút -> gọi applyMove tương ứng ('U', "U'", 'F', ...). Nút có aria-label tiếng Việt mô tả trục + chiều (vd "Xoay mặt trên U theo chiều kim đồng hồ nhìn từ trên"). Disabled khi đang animation (busy) — tái dùng state sẵn có nếu có, không thêm state trùng.
3. **Giữ nguyên**: AXIS_CONVENTION, công thức góc, queue, OrbitControls, setCubeState/reset. KHÔNG đổi quy ước trục. Nếu phát hiện lệch giữa AXIS_CONVENTION và three.js (axis/angleRad) thì DỪNG và báo cáo, không tự sửa engine.
4. **Easing**: giữ easeInOutCubic; nếu thấy 380ms quá nhanh để nhìn rõ lớp thì giảm tốc mặc định (MOVE_DURATION_MS) xuống 520ms và giải thích trong summary (1 dòng).

## Kiểm chứng bắt buộc
- npx tsc --noEmit sạch; eslint các file sửa sạch.
- npm run verify: typecheck, lint, unit, integration, check:storage, build, E2E, verify:p1p2 đều xanh. Nếu E2E vỡ vì UI đổi, sửa app/test cho khớp đúng nghĩa (không nới lỏng assert).
- Thêm/chỉnh test nếu cần cho panel demo (mặc định tin vào verify hiện có nếu đã cover).

## Giới hạn
- Chỉ sửa: src/cube3d/CubeSceneController.ts, src/App.tsx (+ CSS liên quan nếu cần, component mới src/components/AxisDemoPanel.tsx nếu tách cho sạch). SAQ sẽ verify sau — không sửa tests/ hay docs/.
- Timeout tổng ~8 phút. Báo cáo cuối: file đã sửa, highlight chạy ở nhánh nào, kết quả verify THẬT (số test pass), mọi điểm lệch phát hiện.
