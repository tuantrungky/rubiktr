# Vòng tranh luận 1 — agy phản biện saq
_Ngày: 2026-12-13. Nguồn: agy CLI (proc_95659174b0cf)_

Dưới đây là phản biện của **agy** đối với [02-saq-review-qa-edge-cases.md](file:///home/tpine/Documents/13-12-2026/rubik-trainer/docs/DISCUSSIONS/02-saq-review-qa-edge-cases.md), đối chiếu trực tiếp với mã nguồn thật và [01-agy-review-ux-ui-logic.md](file:///home/tpine/Documents/13-12-2026/rubik-trainer/docs/DISCUSSIONS/01-agy-review-ux-ui-logic.md).

---

## 1. Phản biện từng phát hiện của `saq`

### 1.1. Kịch bản E2E còn thiếu ([app.spec.ts](file:///home/tpine/Documents/13-12-2026/rubik-trainer/tests/e2e/app.spec.ts))

1. **Luồng "Luyện thuật toán" từng bước + reload khôi phục tiến độ** — **ĐỒNG MỘT PHẦN**  
   Đúng là chưa có E2E cho `Bước tiếp`, `loadAlgorithm`, `handleFaceMove`. Tuy nhiên, assert *"reload khôi phục tiến độ"* sẽ **fail ngay trên code hiện tại**: [App.tsx](file:///home/tpine/Documents/13-12-2026/rubik-trainer/src/App.tsx#L253-L257) chỉ gọi `putProgress`, **không bao giờ gọi `getProgress`**, và `navigate('practice')` còn reset `stepIndex = 0` ([App.tsx](file:///home/tpine/Documents/13-12-2026/rubik-trainer/src/App.tsx#L303)). Phải sửa app đọc tiến độ trước rồi mới viết E2E.
2. **Xử lý penalty DNF / +2 qua `PATCH /api/attempts/:id`** — **ĐỒNG MỘT PHẦN**  
   Cần E2E cho `+2`/`DNF`, nhưng `saq` nhầm 3 điểm so với code thật: (a) `PATCH /api/attempts/:id` **chưa tồn tại** — [routes.ts](file:///home/tpine/Documents/13-12-2026/rubik-trainer/server/routes.ts#L238-L261) chỉ có `GET/POST /api/solves`; (b) chọn `+2`/`DNF` hiện ở `result-card` trước khi lưu, [HistoryPage.tsx](file:///home/tpine/Documents/13-12-2026/rubik-trainer/src/pages/HistoryPage.tsx#L87-L100) chưa cho sửa; (c) `formatTimeMs` ([stats.ts](file:///home/tpine/Documents/13-12-2026/rubik-trainer/shared/stats.ts#L173-L182)) không trả `"+2s"` mà trả thời gian đã cộng 2s hoặc `"DNF"` (nhãn `"+2 giây"` ở `STATUS_LABEL`).
3. **Bền vững sau reload (`animation_speed`, `sound_enabled`, lượt giải)** — **KHÔNG ĐỒNG Ý** (phần cài đặt) / **ĐỒNG MỘT PHẦN** (phần lượt giải)  
   Nhận định *"test chỉ kiểm tra trong cùng phiên"* là **sai**: [app.spec.ts](file:///home/tpine/Documents/13-12-2026/rubik-trainer/tests/e2e/app.spec.ts#L116-L152) đã test bật `sound_enabled`, đổi `animation_speed = 2`, gọi `page.reload()` và assert lại `aria-pressed="true"`. Phần thiếu thực sự chỉ là reload kiểm tra lịch sử lượt giải & stats.
4. **Mobile 375px + cảm ứng (`MOBILE_SCREENSHOT` chưa dùng)** — **ĐỒNG MỘT PHẦN**  
   Sai phần khai báo thừa: `MOBILE_SCREENSHOT` **đã được dùng** ở [app.spec.ts](file:///home/tpine/Documents/13-12-2026/rubik-trainer/tests/e2e/app.spec.ts#L187-L230), và test đó đã kiểm tra không tràn ngang (`scrollWidth <= innerWidth`) + nút cao `>= 44px`. Đúng là còn thiếu test thao tác **touch thật** (giữ timer, xoay khối không kéo cuộn trang).
5. **App lỗi / mất mạng (mock `/api/solves` trả 500)** — **ĐỒNG Ý**  
   Chưa có E2E nào giả lập lỗi mạng/500; rất cần để khóa regression cho luồng giữ `pendingResult` và bật trạng thái offline.

### 1.2. Edge case chưa xử lý

6. **Race condition trong `saveSolve`** ([App.tsx](file:///home/tpine/Documents/13-12-2026/rubik-trainer/src/App.tsx#L268-L296)) — **ĐỒNG Ý**  
   Đúng là guard `savingSolve` bỏ qua âm thầm lệnh gọi sau. Thực tế còn nặng hơn: vì `savingSolve` là React state bất đồng bộ, double-click hoặc bấm `Lưu` + `Space` cùng tick sẽ gửi **2 `POST /api/solves` trùng nhau**, và nếu lượt 2 dừng trước khi request lượt 1 xong, `setPendingResult(null)` (L280) sẽ **xóa mất kết quả lượt 2**.
7. **Mất lượt khi điều hướng (`navigate`)** ([App.tsx](file:///home/tpine/Documents/13-12-2026/rubik-trainer/src/App.tsx#L298-L315)) — **ĐỒNG Ý**  
   `saveSolve('ok').finally(proceed)` luôn chuyển trang kể cả khi lưu lỗi, làm mất cả kết quả lẫn `saveMessage` (chỉ render ở trang `practice`, L590). Với `busyRef`, nút nav có `disabled={busy}` nên không hẳn "đơ không dấu hiệu", nhưng bị khóa 7.6–15.2s khi scramble là quá lâu.
8. **Không giới hạn thời gian (`handleTimerStop`)** ([App.tsx](file:///home/tpine/Documents/13-12-2026/rubik-trainer/src/App.tsx#L322)) — **ĐỒNG MỘT PHẦN**  
   Server đã chặn trên `24h` ([routes.ts](file:///home/tpine/Documents/13-12-2026/rubik-trainer/server/routes.ts#L13)), nhưng 24h vẫn quá lớn làm nhiễu Ao5/Ao12. Tuy nhiên không nên âm thầm cap 10 phút mà nên **hỏi xác nhận / cho chọn DNF hoặc Bỏ lượt** khi `>10 phút`; đồng thời `saq` bỏ sót chiều chặn dưới (`<150ms` chạm nhầm thành `1ms` phá kỷ lục `Best`).
9. **`formatTimeMs` lỗi `NaN` và `"1:60.00"`** ([stats.ts](file:///home/tpine/Documents/13-12-2026/rubik-trainer/shared/stats.ts#L173-L182)) — **ĐỒNG MỘT PHẦN**  
   Đúng 2 lỗi bản chất, nhưng **sai mốc biên**: lỗi `"60.00"`/`"1:60.00"` xảy ra ngay ở **`59.995ms` và `119.995ms`** (1–2 phút, cực dễ gặp), không phải `3.599.995,5ms` (~1 giờ). Cách sửa chuẩn là làm tròn về centiseconds trước khi chia `6000`.
10. **Hold timer kẹt trạng thái (`TimerDisplay`)** ([TimerDisplay.tsx](file:///home/tpine/Documents/13-12-2026/rubik-trainer/src/components/TimerDisplay.tsx#L65-L120)) — **ĐỒNG Ý**  
    Chính xác cả 3 lỗi: thiếu `setPointerCapture`, thiếu xử lý `blur`/mất focus, thiếu reset khi `disabled` đổi giữa chừng. Cần thêm lỗi nặng hơn: khi đang chạy (`running`), `disabled={busy}` khóa luôn nút dừng Timer!

### 1.3. Ba câu hướng dẫn in-app

11. **3 câu hướng dẫn dưới heading trang đầu** — **ĐỒNG MỘT PHẦN**  
    Ý tưởng gọn, lưu cờ qua `PUT /api/state` là tốt. Nhưng đặt ở `home` lại hướng dẫn thao tác khối 3D và Timer (vốn không có ở `home`) là sai ngữ cảnh; câu 3 ghi `"OK"` lệch nút `"Lưu"` ([App.tsx](file:///home/tpine/Documents/13-12-2026/rubik-trainer/src/App.tsx#L568)), lại nhắc `+2`/`DNF` mà không giải thích cho trẻ 8 tuổi; không nên dùng `aria-live="polite"` cho nội dung tĩnh khi load trang.

---

## 2. Những vấn đề quan trọng `saq` BỎ SÓT

1. **Lỗi đồ họa 3D blocker:** `CORE_SIZE = 2.6` ([constants.ts](file:///home/tpine/Documents/13-12-2026/rubik-trainer/src/cube3d/constants.ts#L21-L27)) có bán kính góc `1.838 > 1.47`, làm 4 góc lõi đen **đâm xuyên mặt Rubik** mỗi lần xoay 45° (trái SPEC `1.9`).
2. **Trải nghiệm sản phẩm cho trẻ 8–14 tuổi chưa đạt:** Trang chủ & Chơi tự do tràn ngập copy lập trình (`"Phase 2"`, `"Three.js"`, `shared/cubeEngine.ts`, `"chạy npm start"`); giáo trình 16 bài ([curriculum.ts](file:///home/tpine/Documents/13-12-2026/rubik-trainer/shared/curriculum.ts)) và từ điển ([glossary.ts](file:///home/tpine/Documents/13-12-2026/rubik-trainer/shared/glossary.ts)) đã viết sẵn nhưng bị bỏ rơi, không có nhãn mặt `U/D/L/R/F/B`.
3. **Trộn lẫn luồng Practice & Timer + thiếu Hủy/Sửa/Xóa lượt:** Bấm Timer lúc tập công thức 4 bước lưu `R U R' U'` làm scramble vào chung bảng `solves`, phá hỏng Ao5/Ao12; không có nút `Bỏ lượt`, không có `PATCH/DELETE /api/solves/:id`.
4. **WCAG AA & Accessibility hỏng nặng:** `.step-dot.done` chỉ **2.54:1**, `--text-secondary` trên `#f3f4f6` chỉ **4.12:1**; `Space` chỉ chạy khi nút Timer có focus, `Enter` không chạy, thiếu chế độ chạm 1 lần (`timer_hold_mode`); thiếu `@media (prefers-reduced-motion: reduce)` và lỗi `reducedMotion` trong [CubeSceneController.ts](file:///home/tpine/Documents/13-12-2026/rubik-trainer/src/cube3d/CubeSceneController.ts#L340-L360) làm sticker kẹt sáng trắng vĩnh viễn.
5. **Mobile 390px & CSS xung đột:** Header + viewport ~620px đẩy toàn bộ nút xoay/bước xuống dưới fold; CSS chết dòng 1–156 của [layout.css](file:///home/tpine/Documents/13-12-2026/rubik-trainer/src/styles/layout.css#L151-L156) làm lệch Timer và `.header-actions` (L357) ghi đè media query mobile (L316).
6. **Toàn vẹn dữ liệu & WCA Stats:** `≥2 DNF` hiện `—` thay vì `DNF`; 1 DNF làm `Mean` mất vĩnh viễn; SQLite thiếu `CHECK (time_ms > 0)` có thể làm sập 500 `GET /api/stats`; `fetch` không timeout; thiếu đồng bộ đa tab, không phát hiện offline giữa chừng, `PUT /api/state` thiếu whitelist key.

---

## 3. Phương án tối ưu (thứ tự thực hiện, gom trùng lặp)

**P0 — Chặn lỗi nghiêm trọng & mất dữ liệu (làm trước):**
1. `src/cube3d/constants.ts`: Giảm `CORE_SIZE` từ `2.6` xuống `1.9` (hoặc dùng `SphereGeometry(1.35)`) để lõi không xuyên mặt khi xoay.
2. `src/components/TimerDisplay.tsx` + `src/App.tsx`: Thêm `setPointerCapture`, `touch-action: none`, reset khi `blur`/`disabled`, lắng nghe `Space`/`Escape` toàn cục, và cấm khóa nút dừng khi đang chạy `[gom 01#11,#19 + 02#2.5]`.
3. `src/App.tsx` + `server/db.ts` + `server/routes.ts`: Gắn `clientId` + `savingIdRef` + cột `client_id UNIQUE`, chỉ xóa đúng `pendingResult` vừa lưu, giữ nguyên trang nếu `navigate` lưu lỗi, thêm nút **Bỏ lượt** `[gom 01#4,#22,#24 + 02#2.1,#2.2]`.
4. `shared/stats.ts` + `server/db.ts`: Sửa `formatTimeMs` kiểm tra `Number.isFinite` & làm tròn centiseconds chống `60.00`/`1:60.00`; phân biệt `DNF` vs `—` ở Ao5/Ao12, dùng `computeMeanOfValid`, thêm `CHECK (time_ms > 0)` `[gom 01#12,#13,#14 + 02#2.4]`.
5. `src/styles/global.css` + `src/styles/components.css`: Sửa tương phản `.step-dot.done` (`#047857`), `--text-secondary` (`#4b5563`), bỏ `opacity: 0.55`, đổi `--primary-color` sang xanh dương `#2563EB`, thêm `@media (prefers-reduced-motion: reduce)`.

**P1 — API, UX cho trẻ em, Mobile & Đồng bộ:**
6. `server/db.ts` + `server/routes.ts` + `src/api.ts`: Thêm `PATCH /api/solves/:id` & `DELETE /api/solves/:id`, validate `scramble` bằng `isValidNotation`, whitelist key `PUT /api/state`, thêm `AbortSignal.timeout(8000)` và báo offline tập trung `[gom 01#4,#14,#23,#24 + 02#1.2]`.
7. `src/App.tsx` + `src/pages/HistoryPage.tsx`: Tách **Luyện công thức** (nối 16 bài `curriculum.ts`, khôi phục `getProgress`, `GlossaryPopover`, Play/Pause, Lùi bước, `resetView`, nhãn mặt 3D) khỏi **Bấm giờ 3x3** (cảnh báo lượt `<150ms` / `>10 phút`, sửa `+2`/`DNF` & xóa lượt ở Lịch sử) `[gom 01#2,#3,#4,#5,#24 + 02#1.1,#1.2,#2.3]`.
8. `src/App.tsx` + `src/api.ts`: Thay 100% copy dev bằng tiếng Việt thân thiện trẻ em; thêm thẻ hướng dẫn ngữ cảnh 3 bước (đúng tên nút, ẩn 1 lần qua `PUT /api/state` với key whitelist) `[gom 01#1 + 02#3]`.
9. `src/cube3d/CubeSceneController.ts` + `src/App.tsx`: Sửa leak `emissive`/timeout khi `reducedMotion = true`; áp scramble tức thì hoặc cho hủy; gọi `setScramble('')` trong `seekStep`; đồng bộ đa tab qua `BroadcastChannel` + hàng đợi `PUT /api/state`.
10. `src/styles/layout.css` + `src/styles/components.css` + `src/pages/HistoryPage.tsx`: Xóa CSS chết dòng 1–156, sửa thứ tự media query mobile-first, thêm Bottom Nav `<768px`, hạ viewport mobile còn `clamp(220px, 36vh, 300px)`, chuyển bảng Lịch sử sang dạng card `<640px`.

**P2 — Hoàn thiện & kiểm thử E2E hồi quy:**
11. `shared/types.ts` + `shared/cubeEngine.ts` + `src/components/AlgorithmScrambleBar.tsx` + `src/components/CubeViewport.tsx`: Hợp nhất type API, chặn `applyMove` nhiều token, sửa ARIA `role="listitem"`, thêm fallback mất WebGL và cảnh báo `beforeunload`.
12. `tests/e2e/app.spec.ts` + unit tests: Bổ sung E2E luyện từng bước + reload khôi phục `getProgress`, sửa penalty `+2`/`DNF` & xóa lượt, reload lịch sử, touch 375px (timer + xoay khối), mock 500/offline `[gom 02#1.1–1.5]`.
EXIT:0

---

# Vòng tranh luận 1 — saq phản biện agy
_Nguồn: strata direct API (persona saq)_

## 1. Phản biện P0/P1 của agy

**#1 Copy dev cho trẻ — MỘT PHẦN.** Đồng ý là lỗi sản phẩm thật, nhưng xếp P0 blocker kỹ thuật là sai bản chất: nó không làm mất dữ liệu, không crash, và "viết lại 100% copy" là epic content cần người duyệt nội dung, không phải 1 commit. Đưa vào P1 kèm checklist "0 string tiếng Anh/kỹ thuật trong UI".

**#6 CORE_SIZE — MỘT PHẦN (không đồng ý số liệu).** agy tính bán kính góc chéo `1.3×√2 = 1.838` — đó là đường chéo **mặt**, góc khối phải là `1.3×√3 = 2.25`. Kết luận "xuyên qua" có thể đúng nhưng cần **pixel test** trước khi đổi constant: hạ xuống 1.9 có thể tạo khe hở nhìn thấy lõi giữa các cubie. Verify bằng screenshot diff ở góc xoay 45°, không sửa bằng trực giác.

**#11 Timer lock — ĐỒNG Ý, đây là P0 thật.** Repro 100%: chạy Timer → bấm "Tráo khối" → nút dừng disabled 7–15s. Trẻ chắc chắn gặp. Pointer capture cũng đúng, test được bằng Playwright touch emulation.

**#22 Race POST /api/solves — ĐỒNG Ý, nhưng xếp hạng chưa đúng trọng tâm.** Double-click là phụ; kịch bản `setPendingResult(null)` xóa lượt 2 mới là mất dữ liệu không khôi phục được. Đây phải là **fix #1** vì mọi lỗi UI khác đều có thể làm lại, dữ liệu mất thì không.

**#18 WCAG — ĐỒNG Ý về nguyên tắc, KHÔNG ĐỒNG Ý về việc tin số liệu.** Phải đo lại bằng axe-core/`wcag-contrast` trong CI, không hardcode số vào báo cáo. Nếu CI green thì hạ xuống P2.

**#2, #3, #4, #7 — ĐỒNG Ý P1.** Đặc biệt #4 (không có nút Bỏ lượt) và #7 (mobile 390px) là hai thứ trẻ gặp **ngay phút đầu tiên**. Nhưng #7 cần mở rộng: Android phổ thông ở VN là **360px**, không phải 390px.

**#13, #14, #15, #16, #23, #24 —