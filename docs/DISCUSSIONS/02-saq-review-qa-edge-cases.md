# 1. Kịch bản E2E còn thiếu (tests/e2e/app.spec.ts)

Test hiện có chỉ phủ: home + WebGL, tráo 20 token, hold-to-start timer + save + stats. Thiếu:

- **Luồng "Luyện thuật toán" từng bước**: bấm "Luyện thuật toán" → chạy từng ход → `stepIndex` tăng → `PUT /api/progress` được gọi → reload thì tiến độ được khôi phục. Không có test nào chạm tới `loadAlgorithm`/`handleFaceMove`.
- **Xử lý penalty DNF / +2**: sau khi lưu lượt, đổi trạng thái qua PATCH `/api/attempts/:id`, kiểm tra `formatTimeMs` hiển thị "DNF"/"+2s" và Ao5/Ao12 cập nhật lại. Đây là thao tác trẻ hay dùng sai.
- **Bền vững sau reload (persistence)**: đổi `animation_speed`, bật/tắt `sound_enabled`, giải 1 lượt → reload trang → kỳ vọng giá trị giữ nguyên. Test hiện tại set speed rồi chỉ kiểm tra `aria-pressed` trong cùng phiên.
- **Mobile 375px + cảm ứng**: biến `MOBILE_SCREENSHOT` đang khai báo mà chưa dùng. Cần test touch (tap-hold timer, kéo xoay khối), không cuộn/trượt trang, nút bấm đủ lớn, không tràn ngang.
- **App lỗi/mất mạng**: mock API `/api/solves` trả 500 → kỳ vọng hiện thông báo thân thiện ("Không lưu được lượt giải") và app không crash, không mất kết quả khi thử lại.

*(Ưu tiên: penalty → reload → mobile, vì 3 cái này ảnh hưởng trực tiếp dữ liệu và trải nghiệm của trẻ.)*

# 2. Edge case chưa xử lý (timer / saveSolve / stats)

- **Race condition trong `saveSolve` (App.tsx ~268)**: guard `if (!pendingResult || savingSolve) return` khiến lời gọi thứ hai bị **bỏ qua âm thầm**. `handleTimerStart` gọi `void saveSolve('ok')` không await → nếu lượt trước đang lưu thì lượt này không được lưu, không có message nào cho trẻ.
- **Mất lượt khi điều hướng (`navigate`, App.tsx ~305)**: `void saveSolve('ok').finally(proceed)` — `saveSolve` đã bắt lỗi nội bộ nên `proceed` **luôn** chạy kể cả khi lưu thất bại; kết quả chưa lưu biến mất, chỉ còn toast. Ngoài ra `if (busyRef.current) return` làm nút bấm "đơ" không phản hồi, trẻ sẽ bấm liên tục.
- **Không giới hạn thời gian (`handleTimerStop`, App.tsx ~325)**: `Math.max(1, Math.round(elapsedMs))` chỉ chặn dưới. Trẻ để đồng hồ chạy qua đêm → bản ghi vài giờ làm nhiễu `computeAo5`/`computeAo12`. Cần cap (vd. 10 phút) hoặc xác nhận.
- **`formatTimeMs` với NaN và làm tròn giây (shared/stats.ts ~172)**: `Math.max(0, Math.round(NaN))` = NaN → trả chuỗi `"NaN"` ra UI. Tương tự ms ≥ 3.599.995,5 → `seconds.toFixed(2)` = `"60.00"` → hiển thị `"1:60.00"`. Cần `Number.isFinite` guard và carry phút.
- **Hold timer kẹt trạng thái (`TimerDisplay.beginHold/releaseHold`, ~65-90)**: không có `setPointerCapture`, nếu thả chuột/ngón tay ra ngoài nút thì `onPointerUp` không fires → kẹt ở `holding`/`ready`, không bao giờ start. Tương tự: mất focus (Alt+Tab, blur) giữa lúc giữ → `holdTimer` vẫn chạy, `keyup` không tới. Cleanup chỉ chạy khi unmount, không chạy khi `disabled` đổi giữa chừng.

# 3. Ba câu hướng dẫn in-app (màn hình đầu)

Nhúng dưới heading, hiển thị 1 lần (lưu cờ vào `PUT /api/state`):

1. **"Nhấn và giữ nút đồng hồ, thả ra để bắt đầu."** (11 từ)
2. **"Chạm vào khối rồi kéo để xoay và nhìn các mặt."** (11 từ)
3. **"Giải xong: chạm đồng hồ để dừng, chọn OK, +2 hoặc DNF."** (12 từ)

Gợi ý thêm: mỗi câu kèm icon (⏱ / 🎲 / ✅) và nút "Tôi hiểu rồi" để ẩn vĩnh viễn; dùng `aria-live="polite"` khi hiện lần đầu.