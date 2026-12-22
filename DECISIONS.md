# Quyết định triển khai (Tuan + agy)

## 2026-12-22: Viên tâm tô được + sơ đồ màu tùy chỉnh (feat/paint-centers-2026-12-22)

1. **Viên tâm tô được, mỗi màu chỉ một tâm** (thay thế quyết định #4 “Khóa tâm
   (bất biến)” ngày 2026-12-21): `CubeNet2D` truyền `lockCenters: false`;
   `applyPaintAction` từ chối tô tâm bằng màu mà một tâm khác đang dùng
   (`findOtherCenterWithColor` → `getDuplicateCenterMessage`: “Màu X đã dùng ở
   viên tâm khác — chọn màu khác”); tẩy một tâm giải phóng màu đó. Sơ đồ vẫn bị
   ràng buộc bởi `validateCenters` (6 tâm đủ màu, 6 màu khác nhau, mặt đối diện
   khác màu) và solver vẫn qua `validateAndCanonicalize`.
2. **`Xoá trắng` vẫn xóa 54 ô** (kể cả tâm → `'.'.repeat(54)`, Hoàn tác khôi phục);
   thông báo giờ mời tự tô tâm: “Bảng đã trắng. Viên tâm đang trống — bạn có thể
   tự tô (mỗi tâm một màu khác nhau), bấm Tô sẵn solved hoặc ↶ Hoàn tác.”
3. **`isSolvedState` chấp nhận sơ đồ tùy chỉnh hợp lệ** (`faceletModel.ts`): đủ
   54 ô + `validateCenters` + 9 ô mỗi mặt cùng màu tâm. `FreeSolvePage` dùng nó
   thay cho `stateString === SOLVED_STATE_STRING` — bấm “Áp dụng & Giải” trên bảng
   sơ đồ tùy chỉnh hiện thông báo “Khối đã giải xong…” thay vì lỗi “chưa hợp lệ”.
   Banner 🎉 vẫn cần `showSolutions` (gating cũ, không đổi).
4. **Đặt tên nút reset**: nút ở trang Tự do (`ControlBar`; `App.tsx` truyền
   `resetLabel` theo route) và nút `FaceletEditor` là **“Về Solved”**; timer giữ
   **“Đặt lại”** (`route === 'timer' ? 'Đặt lại' : 'Về Solved'`; mặc định
   `ControlBar` là “Về Solved”).
5. **Nút camera outlined primary** (`.free-solve-camera-btn`): `2px solid
   var(--primary-color)`, `:focus-visible` `outline: 3px solid var(--focus-ring)`,
   `min-height: 44px` → `48px` ở ≤640px; đã xác minh đủ 3 theme light/dark/neon
   (border-color = `--primary-color`, không tràn ngang ở 360/390/1280, axe sạch).

## 2026-12-21: P1–P5 UX camera — quyết định hiện hành

1. **Khóa góc & zoom là session-only, không persist.** `rotateLocked` là state
   React trong `App.tsx`, không ghi `localStorage`; zoom nằm trong controller.
   Lý do: mở lại app không bị “khóa” cũ khiến trẻ tưởng khối hỏng; mỗi phiên
   bắt đầu ở góc nhìn tự do. Zoom bằng nút `+/−` vẫn chạy khi khóa vì nó chỉnh
   khoảng cách camera trực tiếp, không phụ thuộc `enableZoom` của OrbitControls.
2. **Nhãn mặt:** mặc định BẬT chỉ ở bài `basic-1-notation` (giữ `verify-p1p2`),
   TẮT ở các màn khác cho tới khi người dùng bấm `U`. Sau lần bấm đầu, giá trị
   `show_face_labels` trong blob `rubik-trainer-state` được dùng chung cho 4 màn
   3D. Badge chữ ở 2D/editor là lớp trình bày phụ, không cần toggle.
3. **Undo/redo:** 30 snapshot (ring buffer) cho `usePaintHistory`. `Xoá trắng`
   vẫn xóa **ngay** (`'.'.repeat(54)`) để giữ `clear-paint.spec.ts`, nhưng đẩy
   trạng thái cũ vào Undo và hiện toast “Đã xoá trắng — bấm Hoàn tác…”.
   `Ngẫu nhiên` và chuyển `Tô màu 2D` ↔ `Xoay mặt` không xoá bản tô: giữ
   `paintDraftRef`, quay lại khôi phục và hiện “Đang giữ bản tô màu dở dang”;
   màn 3D tạm hiển thị engine fallback khi đang ở chế độ rotate.
4. **Khóa tâm (bất biến):** `CubeNet2D` luôn khóa 6 viên tâm ở chế độ tô
   màu — không có nút mở khóa, và tô tâm bằng đúng màu tâm cũng bị từ chối.
   `FaceletEditor` giữ `lockCentersDefault = false` chỉ để tương thích test/legacy;
   solver vẫn validate sơ đồ màu chuẩn.
