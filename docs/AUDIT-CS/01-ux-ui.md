# Audit UX/UI — Branch `client-side` (`rubik-trainer`)

- **Baseline commit**: `7893b9a` (`fix(client-side): green verify gate on localStorage branch`)
- **Phạm vi**: `Home`, `Learn`, `FreeSolve` (3D & 2D paint/rotate), `Timer`, `History`, `Settings` (Header, Theme, KeyMap, ButtonCustomizationModal).
- **Phương pháp**: Đọc tĩnh mã nguồn + chạy live `dist/` qua `vite preview` bằng Chromium headless (`360×740`, `375×812`, `1280×800`) và `@axe-core/playwright` (`light`/`dark`/`neon`). Read-only trên toàn bộ code/test/script/curriculum/video.

## Tóm tắt số lượng finding

| Severity | Count |
|---|---:|
| **P0** | 1 |
| **P1** | 5 |
| **P2** | 7 |
| **Tổng** | **13** |

## Kết quả đo live (Chromium + Axe)

- **Axe (`@axe-core/playwright`)**: **0 violations** trên cả 5 route tại `375×812` (`light`) và `1280×800` (`light`, `dark`, `neon`). Lưu ý: bộ quy tắc Axe mặc định không bật kiểm tra kích thước touch target (`target-size`), không phát hiện lỗi ngữ nghĩa dữ liệu (`0.00` cho DNF) hoặc media bị `display: none`.
- **Console / Page errors**: `0` lỗi console, `0` page error trên cả 3 viewport.
- **Horizontal overflow**: `scrollWidth === innerWidth` trên cả 5 route tại `360×740`, `375×812`, `1280×800`. (Các `TH` bị clip trong `thead` ẩn trên mobile chỉ là accessibility visually-hidden, không tạo scroll ngang.)
- **Header & Modal 360px**: `headerHeight = 59px` (`360×740`, `375×812`), `85px` (`1280×800`); `ButtonCustomizationModal` mở/đóng bình thường (`322×666px` tại `360×740`).

---

## P0

