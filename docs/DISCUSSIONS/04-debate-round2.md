# Vòng tranh luận 2 — CHỐT 3 điểm bất đồng
_Ngày: 2026-12-13. Nguồn: agy CLI (proc_9832c04df260) + strata direct API (saq)_

## agy chốt

### Chốt 3 điểm bất đồng (Vòng 2 — `agy`)

#### (A) Copy dev cho trẻ (`Phase 2`, `Three.js`...) — P0 hay P1?
**Chốt: `saq` đúng về mức độ ưu tiên (P1), nhưng sai về quy mô.**
- Đồng ý hạ xuống **đầu P1**: copy xấu không gây mất dữ liệu hay crash nên không chặn các fix P0 (`saveSolve` race, khóa Timer, lỗi lõi 3D).
- Tuy nhiên đây **không phải epic content**: toàn bộ copy dev chỉ gói gọn trong ~50 dòng ở 2 file ([App.tsx](file:///home/tpine/Documents/13-12-2026/rubik-trainer/src/App.tsx#L411-L467), [App.tsx](file:///home/tpine/Documents/13-12-2026/rubik-trainer/src/App.tsx#L626-L662), [api.ts](file:///home/tpine/Documents/13-12-2026/rubik-trainer/src/api.ts#L116)). Sửa gọn trong **1 commit**, kèm E2E assert `0` chuỗi kỹ thuật.

#### (B) `CORE_SIZE = 2.6` — `1.3×√2` hay `1.3×√3`?
**Chốt số liệu: `agy` đúng công thức xuyên mặt (`1.3×√2 = 1.8385`); `saq` đúng cảnh báo khe hở và yêu cầu pixel test.**
- Đối chiếu [constants.ts](file:///home/tpine/Documents/13-12-2026/rubik-trainer/src/cube3d/constants.ts#L21-L27) và [CubeSceneController.ts](file:///home/tpine/Documents/13-12-2026/rubik-trainer/src/cube3d/CubeSceneController.ts#L196-L218): mặt nhựa ngoài của khối ở `1 + 0.94/2 = 1.47` (sticker `1.476`), lát xoay ngoài bắt đầu từ `0.53`. Lõi `BoxGeometry(2.6, 2.6, 2.6)` **đứng yên** trong `cubeRoot`, còn lớp cubie xoay quanh **1 trục duy nhất** (`pivotGroup.rotation[axis]`, [L380](file:///home/tpine/Documents/13-12-2026/rubik-trainer/src/cube3d/CubeSceneController.ts#L380)).
- Khi xoay 45° quanh X, `x = 1.3` không đổi (nằm trong `[0.53, 1.47]`), chỉ mặt phẳng YZ xoay ⇒ bán kính đâm qua mặt bên là **`1.3×√2 = 1.8385`**, lòi **`0.3625` đơn vị** xuyên 4 sticker cạnh.
- Con số `1.3×√3 = 2.252` của `saq` là khoảng cách từ tâm `(0,0,0)` tới đỉnh 3D `(1.3, 1.3, 1.3)` — so với mặt phẳng `1.47` là lệch chiều (đỉnh khối 3×3 cách tâm tới `1.47×√3 = 2.546 > 2.252`).
- **Điểm `saq` rất đúng:** nếu chỉ hạ `BoxGeometry` xuống `1.9` (`0.95×√2 = 1.344 < 1.47`), dọc rãnh cubie `x = 0.50` lõi chỉ che tới `|y| = 0.95`, hở khoảng `0.95→1.47` khi nhìn thẳng.
- **Giải pháp chốt:** đổi sang **`SphereGeometry(1.42, 24, 16)`** — bất biến mọi góc xoay (`1.42 < 1.47`, không bao giờ xuyên) và che rãnh tại `x = 0.50` tới `√(1.42² - 0.50²) = 1.33` (kín hơn `Box(2.6)` hiện tại `1.30`). Verify bằng Playwright pixel/screenshot ở 0° và 45°.

#### (C) WCAG — số tay vs axe-core/CI
**Chốt: `saq` đúng hoàn toàn về cách verify, nhưng vẫn giữ mức ưu tiên cao vì lỗi fail thật.**
- Kiểm tra lại token trong [global.css](file:///home/tpine/Documents/13-12-2026/rubik-trainer/src/styles/global.css#L3-L11) và [components.css](file:///home/tpine/Documents/13-12-2026/rubik-trainer/src/styles/components.css#L264-L315) bằng Node theo công thức WCAG 2.1:
  - `.step-dot.done` (`#fff` trên `#10b981`): **2.54:1** (fail).
  - `--text-secondary` (`#6b7280`) trên `#f3f4f6`: thực tế **4.39:1** (vẫn fail 4.5:1, nhưng `agy` tính tay nhầm thành `4.12:1` — tự chứng minh không được tin số tay).
  - `.move-chip.done` (`opacity: 0.55` trên `#fff`): **3.52:1** (fail).
- **Cách verify chốt:** cài `@axe-core/playwright` (devDependency), chạy quét `wcag2aa` trên cả 4 route (light + dark mode) trong CI; cổng merge yêu cầu `0` lỗi `color-contrast`.

---

### Thứ tự fix chốt cuối cùng (10 bước)

1. [App.tsx](file:///home/tpine/Documents/13-12-2026/rubik-trainer/src/App.tsx) + [db.ts](file:///home/tpine/Documents/13-12-2026/rubik-trainer/server/db.ts) + [routes.ts](file:///home/tpine/Documents/13-12-2026/rubik-trainer/server/routes.ts) — **(P0 #1)** Chống race `saveSolve` bằng `clientId` + `savingIdRef` + `client_id UNIQUE`, chỉ xóa đúng `pendingResult` vừa lưu, giữ nguyên trang khi `navigate` lưu lỗi, thêm nút **Bỏ lượt**. _Verify:_ integration test gửi trùng `clientId` + E2E dừng lượt 2 khi lượt 1 đang lưu & mock 500 không mất kết quả.
2. [TimerDisplay.tsx](file:///home/tpine/Documents/13-12-2026/rubik-trainer/src/components/TimerDisplay.tsx) + [App.tsx](file:///home/tpine/Documents/13-12-2026/rubik-trainer/src/App.tsx) — **(P0)** Không khóa nút dừng khi Timer đang chạy (khóa nút xoay khối), thêm `setPointerCapture`, `touch-action: none`, reset khi `blur`/`disabled`, lắng nghe `Space`/`Escape` toàn cục. _Verify:_ E2E bấm `Tráo khối` lúc Timer chạy (bị khóa) + Playwright touch trượt khỏi nút không kẹt.
3. [constants.ts](file:///home/tpine/Documents/13-12-2026/rubik-trainer/src/cube3d/constants.ts) + [CubeSceneController.ts](file:///home/tpine/Documents/13-12-2026/rubik-trainer/src/cube3d/CubeSceneController.ts) — **(P0)** Đổi lõi sang `SphereGeometry(1.42, 24, 16)` và sửa leak `emissive`/timeout khi `reducedMotion`. _Verify:_ Playwright canvas screenshot 45° (không xuyên sticker) & 0° nhìn thẳng (không hở rãnh) + unit test `reducedMotion`.
4. [stats.ts](file:///home/tpine/Documents/13-12-2026/rubik-trainer/shared/stats.ts) + [db.ts](file:///home/tpine/Documents/13-12-2026/rubik-trainer/server/db.ts) + [routes.ts](file:///home/tpine/Documents/13-12-2026/rubik-trainer/server/routes.ts) — **(P0)** Fix `formatTimeMs` chống `NaN`/`60.00`/`1:60.00`; tách `DNF` vs `—`, dùng `computeMeanOfValid`; thêm `CHECK (time_ms > 0)` & `isValidNotation(scramble)`. _Verify:_ `npm run test:unit` mốc `59996`, `119996`, `NaN`, `≥2 DNF` + integration test `timeMs <= 0` trả 400.
5. [global.css](file:///home/tpine/Documents/13-12-2026/rubik-trainer/src/styles/global.css) + [components.css](file:///home/tpine/Documents/13-12-2026/rubik-trainer/src/styles/components.css) — **(P0)** Sửa màu `.step-dot.done` (`#047857`), `--text-secondary` (`#4b5563`), bỏ `opacity: 0.55` ở `.move-chip.done`, thêm `@media (prefers-reduced-motion: reduce)`. _Verify:_ Playwright `@axe-core/playwright` (`wcag2aa`) trên 4 route light/dark đạt `0` lỗi `color-contrast`.
6. [App.tsx](file:///home/tpine/Documents/13-12-2026/rubik-trainer/src/App.tsx) + [api.ts](file:///home/tpine/Documents/13-12-2026/rubik-trainer/src/api.ts) — **(P1)** Thay toàn bộ copy dev bằng tiếng Việt cho trẻ 8–14 tuổi, thêm thẻ hướng dẫn 3 bước ngữ cảnh lưu `PUT /api/state` (whitelist key, timeout 8s, báo offline tập trung). _Verify:_ E2E regex `0` chuỗi kỹ thuật + test ẩn hướng dẫn qua `reload` + mock 500.
7. [db.ts](file:///home/tpine/Documents/13-12-2026/rubik-trainer/server/db.ts) + [routes.ts](file:///home/tpine/Documents/13-12-2026/rubik-trainer/server/routes.ts) + [HistoryPage.tsx](file:///home/tpine/Documents/13-12-2026/rubik-trainer/src/pages/HistoryPage.tsx) — **(P1)** Thêm `PATCH/DELETE /api/solves/:id`, cho sửa `+2`/`DNF` và xóa lượt ở Lịch sử, cảnh báo lượt `<150ms` hoặc `>10 phút`. _Verify:_ integration test `PATCH/DELETE` + E2E sửa/xóa rồi `reload` kiểm tra stats.
8. [App.tsx](file:///home/tpine/Documents/13-12-2026/rubik-trainer/src/App.tsx) — **(P1)** Tách **Luyện công thức** (nối 16 bài `curriculum.ts`, gọi `getProgress`, `GlossaryPopover`, nhãn mặt 3D, `resetView`, Play/Pause, Lùi bước) khỏi **Bấm giờ 3×3**; scramble tức thì/hủy được, `seekStep` gọi `setScramble('')`. _Verify:_ E2E học bước + `reload` khôi phục `stepIndex` + bấm giờ chỉ lưu scramble 20 bước.
9. [layout.css](file:///home/tpine/Documents/13-12-2026/rubik-trainer/src/styles/layout.css) + [components.css](file:///home/tpine/Documents/13-12-2026/rubik-trainer/src/styles/components.css) + [HistoryPage.tsx](file:///home/tpine/Documents/13-12-2026/rubik-trainer/src/pages/HistoryPage.tsx) — **(P1)** Xóa CSS chết dòng 1–156, sửa media query mobile-first, thêm Bottom Nav `<768px`, hạ viewport mobile (`clamp(220px, 36vh, 300px)`), lịch sử dạng card `<640px`. _Verify:_ E2E ở **360×800** & **375×812** không tràn ngang, khối 3D + nút chính trong 1 màn, nút `≥44px`.
10. [App.tsx](file:///home/tpine/Documents/13-12-2026/rubik-trainer/src/App.tsx) + [app.spec.ts](file:///home/tpine/Documents/13-12-2026/rubik-trainer/tests/e2e/app.spec.ts) — **(P2)** Đồng bộ đa tab (`BroadcastChannel` + hàng đợi `PUT /api/state`), `beforeunload`, khóa đủ E2E hồi quy (touch 360px, offline/500, reload lịch sử, axe-core, 45° pixel). _Verify:_ `npm run typecheck && npm run lint && npm run test:unit && npm run test:e2e && npm run check:storage` xanh 100%.


---

## saq chốt

## A) Copy dev cho trẻ — **agy đúng một phần, tôi giữ P1 nhưng là "release gate"**

P0 kỹ thuật = mất dữ liệu / crash / không chạy được. Copy dev không thuộc nhóm đó. **Nhưng** agy đúng ở chỗ: đây không phải "epic content chờ người duyệt" mãi mãi — nó **tự động hóa được** (grep regex string Latin trong `src/`, whitelist thuật ngữ WCA: U, R2, F2L…). Có test là có gate, nên không cần tranh P0.
**Chốt: P1-hard, chặn release bản trẻ em, verify bằng CI scan, không bằng cảm tính.**

## B) CORE_SIZE — **agy đúng về KẾT LUẬN, tôi đúng về PHƯƠNG PHÁP; cả hai đều sai công thức**

- `1.3×√2` của agy là đường chéo **mặt** — chỉ hợp khi xoay quanh 1 trục. Nhưng xoay lớp ngoài thì cubie có tâm cách tâm 1.9 theo 2 trục ⇒ bán kính quét thật ≈ `√(1.95² + 0.65²) ≈ 2.06`, **không phải 1.838**.
- `1.3×√3` của tôi cũng sai tương tự: √3 chỉ đúng cho đường chéo khối đầy đủ, không phải bán kính quét khi xoay.
- Quan trọng hơn: **chưa ai xác nhận 1.47 là đơn vị gì** (bán kính? clearance? cạnh?). Số so với số vô nghĩa nếu thiếu reference.

**Chốt: giữ kết luận "xuyên mặt" (agy đúng, đủ để P1), nhưng CẤM sửa constant bằng số tay.** Fix = đo bounding box thực tế của cubie trong scene → so với clearance → rồi mới đặt số.

## C) WCAG — **tôi đúng, chốt quy trình đo**

Số liệu tay không vào báo cáo. Verify:
1. `@axe-core/playwright` chạy trên mọi route + mọi state (modal, DNF, offline) → `violations.length === 0` ở mức `critical/serious`, fail CI.
2. Contrast: đo từ computed style (`wcag-contrast`) trên text thực tế đã render, không đo từ design token.
3. Screenshot diff cho state mà axe không thấy (focus ring, disabled).

**Nếu CI axe xanh → hạ P2. Nếu đỏ → P1.** Số tay chỉ dùng để xếp hàng ưu tiên.

---

## CHỐT thứ tự fix

1. `server/routes.ts` + `App.tsx` — idempotency key cho POST /api/solves, không `setPendingResult(null)` trước ack. **Verify:** Playwright double-click + route abort → assert 1 bản ghi, còn pending.
2. `Timer` — pointer capture + không disable nút dừng khi scramble. **Verify:** Playwright touch, scramble khi đang chạy → assert `enabled`.
3. `cube geometry` — đo bounding box cubie, sửa CORE_SIZE từ số đo. **Verify:** screenshot diff góc 45° + assert bbox