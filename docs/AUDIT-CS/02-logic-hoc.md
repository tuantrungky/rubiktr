# Audit Logic Học & Trạng thái — Branch `client-side` (`rubik-trainer`)

- **Baseline commit**: `7893b9a` (`fix(client-side): green verify gate on localStorage branch`)
- **Phạm vi**: `shared/curriculum.ts`, `shared/types.ts`, `shared/stats.ts`, `src/api.ts`, `src/App.tsx`, `src/components/FreeSolvePage.tsx`, `src/pages/HistoryPage.tsx`.
- **Phương pháp**: Read-only review + script Node kiểm chứng invariants (quan hệ 2 chiều `algorithmIds ↔ lessonIds`, `halfTurnPending`, `resolveResumeStepIndex`, đếm nội dung curriculum chưa render).

## Tóm tắt số lượng finding

| Severity | Count |
|---|---:|
| **P0** | 2 |
| **P1** | 5 |
| **P2** | 5 |
| **Tổng** | **12** |

---

## P0

### LG-P0-01 — Sai trạng thái khối Rubik khi kết hợp `halfTurnPending` với nút Tiến / `StepNotationBar` / Phát
- **File**: [App.tsx](file:///home/tpine/Documents/13-12-2026/rubik-trainer/src/App.tsx#L566-L576), [App.tsx](file:///home/tpine/Documents/13-12-2026/rubik-trainer/src/App.tsx#L594-L618)
- **Severity**: P0 (lệch trạng thái khối 3D/engine so với hướng dẫn bài học)
- **Mô tả**: Ở chế độ học dẫn đường, khi nước tiếp theo là nước nửa vòng (vd `R2`, `U2`, `F2`, `M2` — tổng cộng **13 bước** trong curriculum có nước `*2`), nếu người dùng bấm nửa nước đầu (vd `R`), `handleFaceMove` xoay `R` và đặt `halfTurnPending = 'R'`. Nhưng `advanceMove()` (được gọi bởi nút **Tiến**, click `StepNotationBar`, hoặc auto-play **Phát**) **không kiểm tra `halfTurnPending`** — nó thực thi trọn `R2` (180°) chồng lên `R` đã xoay → khối thành `R'` (270°) nhưng `moveIndex` vẫn tiến và báo xong bước!
- **Cách tái hiện**:
  1. Vào **Học** → **Bài 1** → **Phần 2** (`R R' U U' F F' L L' D D' B B' R2`).
  2. Tua tới nước cuối (`R2`).
  3. Bấm tile **`R`** trên FacePad (khối quay 90°, `halfTurnPending = 'R'`).
  4. Bấm nút **Tiến** (hoặc nút `R2` trên `StepNotationBar`).
  5. Kết quả: khối bị quay tổng cộng 270° (`R'`), lệch hoàn toàn trạng thái bài học nhưng UI báo **Đã xong ✓**.
- **Đề xuất cụ thể**: Trong `advanceMove()`, nếu `halfTurnPending !== null` và `token.endsWith('2')`, chỉ chạy **nửa còn lại** (`halfTurnPending`) và clear `setHalfTurnPending(null)` trước khi tăng `moveIndex`.

### LG-P0-02 — Rời trang `Bấm giờ` khi còn `pendingResult` âm thầm lưu lượt với `status: 'ok'`
- **File**: [App.tsx](file:///home/tpine/Documents/13-12-2026/rubik-trainer/src/App.tsx#L755-L760)
- **Severity**: P0 (ghi nhận sai kỷ lục cá nhân & thống kê)
- **Mô tả**: Khi có kết quả bấm giờ chưa lưu (`pendingResult !== null`, kể cả lượt bấm nhầm `< 0.15s` đang hiển thị cảnh báo `"có thể bé bấm nhầm"`), việc bấm chuyển sang tab khác gọi thẳng `void saveSolve('ok')` không hỏi xác nhận. Kết quả: lượt bấm nhầm `0.05s` hoặc lượt DNF tự động bị lưu thành lượt hợp lệ `ok`, phá vỡ `bestMs`, `meanMs`, `Ao5`, `Ao12`.
- **Cách tái hiện**:
  1. Mở **Bấm giờ**, nhấn giữ Space ~0.4s, thả ra rồi nhấn dừng ngay (~0.05s).
  2. Card kết quả hiện cảnh báo *"Lượt này ngắn hơn 0,15 giây..."*.
  3. Không bấm Lưu/Bỏ lượt — bấm thẳng tab **Lịch sử**.
  4. Lượt `0.05s` đã tự động được lưu thành `Hợp lệ` (`status: 'ok'`) và ghi đè PB.
- **Đề xuất cụ thể**: Thay auto-save bằng hộp thoại xác nhận (`Lưu hợp lệ / DNF / Bỏ lượt / Ở lại`), hoặc ít nhất không tự lưu `ok` khi `resultWarning(pendingResult.timeMs) !== null`.

---

## P1

### LG-P1-01 — `putProgress()` trong `api.ts` ghi đè lùi `stepIndex` và mất cờ `completed: true` sau reload
- **File**: [api.ts](file:///home/tpine/Documents/13-12-2026/rubik-trainer/src/api.ts#L243-L286), [App.tsx](file:///home/tpine/Documents/13-12-2026/rubik-trainer/src/App.tsx#L884-L904)
- **Severity**: P1 (mất tiến độ học đã lưu)
- **Mô tả**: Ở `App.tsx:890-898`, state cục bộ giữ `Math.max(clamped, prev.stepIndex)` và `prev.completed || completed` (kèm chú thích rằng backend upsert luôn giữ MAX). Tuy nhiên sau migration sang `localStorage`, `putProgress()` ở `api.ts:253-273` **ghi đè thẳng** `stepIndex: input.stepIndex` và `completed: input.completed` vào cả `rubik-trainer-progress_<id>` lẫn `rubik-trainer-progressList`.
- **Cách tái hiện**:
  1. Mở **Bài 1**, bấm tới bước cuối (`Phần 10`) → badge hiện `✓ Đã học`.
  2. Bấm quay lại `Phần 1` → badge trong bộ nhớ vẫn là `✓ Đã học`.
  3. Reload trang (`F5`).
  4. Kết quả: badge tụt về `Phần 1` và mất `completed: true`.
- **Đề xuất cụ thể**: Trong `putProgress()`, áp dụng `stepIndex: Math.max(existing.stepIndex, input.stepIndex)` và `completed: existing.completed || input.completed` (tương đương hành vi SQLite cũ).

### LG-P1-02 — `handleTimerStart` tráo lại scramble mới đúng lúc đồng hồ bắt đầu chạy
- **File**: [App.tsx](file:///home/tpine/Documents/13-12-2026/rubik-trainer/src/App.tsx#L788-L792)
- **Severity**: P1 (phá hỏng luồng luyện tập scramble thật)
- **Mô tả**: Khi bé vào tab **Bấm giờ**, `useEffect` (`App.tsx:485-487`) đã tạo sẵn một scramble 20 bước. Bé nhìn scramble đó để tráo khối thật và inspection. Nhưng khi bé giữ nút đồng hồ và thả ra, `handleTimerStart()` lại gọi `prepareTimerScramble()`, **thay thế scramble bằng một chuỗi hoàn toàn khác** ngay khi đồng hồ bắt đầu đếm! Lượt giải lưu vào Lịch sử cũng lưu scramble mới (không phải scramble bé vừa tráo).
- **Cách tái hiện**:
  1. Vào **Bấm giờ**, ghi nhớ 3 ký tự đầu của scramble (vd `R2 F U'`).
  2. Giữ `Space` 0.4s rồi thả ra để bắt đầu bấm giờ.
  3. Scramble ngay lập tức đổi sang chuỗi mới khác hoàn toàn.
- **Đề xuất cụ thể**: Bỏ `prepareTimerScramble()` khỏi `handleTimerStart()` (chỉ sinh scramble mới khi vào màn lần đầu, bấm **Đặt lại**, hoặc sau khi hoàn tất/bỏ lượt `pendingResult`). Nếu cần đảm bảo có scramble, chỉ gọi khi `!timerScramble`.

### LG-P1-03 — `postSolve()` thiếu validation và `getStats()` âm thầm xoá trắng thống kê khi có 1 bản ghi lỗi
- **File**: [api.ts](file:///home/tpine/Documents/13-12-2026/rubik-trainer/src/api.ts#L170-L200), [api.ts](file:///home/tpine/Documents/13-12-2026/rubik-trainer/src/api.ts#L333-L367), [stats.ts](file:///home/tpine/Documents/13-12-2026/rubik-trainer/shared/stats.ts#L33-L45)
- **Severity**: P1 (mất hiển thị toàn bộ thống kê chỉ vì 1 dòng dữ liệu lỗi)
- **Mô tả**:
  - `postSolve()` không kiểm tra `Number.isFinite(input.timeMs) && input.timeMs > 0` hay `status ∈ {'ok','plus2','dnf'}`.
  - `getStats()` truyền toàn bộ mảng `store.items` vào `computeStats()`. Chỉ cần 1 record trong `localStorage` có `timeMs: 0`, `null`, `NaN` hoặc `status` lạ, `effectiveTimeMs()` ném `RangeError` → `catch` trong `getStats()` trả về `emptyStats()` (`totalSolves: 0`, `bestMs: null`, …) thay vì bỏ qua record hỏng.
- **Cách tái hiện**: Chèn 1 phần tử `{ id: 99, timeMs: 0, status: 'ok', ... }` vào `rubik-trainer-solves` → mọi chỉ số ở tab **Bấm giờ** biến mất về `—` / `0`.
- **Đề xuất cụ thể**: Validate input trong `postSolve()` (từ chối nếu `!Number.isFinite(timeMs) || timeMs <= 0 || !['ok','plus2','dnf'].includes(status)`) và lọc record hợp lệ trước khi truyền vào `computeStats()` trong `getStats()`.

### LG-P1-04 — Dùng trực tiếp `crypto.randomUUID()` không có fallback trên môi trường HTTP LAN
- **File**: [App.tsx](file:///home/tpine/Documents/13-12-2026/rubik-trainer/src/App.tsx#L778), [api.ts](file:///home/tpine/Documents/13-12-2026/rubik-trainer/src/api.ts#L343)
- **Severity**: P1 (crash không dừng/lưu được đồng hồ khi mở qua IP LAN HTTP)
- **Mô tả**: `crypto.randomUUID()` chỉ khả dụng trên **secure contexts** (`https://` hoặc `localhost`/`127.0.0.1`). Khi chạy `vite --host` và mở bằng điện thoại qua `http://192.168.x.x:5173`, gọi `crypto.randomUUID()` ném `TypeError: crypto.randomUUID is not a function`, làm crash `handleTimerStop` và thất bại `postSolve`.
- **Cách tái hiện**: Mở app qua địa chỉ IP mạng LAN HTTP (không HTTPS), bấm giờ và dừng đồng hồ.
- **Đề xuất cụ thể**: Tạo helper `generateClientId()` ưu tiên `globalThis.crypto?.randomUUID?.()`, fallback sang `crypto.getRandomValues` (RFC4122 v4) hoặc `${Date.now()}-${Math.random().toString(16).slice(2)}`.

### LG-P1-05 — Giới hạn lưu 200 lượt làm mất kỷ lục PB và sai tổng số lượt dài hạn
- **File**: [api.ts](file:///home/tpine/Documents/13-12-2026/rubik-trainer/src/api.ts#L358), [api.ts](file:///home/tpine/Documents/13-12-2026/rubik-trainer/src/api.ts#L170-L200)
- **Severity**: P1 (mất dữ liệu thầm lặng)
- **Mô tả**: `postSolve()` cắt mảng `[newSolve, ...store.items].slice(0, 200)` mà không cảnh báo người dùng và không lưu tách summary kỷ lục (`bestMs`, `bestAo5Ms`, `bestAo12Ms`, `lifetimeTotal`). Từ lượt thứ 201 trở đi, lượt cũ nhất bị xoá hẳn → nếu PB từng nằm ở lượt #1, PB của bé tự động biến mất!
- **Cách tái hiện**: Gọi `postSolve` 201 lần với lượt #1 là `5000ms` và 200 lượt sau là `20000ms` → `getStats().bestMs` nhảy từ `5000` lên `20000`, `totalSolves` kẹt ở `200`.
- **Đề xuất cụ thể**: Nâng ngưỡng lưu trữ (vd 2000 lượt gọn nhẹ ~300KB) hoặc tách bản ghi `rubik-trainer-pb` lưu vĩnh viễn + thông báo rõ khi chạm giới hạn lưu trữ kèm tính năng export JSON.

---

## P2

### LG-P2-01 — 3 liên kết hai chiều `algorithmIds ↔ lessonIds` bị thiếu trong curriculum
- **File**: [curriculum.ts](file:///home/tpine/Documents/13-12-2026/rubik-trainer/shared/curriculum.ts#L92), [curriculum.ts](file:///home/tpine/Documents/13-12-2026/rubik-trainer/shared/curriculum.ts#L228), [curriculum.ts](file:///home/tpine/Documents/13-12-2026/rubik-trainer/shared/curriculum.ts#L1352), [curriculum.ts](file:///home/tpine/Documents/13-12-2026/rubik-trainer/shared/curriculum.ts#L1487)
- **Severity**: P2
- **Mô tả**:
  - `inter-4-efficiency` khai báo `algo-right-hand` trong `algorithmIds`, nhưng `algo-right-hand.lessonIds` không chứa `'inter-4-efficiency'`.
  - `adv-1-cfop-overview` khai báo `algo-right-hand` và `algo-sune` trong `algorithmIds`, nhưng cả 2 thuật toán đều thiếu `'adv-1-cfop-overview'` trong `lessonIds`.
- **Cách tái hiện**: Chạy kiểm tra đối chiếu `ALGORITHMS[i].lessonIds` với `LESSONS[j].algorithmIds`.
- **Đề xuất cụ thể**: Bổ sung 3 back-reference còn thiếu (và thêm guard vào `tests/unit/curriculum.test.ts` nếu chưa có).

### LG-P2-02 — `resolveResumeStepIndex()` luôn đẩy lùi 6 bước text-only khi reload
- **File**: [curriculum.ts](file:///home/tpine/Documents/13-12-2026/rubik-trainer/shared/curriculum.ts#L1864-L1878), [App.tsx](file:///home/tpine/Documents/13-12-2026/rubik-trainer/src/App.tsx#L332), [App.tsx](file:///home/tpine/Documents/13-12-2026/rubik-trainer/src/App.tsx#L878)
- **Severity**: P2
- **Mô tả**: Vì `resolveResumeStepIndex` quét ngược tìm bước có move tường minh, người học đang đọc **6 bước text-only** sau đây sẽ luôn bị đưa về bước trước đó khi reload hoặc quay lại bài:
  - `basic-5-step-3` (idx 2 → về idx 1)
  - `basic-6-step-3` (idx 2 → về idx 1)
  - `basic-7-step-3` (idx 2 → về idx 1)
  - `inter-3-step-3` (idx 2 → về idx 1)
  - `inter-5-step-3` (idx 2 → về idx 1)
  - `adv-1-step-2` (idx 1 → về idx 0)
- **Cách tái hiện**: Mở `basic-5-yellow-cross` → chọn **Phần 3: Kiểm tra chữ thập** → reload → mở lại tab **Học**: app quay về **Phần 2**.
- **Đề xuất cụ thể**: Chỉ áp dụng `resolveResumeStepIndex` khi migration/fallback hoặc tôn trọng trực tiếp `stepIndex` đã lưu (đã clamp) khi user chủ động chọn bước đó.

### LG-P2-03 — Phím tắt bàn phím bỏ qua `useFaceMoveQueue`
- **File**: [App.tsx](file:///home/tpine/Documents/13-12-2026/rubik-trainer/src/App.tsx#L637-L668)
- **Severity**: P2
- **Mô tả**: `CubeStage` truyền `onFaceMove={enqueueFaceMove}` (có hàng đợi tối đa 2 nước khi đang animate), nhưng global `onKeyDown` tại dòng 662 kiểm tra `if (busyRef.current) return` rồi gọi trực tiếp `handleFaceMove(token)`. Gõ 2 phím liên tiếp nhanh sẽ bị rớt phím thứ 2.
- **Cách tái hiện**: Ở Trang chủ, bấm `w` rồi `d` trong vòng <300ms (tốc độ `1×`): chỉ nước `U` chạy, nước `R` bị rớt.
- **Đề xuất cụ thể**: Đổi dòng 665 thành `enqueueFaceMove(token)` (bỏ guard `if (busyRef.current) return` khi `queueEnabled`).

### LG-P2-04 — `getHealth()` luôn trả `{ ok: false }` và `patchSolve`/`deleteSolve` luôn trả `{ ok: true }` kể cả ID không tồn tại
- **File**: [api.ts](file:///home/tpine/Documents/13-12-2026/rubik-trainer/src/api.ts#L150-L153), [api.ts](file:///home/tpine/Documents/13-12-2026/rubik-trainer/src/api.ts#L370-L393)
- **Severity**: P2
- **Mô tả**:
  - `getHealth()` kiểm tra `readRaw('rubik-trainer-db')`, nhưng key này không bao giờ được ghi ở bất kỳ đâu trong repo.
  - `patchSolve(999999, 'dnf')` trả `{ ok: true }` khi không tìm thấy record; `deleteSolve(999999)` cũng trả `{ ok: true }` và vẫn ghi lại `localStorage` dù không có gì đổi.
- **Cách tái hiện**: Gọi trực tiếp `getHealth()`, `patchSolve(-1, 'dnf')`, `deleteSolve(-1)`.
- **Đề xuất cụ thể**: `getHealth()` trả `{ ok: true }` (hoặc kiểm tra `localStorage` read/write probe); `patchSolve`/`deleteSolve` trả `{ ok: false }` khi không tìm thấy `id`.

### LG-P2-05 — Phân mảnh kiểu dữ liệu giữa `src/api.ts` và `shared/types.ts`
- **File**: [api.ts](file:///home/tpine/Documents/13-12-2026/rubik-trainer/src/api.ts#L1-L60), [types.ts](file:///home/tpine/Documents/13-12-2026/rubik-trainer/shared/types.ts#L251-L470)
- **Severity**: P2
- **Mô tả**: `src/api.ts` tự định nghĩa lại `Solve` (dùng `status: 'ok' | 'plus2' | 'dnf'`, `createdAt: string`), `Progress` (thiếu `stars`, `bestQuizScore`, `status`, `completedAt`), và `Stats` (nhân đôi alias `bestMs`/`best`, `meanMs`/`mean`, `currentAo5Ms`/`ao5`, `currentAo12Ms`/`ao12`, `totalSolves`/`count`, `validSolves`/`validCount`), tách rời khỏi contract chung trong `shared/types.ts` (`Attempt`, `Penalty`, `LessonProgress`, `StatsResponse`).
- **Cách tái hiện**: So sánh export type giữa `src/api.ts` và `shared/types.ts`.
- **Đề xuất cụ thể**: Chuẩn hoá dần về `shared/types.ts` để tránh bug lệch field (tương tự gốc rễ của `UX-P0-01` và `LG-P1-01`), và xoá các alias trùng lặp trong `Stats`.