### UX-P0-01 — Lượt giải DNF hiển thị thành `0.00` trong bảng Lịch sử
- **File**: [HistoryPage.tsx](file:///home/tpine/Documents/13-12-2026/rubik-trainer/src/pages/HistoryPage.tsx#L165-L167)
- **Severity**: P0 (sai sự thật thành tích người dùng)
- **Mô tả**: Code gọi `formatTimeMs(solve.effectiveMs ?? 0)`. Với lượt `status: 'dnf'`, `api.ts` trả `effectiveMs: null`, nên toán tử `?? 0` biến `null` thành `0` → UI render `"0.00"` (trông như kỷ lục 0 giây) dù hàm `formatTimeMs(null)` trong `shared/stats.ts:199` vốn đã xử lý trả `'DNF'`.
- **Cách tái hiện**:
  1. Lưu một lượt giải với trạng thái **Không tính (DNF)** (hoặc seed 1 solve `{ timeMs: 12340, effectiveMs: null, status: 'dnf' }` vào `rubik-trainer-solves`).
  2. Mở tab **Lịch sử**.
  3. **Kết quả đo live**: cột `Thời gian` hiển thị `["0.00", "17.00", "18.45"]`.
- **Đề xuất cụ thể**: Đổi dòng 166 thành `{solve.status === 'dnf' ? 'DNF' : formatTimeMs(solve.effectiveMs)}` (hoặc `formatTimeMs(solve.effectiveMs)` trực tiếp khi đảm bảo `effectiveMs` luôn là `number | null`).

---

## P1

### UX-P1-01 — Toàn bộ 28 video minh hoạ bị ẩn hoàn toàn trên mobile (`≤768px`)
- **File**: [components.css](file:///home/tpine/Documents/13-12-2026/rubik-trainer/src/styles/components.css#L1271-L1273), [components.css](file:///home/tpine/Documents/13-12-2026/rubik-trainer/src/styles/components.css#L2386)
- **Severity**: P1 (mất hẳn tài nguyên học chính trên thiết bị di động)
- **Mô tả**: Quy tắc `@media (max-width: 768px) { .algo-media { display: none; } }` bị khai báo trùng ở 2 nơi, ẩn toàn bộ `<AlgorithmDemoMedia>` trên điện thoại và tablet dọc. Người dùng mobile chỉ thấy khối 3D mà không xem được video minh hoạ đã render.
- **Cách tái hiện**:
  1. Mở app ở `360×740` hoặc `375×812`.
  2. Vào **Học** → chọn **Phần 2** (`basic-1-step-2`, có `algorithmId: 'algo-notation-demo'`).
  3. **Kết quả đo live**: `getComputedStyle(document.querySelector('.algo-media')).display === 'none'` (trong khi desktop `1280×800` là `'block'`).
- **Đề xuất cụ thể**: Bỏ rule ẩn `.algo-media` trên `≤768px`; thay bằng `<details className="algo-media-collapsible">` thu gọn mặc định (để không đẩy khối 3D xuống dưới fold) kèm poster `algo-*.webp` nhẹ và chỉ mount/play `<video>` khi bé mở.

### UX-P1-02 — Lưới tô màu 2D (`CubeNet2D`) có ô chạm `20×20px` trên mobile
- **File**: [components.css](file:///home/tpine/Documents/13-12-2026/rubik-trainer/src/styles/components.css#L2644-L2700), [components.css](file:///home/tpine/Documents/13-12-2026/rubik-trainer/src/styles/components.css#L2738-L2754)
- **Severity**: P1 (vi phạm chuẩn chạm mobile / WCAG 2.2 AA `24×24px`, khó thao tác cho trẻ dưới 15 tuổi)
- **Mô tả**: Lưới 4×3 đặt 4 mặt Rubik trên cùng 1 hàng trên màn hình 360px/375px → mỗi `<button className="cube-net-sticker">` bị ép về kích thước tối thiểu `min-width: 20px; min-height: 20px`.
- **Cách tái hiện**:
  1. Mở tab **Tự do** → chọn **Tô màu 2D** tại `360×740` hoặc `375×812`.
  2. **Kết quả đo live**:
     - `360×740`: `.cube-net-sticker` = **`20.0 × 20.0 px`**.
     - `375×812`: `.cube-net-sticker` = **`21.3 × 21.3 px`**.
     - `1280×800`: `.cube-net-sticker` = `37.8 × 37.8 px`.
- **Đề xuất cụ thể**: Trên `≤640px`, cung cấp chế độ **zoom/tô từng mặt một** (tab U/D/L/R/F/B lớn, mỗi mặt 3×3 chiếm ~`280px` → mỗi ô ~`88×88px`) kèm bản xem trước lưới 4×3 nhỏ phía trên để chỉ vị trí.

### UX-P1-03 — Lệch state↔UI ở màn Học: 4 lớp dữ liệu bài học không được render & dropdown video tách rời khối 3D
- **File**: [App.tsx](file:///home/tpine/Documents/13-12-2026/rubik-trainer/src/App.tsx#L1361-L1381), [AlgorithmDemoMedia.tsx](file:///home/tpine/Documents/13-12-2026/rubik-trainer/src/components/AlgorithmDemoMedia.tsx#L41-L105)
- **Severity**: P1 (ảnh hưởng trực tiếp trải nghiệm học)
- **Mô tả**:
  1. Toàn bộ `lesson.quiz` (32 câu hỏi kèm giải thích), `lesson.objectives` (48 mục tiêu), `lesson.tips` (48 mẹo) và `step.hint` (72 gợi ý) trong `shared/curriculum.ts` có **0 tham chiếu** trong `src/`.
  2. Trong `AlgorithmDemoMedia.tsx`, khi một bài có nhiều công thức (ví dụ `adv-3-oll-2look` có 10 công thức), dropdown `Chọn video công thức` chỉ đổi state cục bộ `selectedId` để đổi `<video>`, **không cập nhật** `currentDemo`, khối 3D, `StepNotationBar`, hay `AlgorithmScrambleBar`. Trẻ xem video `OLL Pi` nhưng khối 3D vẫn đứng ở `Sune`.
- **Cách tái hiện**:
  1. Mở **Học** → bài **15 (2-Look OLL)** → **Phần 3**.
  2. Ở desktop, đổi dropdown `Chọn video công thức` từ `Sune` sang `OLL thế Pi`.
  3. Video đổi sang `algo-oll-pi.mp4`, nhưng khối 3D & chip công thức vẫn hiển thị `R U R' U R U2 R'` (Sune).
  4. Không tìm thấy mục Quiz, Mục tiêu, hay Gợi ý kiểm tra ở bất kỳ bài nào.
- **Đề xuất cụ thể**:
  - Mount `LessonQuiz` (đã có sẵn tại `src/components/LessonQuiz.tsx`) ở cuối mỗi bài và render `objectives`/`tips`/`hint` trong panel học (thu gọn mặc định trên mobile).
  - Hoặc truyền callback `onSelectAlgorithm(algoId)` từ `App.tsx` để đồng bộ cả khối 3D + notation khi đổi dropdown video, hoặc ghi nhãn rõ trong selector rằng chỉ xem trước video minh hoạ.

### UX-P1-04 — Copy sai sau migration client-side: Lịch sử vẫn ghi `"đã lưu trên server"`
- **File**: [HistoryPage.tsx](file:///home/tpine/Documents/13-12-2026/rubik-trainer/src/pages/HistoryPage.tsx#L121)
- **Severity**: P1 (thông tin sai lệch với người dùng về nơi lưu dữ liệu — dễ hiểu nhầm đồng bộ đám mây)
- **Mô tả**: Dòng phụ tiêu đề vẫn ghi `${total} lượt đã lưu trên server.` dù nhánh `client-side` lưu 100% trong `localStorage` của trình duyệt (xoá cache/đổi máy sẽ mất dữ liệu).
- **Cách tái hiện**: Có ít nhất 1 lượt giải → mở tab **Lịch sử**. Live output: `"3 lượt đã lưu trên server."`.
- **Đề xuất cụ thể**: Đổi thành `"${total} lượt đã lưu trên trình duyệt này."` và bổ sung ghi chú nhỏ nếu muốn nhắc dữ liệu chỉ nằm cục bộ.

### UX-P1-05 — 89,32 MB video mp4 nằm trong `src/assets/videos/` và được `import.meta.glob` eager
- **File**: [AlgorithmDemoMedia.tsx](file:///home/tpine/Documents/13-12-2026/rubik-trainer/src/components/AlgorithmDemoMedia.tsx#L4-L5)
- **Severity**: P1 (hiệu năng đóng gói & deploy GitHub Pages)
- **Mô tả**: 28 file `algo-*.mp4` (`87.56 MB`) + file mồ côi `sexy-move.mp4` (`1.76 MB`) nằm trực tiếp trong `src/assets/videos/` và được Vite bundle vào `dist/assets/` (cùng với việc nhân bản trong `videos/`). Gây repo phình to, build/deploy chậm và nguy cơ vượt ngưỡng hosting tĩnh.
- **Cách tái hiện**: Chạy `du -sh src/assets/videos/` và `npm run build` rồi kiểm tra `dist/assets/`.
- **Đề xuất cụ thể**: Đưa video sang CDN/GitHub Releases/static bucket (hoặc nén lại H.264/WebM bitrate thấp hơn & bỏ `src/assets/videos/sexy-move.mp4`), chỉ giữ poster `*.webp` (`325.1 KB`) trong `src/assets/`.

---

## P2

### UX-P2-01 — Selector CSS chết do lệch tên class (`.free-solve-page`, `.app-main`)
- **File**: [layout.css](file:///home/tpine/Documents/13-12-2026/rubik-trainer/src/styles/layout.css#L696-L745)
- **Severity**: P2
- **Mô tả**:
  - `.free-solve-page` (`layout.css:696,716`) không khớp DOM thật `<section className="workspace free-solve-workspace">` (`src/components/FreeSolvePage.tsx:330`), khiến rule chiều cao mobile riêng cho tab Tự do không bao giờ áp dụng.
  - `.app-main` (`layout.css:732`) không khớp DOM thật `<main className="app-page">` (`src/App.tsx:1018`).
- **Cách tái hiện**: Inspect CSS rules tại `360×740` trên tab **Tự do**: `.cube-viewport` rơi về rule chung (`300px`) thay vì `clamp(200px, ..., 230px)`.
- **Đề xuất cụ thể**: Đổi `.free-solve-page` → `.free-solve-workspace` và `.app-main` → `.app-page` (hoặc xoá nếu không còn cần thiết).

### UX-P2-02 — Khe hở `8.6px` giữa `.learn-mobile-bar` và `.app-nav` do magic number
- **File**: [components.css](file:///home/tpine/Documents/13-12-2026/rubik-trainer/src/styles/components.css#L1330-L1333), [components.css](file:///home/tpine/Documents/13-12-2026/rubik-trainer/src/styles/components.css#L2962)
- **Severity**: P2
- **Mô tả**: `.learn-mobile-bar` dùng `bottom: calc(3.85rem + var(--safe-bottom))` (`61.6px`), `.solutions-panel` dùng `bottom: calc(3.7rem + env(safe-area-inset-bottom))` (`59.2px`), trong khi chiều cao thật của `.app-nav` đo được là **`53px`**.
- **Cách tái hiện**: Mở **Học** tại `360×740`. Live output: `app-nav.y = 687`, `learn-mobile-bar.bottom = 678.4` → **`gapPx = 8.6px`**.
- **Đề xuất cụ thể**: Định nghĩa biến `--bottom-nav-h: 53px` (hoặc đo/đặt cố định chiều cao `.app-nav`) và dùng chung `bottom: calc(var(--bottom-nav-h) + var(--safe-bottom))` cho cả `.learn-mobile-bar` và `.solutions-panel`.

### UX-P2-03 — Kích thước chiều rộng một số nút nhỏ hơn `44px`
- **File**: [components.css](file:///home/tpine/Documents/13-12-2026/rubik-trainer/src/styles/components.css#L1945-L1975), [components.css](file:///home/tpine/Documents/13-12-2026/rubik-trainer/src/styles/components.css#L2591-L2600)
- **Severity**: P2
- **Mô tả**: Kết quả đo live phát hiện:
  - Tab **Học** ở `1280×800`: cả 12 nút `.face-strip-tile` có kích thước **`37 × 44 px`** (do chia 12 cột trong khung giữa hẹp `488px`).
  - Tab **Tự do** ở `360×740` và `375×812`: 2 nút tab `"3D"` và `"2D"` có kích thước **`34.8 × 44 px`**.
- **Cách tái hiện**: Mở 2 màn trên và đo `getBoundingClientRect().width`.
- **Đề xuất cụ thể**: Cho `.learn-cube-frame .face-strip` chuyển sang `grid-template-columns: repeat(6, minmax(0, 1fr))` ở khung hẹp; thêm `min-width: 44px` cho `.segmented-btn`.

### UX-P2-04 — `StepNotationBar` hardcode thông báo `"Khối trở về như cũ"` khi hoàn thành mọi bước
- **File**: [StepNotationBar.tsx](file:///home/tpine/Documents/13-12-2026/rubik-trainer/src/components/StepNotationBar.tsx#L42-L46)
- **Severity**: P2
- **Mô tả**: Khi `moveIndex >= totalMoves`, badge luôn hiển thị `"Khối trở về như cũ"` ngay cả khi bước đó thực chất **giải ra thế solved** (vd: `basic-1-case-u` chỉ xoay `U'`) hoặc **làm mặt vàng hướng lên** (Sune, Pi, T-Perm...). Gây hiểu nhầm cho trẻ mới học.
- **Cách tái hiện**: Vào **Học** → **Bài 1** → **Case: xoay mặt U sai hướng** → bấm **Tiến (`U'`)**. Khối trở về solved nhưng thanh ghi `"Khối trở về như cũ"`.
- **Đề xuất cụ thể**: Truyền prop `doneLabel` từ `currentDemo.algorithm?.expectedCheck` (hoặc hiển thị trung tính `"Đã hết nước của bước này ✓"` khi không có `expectedCheck`).

### UX-P2-05 — `ButtonCustomizationModal` return `null` trước `el.close()` và bỏ quên prop `onResetDefaults`
- **File**: [ButtonCustomizationModal.tsx](file:///home/tpine/Documents/13-12-2026/rubik-trainer/src/components/ButtonCustomizationModal.tsx#L14), [ButtonCustomizationModal.tsx](file:///home/tpine/Documents/13-12-2026/rubik-trainer/src/components/ButtonCustomizationModal.tsx#L47-L56)
- **Severity**: P2
- **Mô tả**: Component `if (!open) return null` ở dòng 56 khiến nhánh `else if (!open && el.open) el.close()` ở dòng 52 không bao giờ thực thi (chỉ đóng nhờ unmount). Đồng thời prop `onResetDefaults` truyền từ `src/App.tsx:1270` không được destructure; nút "Mặc định" chỉ đổi draft cục bộ.
- **Cách tái hiện**: Đọc dòng 14, 29–34, 47–56 của `ButtonCustomizationModal.tsx`.
- **Đề xuất cụ thể**: Hoặc xoá prop thừa `onResetDefaults` (cả ở `App.tsx:1270`), hoặc giữ `<dialog>` mounted / dọn cleanup `return () => { if (el.open) el.close() }` để đảm bảo đóng top-layer an toàn trên mọi trình duyệt.

### UX-P2-06 — `HistoryPage` chỉ tải tối đa 100 lượt, không có phân trang cho lượt 101–200
- **File**: [HistoryPage.tsx](file:///home/tpine/Documents/13-12-2026/rubik-trainer/src/pages/HistoryPage.tsx#L57), [api.ts](file:///home/tpine/Documents/13-12-2026/rubik-trainer/src/api.ts#L358)
- **Severity**: P2
- **Mô tả**: `api.ts` lưu tối đa 200 lượt giải gần nhất và `total` báo tới 200, nhưng `HistoryPage` cố định `getSolves(100)` không có nút "Xem thêm" / pagination. Lượt 101–200 vẫn tính vào thống kê nhưng không thể xem, sửa penalty hay xoá.
- **Cách tái hiện**: Seed >100 solves vào `rubik-trainer-solves`, mở **Lịch sử**: header báo `"120 lượt..."` nhưng bảng chỉ có 100 dòng.
- **Đề xuất cụ thể**: Thêm nút `"Tải thêm"` truyền `offset = items.length` tới khi `items.length >= total`.

### UX-P2-07 — Component & CSS chết không còn được mount
- **File**: [LessonQuiz.tsx](file:///home/tpine/Documents/13-12-2026/rubik-trainer/src/components/LessonQuiz.tsx), [FaceletEditor.tsx](file:///home/tpine/Documents/13-12-2026/rubik-trainer/src/components/FaceletEditor.tsx), [StepIndicator.tsx](file:///home/tpine/Documents/13-12-2026/rubik-trainer/src/components/StepIndicator.tsx)
- **Severity**: P2
- **Mô tả**: Kết quả grep `src/` cho thấy 3 component này không được import ở bất kỳ file runtime nào (chỉ `LessonQuiz` và `FaceletEditor` được import trong unit test). Riêng `FaceletEditor.tsx` đã bị `CubeNet2D.tsx` thay thế, nhưng CSS `.facelet-*` vẫn còn trong `components.css:2202+`.
- **Cách tái hiện**: `grep -rn "LessonQuiz\|FaceletEditor\|StepIndicator" src/`.
- **Đề xuất cụ thể**: Wire lại `LessonQuiz` vào màn Học (xem `UX-P1-03`); quyết định gỡ bỏ hoặc tái sử dụng `FaceletEditor` và `StepIndicator` (kèm CSS dead code).