5. **Scanner camera:** hướng dẫn 6 mặt F→R→B→L→U→D, lấy mẫu inner-40% trimmed
   median trong Lab, neo cluster bằng 6 viên tâm, cân bằng 9 ô/màu, ô biên
   `<0.18` → `?`. Không thêm dependency; frame/ảnh chỉ trong bộ nhớ, không
   localStorage/network. Fallback: file upload từng mặt → cùng pipeline;
   “Chỉnh tay (Tô màu 2D)” pass draft + `uncertainIndices` sang FreeSolvePage.
   Retake 1 mặt giữ 5 mặt kia.
6. **PWA hint:** chỉ iOS Safari (trừ standalone), không dùng `beforeinstallprompt`
   (iOS không có), dismissible bằng “Đã hiểu”, lưu `pwa_hint_dismissed` qua
   `src/api.ts` (không đọc/ghi localStorage trực tiếp).
7. **Deploy:** GitHub Pages static, base `/rubiktr/`; `npm run build:pages` +
   `npm run deploy` (gh-pages branch). Docs merge lên `main` trước khi build/deploy;
   không cần server, không thêm dependency.
8. **Ràng buộc docs-only:** commit này chỉ sửa README/HUONG-DAN/STATUS/checklist/
   DECISIONS + commit file plan untracked; không sửa `src/`, `tests/`, `package.json`,
   file plan. `npm run verify` đã xanh trước/docs-only.

## 2026-12-18: Chuyển client-side (thay server) — quyết định hiện hành

1. **Bỏ server runtime:** app chạy 100% client-side. Mọi dữ liệu người dùng lưu `localStorage` qua lớp duy nhất `src/api.ts` (prefix `rubik-trainer-`, solves cap 2000). Lý do: app dùng gia đình/máy cá nhân, không cần đồng bộ server; giảm hạ tầng, deploy tĩnh lên GitHub Pages (`/rubiktr/`) được.
2. **Gate storage thay cho lệnh cấm:** thay vì "cấm localStorage", giờ `scripts/check-no-browser-storage.mjs` cho phép localStorage **chỉ** trong `src/api.ts` với prefix bắt buộc; `sessionStorage`/`IndexedDB`/`document.cookie` vẫn cấm toàn repo. Gate chạy trong `npm run verify` (bước `check:storage`).
3. **`server/` thành di sản:** server Node.js + SQLite (HTTPS 8443) không còn được UI dùng; giữ lại cho `tests/integration/*` và làm static server cho Playwright E2E. Chưa xóa — chờ quyết định của Tuan.
4. **Deploy:** GitHub Pages static, base path `/rubiktr/` (`npm run build:pages` + `npm run deploy`). PWA: manifest + service worker tối giản (không cache offline, chỉ đăng ký ở production build).

## 2026-12-13 (lịch sử — giữ để đối chiếu)

1. **LAN vs localhost:** mặc định bind `127.0.0.1:8443` (chỉ máy này). Hỗ trợ bật nhanh `HOST=0.0.0.0` và `LAN_IP=<ip>` trong `scripts/gen-cert.sh` khi cần mở trên iPad/điện thoại cùng Wi-Fi nội bộ. Không mở public. *(Chỉ còn đúng với server di sản; app hiện tại không cần server.)*
2. **Hồ sơ người dùng:** MVP single-user — 1 profile mặc định "Bạn nhỏ", cho phép đổi tên + emoji. Schema SQLite giữ `profile_id` để mở multi-profile Phase 2. *(SQLite là di sản; hiện single-user trong localStorage.)*
3. **Âm thanh:** Web Audio nhẹ (0 file ngoài), mặc định TẮT; bật/tắt lưu field `sound_enabled` trong state blob `rubik-trainer-state`. *(Vẫn đúng, chỉ đổi nơi lưu.)*
4. **Nhãn mặt 3D:** có toggle dưới khối 3D; mặc định BẬT ở bài đầu `basic-1-notation`, TẮT ở các bài khác và màn hình Timer. *(Vẫn đúng; từ 2026-12-21: nút `U` có ở mọi màn 3D, lựa chọn được lưu sau lần bấm đầu.)*

**Stack chốt (2026-12-13, một phần đã bị thay):** Vite + React + TypeScript + Three.js thuần + CSS thuần — *vẫn đúng*; Node 26 `https` + built-in `node:sqlite`, HTTPS nội bộ, không dùng localStorage — *đã thay bằng quyết định client-side mục 1 ở trên (2026-12-18).*

**Giáo trình:** Cơ bản 7 bài + Trung cấp 5 bài + Nâng cao 4 bài (tổng quan CFOP + 2-Look OLL/PLL phổ biến). *(Vẫn đúng — 16 bài trong `shared/curriculum.ts`.)*
