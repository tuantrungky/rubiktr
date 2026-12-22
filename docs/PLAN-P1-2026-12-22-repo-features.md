# Kế hoạch P1 — Hoàn thiện tính năng từ đối chiếu đối thủ (2026-12-22)

- **Repo**: `rubik-trainer` (`main`, HEAD `987bdff`, đã deploy GitHub Pages `/rubiktr/`)
- **Nguồn đối chiếu**: `.hermes/logs/review-2026-12-22/competitors-brief.md` + kiểm tra trực tiếp codebase
- **Đối tượng**: Trẻ <15 tuổi, tiếng Việt, xưng hô nhất quán **"bạn"**
- **Quyết định Tuan (2026-12-22)**: P1b **không cache `.mp4`** (kể cả runtime); P1f phương án **A + nút tắt nhanh**; P1e ký hiệu **`U D F B R L`**. Xem `docs/ROADMAP-2026-12-22.md`.

---

## 1. Ràng buộc cứng cho toàn bộ P1

| Ràng buộc | Quy định kiểm soát |
|---|---|
| Stack & Dependencies | Giữ nguyên React 19 + Three.js + Vite + CSS thuần + TypeScript. **0 dependency mới** trong `package.json` (tự viết Hungarian 48×48, script sinh SW precache, confetti canvas, Raycaster). |
| Solver / Timer / Storage | **Không đổi** thuật toán solver (`src/solver/*`), đồng hồ đo (`src/components/TimerDisplay.tsx`), hay schema lưu trữ hiện có. Mọi truy cập `localStorage` giữ nguyên prefix `rubik-trainer-` và **chỉ** đi qua `src/api.ts`; không dùng `sessionStorage`/`IndexedDB`/`document.cookie` (`npm run check:storage` xanh). |
| Tương thích dữ liệu cũ | Các cài đặt mới (vd `colorblind_mode`) là trường tuỳ chọn trong blob `rubik-trainer-state`, mặc định `false`, không làm mất `solves`, `pb`, `progress*`, `state` đã lưu. |
| Touch target & A11y | Mọi nút mới ≥44×44px (≥48px mobile nếu là CTA chính), tương thích 3 theme (`light`/`dark`/`neon`), tôn trọng `prefers-reduced-motion`, axe sạch. |
| Chất lượng & Test | Không xóa bất kỳ test nào hiện có. Giữ gate xanh: `typecheck`, `lint`, `test:unit`, `test:integration`, `check:storage`, `build`, `test:e2e` (43/43 xanh) và `verify:p1p2`. |

---

## 2. Đối chiếu ý tưởng từ 4 (+1) repo đối thủ với codebase hiện tại

| # | Nguồn | Ý tưởng đối thủ | Trạng thái | Bằng chứng trong code hiện tại | Đề xuất P1 |
|---|---|---|---|---|---|
| 1 | `cube-puzzle` | Drag-to-turn trên khối 3D (kéo sticker xoay lớp) | **Chưa có** | `src/cube3d/CubeSceneController.ts:196-210` chỉ có `OrbitControls` xoay góc nhìn; `src/components/CubeViewport.tsx:66-127` chỉ bắt double-tap `resetView()`; không có `Raycaster` trên `stickerMeshes`. | Làm (**P1f**) |
| 2 | `cube-puzzle` | View 2D "vòng tròn" (radial/plus) đồng bộ 1:1 với 3D | **Có một phần** | Đã đồng bộ 3D ↔ 2D 1:1 qua `stateString` (`src/components/FreeSolvePage.tsx:457,493-513`) nhưng là lưới trải 4×3 (`src/utils/faceletModel.ts:34-41`, `src/components/CubeNet2D.tsx:396-483`), không phải radial. | **Bỏ** |
| 3 | `cube-puzzle` | Lesson theo dõi nước đi thật + gợi ý theo bậc + "Show me" + replay | **Có một phần** | Đã khớp nước đúng/tách R2 (`src/App.tsx:652-686`), highlight `expectedToken` (`src/App.tsx:1076-1084`, `src/components/FacePad.tsx:241-264`), nút Tiến/Phát/Chơi lại (`src/components/LearnSidePanels.tsx:201-267`). **Thiếu**: xoay nhầm 1 nước bị đẩy thẳng sang `freeCube=true` (`src/App.tsx:687-689,1487-1491`), chưa có hoàn tác 1 nước sai, gợi ý 3 bậc, hay "Làm giúp bước này" ngay khi lỡ tay. | Làm (**P1d**) |
| 4 | `cube-puzzle` | Hint ngữ cảnh + nút solve từng bước / cả bài | **Đã có** | Màn Học có `currentStepHint`, `tip`, `fingerTrick` (`src/App.tsx:1602-1608`), nút Tiến + Phát (`src/components/StepNotationBar.tsx:46-57`). Màn Tự do có 4 phương án giải + `Stepper` + `ExplanationPanel` (`src/components/FreeSolvePage.tsx:271-334`, `src/components/SolutionsPanel.tsx:177-214`). | Giữ (bổ sung ở **P1d**) |
| 5 | `cube-puzzle` | Celebration khi PB (confetti + chime + thông điệp) | **Có một phần** | Đã có `playChime()` Web Audio (`src/sound.ts:8-32`, gọi khi dừng timer `src/App.tsx:883`) và banner tĩnh `"🎉 Đã giải xong!"` (`src/App.tsx:1303-1307,1654-1658`). **Thiếu**: phát hiện phá PB trong `saveSolve` (`src/App.tsx:738-776`), confetti, fanfare riêng và thông điệp PB. | Làm (**P1c**) |
| 6 | `cube-puzzle` | Color-blind mode (nhãn chữ/ký hiệu trên sticker) | **Có một phần** | Chỉ có `showFaceLabels` trên **6 viên tâm** 3D (`src/cube3d/CubeSceneController.ts:302-322`, nút `U` ở `src/components/CubeStage.tsx:71-85`) và tâm 2D (`src/components/CubeNet2D.tsx:231-235`). **Thiếu**: ký hiệu phân biệt trên cả 54 sticker (3D + 2D). | Làm (**P1e**) |
| 7 | `cube-coach` | Offline thật (PWA cache app + assets) | **Chưa có** | `public/sw.js:1-4` là stub rỗng (`fetch` không làm gì); `src/main.tsx:15-19` đăng ký `sw.js` ở PROD; `public/manifest.webmanifest:9` cố định `theme_color: "#ffffff"`. Lưu ý `src/assets/videos` nặng **90 MB** (28 mp4). | Làm (**P1b**) |
| 8 | `cube-coach` | 3 ngôn ngữ (i18n) | **Chưa có** | Toàn bộ UI, 16 bài `shared/curriculum.ts`, `shared/glossary.ts`, `index.html:2` chỉ tiếng Việt. | **Bỏ** |
| 9 | `cube-coach` | X-ray (làm mờ các piece không liên quan để thấy piece đích) | **Chưa có** | `src/cube3d/CubeSceneController.ts:249-253,290-296` dựng 26 cubie + 54 sticker opaque dùng chung `plasticMaterial`, chưa có chế độ làm mờ theo nhóm viên. | Làm (**P1d**) |
| 10 | `cube-coach` | Colour scheme tuỳ ý | **Đã có** (Paint/Solver/Camera) / **Có một phần** (toàn app) | Đã hỗ trợ đầy đủ 6 tâm tuỳ màu ở tô màu + giải + camera: `src/components/CubeNet2D.tsx:114`, `src/utils/faceletModel.ts:118-161`, `src/solver/solve.ts:62-137`, `src/camera/colorClassifier.ts:207-230`. Màn Học/Bấm giờ dùng `WCA_COLORS` cố định (`src/cube3d/constants.ts:2-9`) để khớp 28 video. | **Bỏ** đổi màu màn Học |
| 11 | `cube-coach` | Keyboard hai tay kiểu csTimer | **Có một phần** | Đã có WASD+FX + Shift ngược + `KeyMapEditor` tự gán 6 phím (`src/components/FacePad.tsx:50-128`, `src/components/KeyMapEditor.tsx:22-137`). Chưa có sơ đồ 18–24 phím tách thuận/ngược kiểu csTimer. | **Bỏ** |
| 12 | `cube-coach` | AI giải thích tuỳ chọn | **Chưa có** | App 100% client-side, không gọi `/api/*` (`scripts/verify-p1p2.mjs:330`). | **Bỏ** |
| 13 | `rubik-tutor` | Hỗ trợ 2×2 / 3×3 / 4×4 | **Chưa có** | Chỉ 3×3 (`src/cube3d/constants.ts:18` `CUBIE_GRID = 3`, `shared/cubeEngine.ts`, `src/solver/*`). | **Bỏ** |
| 14 | `rubik-tutor` | Camera: CIELAB + ràng buộc đúng 9 ô/màu (Hungarian/Munkres) + màn xác nhận bắt buộc | **Có một phần** | Đã có CIELAB D65 + trimmed median (`src/camera/colorClassifier.ts:46-187`), 6! gán tâm (`colorClassifier.ts:207-230`), màn Confirm bắt buộc (`src/components/CameraScannerModal.tsx:341-355,620-693`). **Điểm yếu**: cân bằng 9 ô đang dùng **greedy** (`colorClassifier.ts:297-328`), dễ sai dây chuyền khi đèn lệch màu; lỗi `SolveError` ở màn Confirm bị gộp thành 1 câu chung (`CameraScannerModal.tsx:419-426`). | Làm (**P1a**) |
| 15 | `rubik-tutor` | Không giải/hướng dẫn khi chưa verify state với người dùng | **Đã có** | `src/components/CameraScannerModal.tsx:341-355,419-431` luôn bắt buộc qua màn `confirm`, gắn `?` cho ô biên và chỉ cho giải sau `validateAndCanonicalize`. | Giữ nguyên |
| 16 | `R-Cube-Solver` | Paint 3D trực tiếp trên khối | **Chưa có** | `src/components/FreeSolvePage.tsx:457` ép hiện `CubeNet2D` khi `inputMode === 'paint'`. | **Bỏ** |
| 17 | `R-Cube-Solver` & `rubik.osada.vc` | Play / Learn / Solve / 7 bước beginner / walkthrough | **Đã có** | Webapp vượt trội hơn: 5 tab (`src/App.tsx:1214-1220`), 16 bài + 28 video + quiz + 4 phương án solver Kociemba ≤21. | Giữ nguyên |

---

## 3. Thứ tự ưu tiên P1 (P1a → P1f) và lý do Giá trị / Công sức

Tổng ước lượng P1: **~30–38 giờ** chia thành 6 phase độc lập, dễ tách PR và chạy gate sau từng phase:

| Thứ tự | Phase | Hạng mục | Effort | Lý do ưu tiên (Giá trị / Công sức) | Phụ thuộc |
|---|---|---|---|---|---|
| 1 | **P1a** | Camera Hungarian 48×48 + báo lỗi Confirm cụ thể | 3–4h | Giá trị rất cao, rủi ro thấp nhất: giảm hẳn tỷ lệ quét hỏng 42% (theo `rubik-tutor`) chỉ bằng ~120 dòng TS thuần. | Không |
| 2 | **P1b** | Offline PWA thật (SW precache tự sinh + xử lý video 90 MB an toàn) | 4–5h | Giá trị thực tế rất cao cho trẻ dùng iPad/điện thoại khi không có mạng; sửa hẳn `public/sw.js` stub hiện tại. | Không |
| 3 | **P1c** | Celebration khi phá PB (confetti + fanfare + badge) | 3–4h | Công sức thấp, tạo hứng thú trực tiếp cho trẻ <15 khi luyện bấm giờ; không đụng logic timer/storage. | Không |
| 4 | **P1d** | Học tương tác: sửa nước sai 1 chạm + gợi ý 3 bậc + X-ray 3D | 8–10h | Nâng cấp lõi giá trị giáo dục nhất (biến màn Học thành "gia sư chủ động"), tận dụng nền tảng `handleFaceMove` có sẵn. | Không |
| 5 | **P1e** | Color-blind mode (ký hiệu trên cả 54 sticker 3D + 2D) | 3–4h | Tăng tiếp cận (a11y) cho trẻ khó phân biệt đỏ–xanh lá / cam–đỏ; độc lập hoàn toàn với cử chỉ chuột. | Không |
| 6 | **P1f** | Drag-to-turn trực tiếp trên khối 3D | 7–9h | Cảm giác chơi tự nhiên nhưng rủi ro xung đột `OrbitControls`/pinch/e2e cao nhất → xếp cuối để hưởng lợi từ P1d (học tương tác) và cô lập kiểm thử. | Nên làm sau **P1d** |

---

## 4. Chi tiết từng phase

### Phase P1a — Camera Scanner: Hungarian 48×48 tối ưu toàn cục + báo lỗi Confirm rõ ràng
- **Mục tiêu**: Thay vòng lặp cân bằng 9 ô kiểu tham lam bằng thuật toán gán tối ưu toàn cục (Hungarian/Munkres) cho 48 ô ngoài tâm, và hiển thị đúng lý do nếu khối quét chưa hợp lệ.
- **Hành vi người dùng**: Bạn quét 6 mặt như cũ; ở màn kiểm tra màu, tỷ lệ nhận đúng đỏ/cam/vàng dưới đèn phòng tăng rõ rệt, các ô bị thuật toán buộc đổi màu vẫn hiện dấu `?` để bạn kiểm tra. Nếu bấm **Áp dụng & Giải** mà khối có lỗi vật lý (góc xoắn/cạnh lật), app nói rõ lỗi tiếng Việt thân thiện kèm gợi ý chạm ô `?` hoặc chụp lại mặt.
- **File sẽ chạm**:
  - `src/camera/hungarian.ts` *(mới, ~90 dòng)*: giải min-cost assignment `n×n` (dùng cho `48×48`: 48 ô × 6 màu × 8 slot), `Float64Array`, 0 dependency, O(n³) (<2 ms).
  - `src/camera/colorClassifier.ts` *(~50 dòng sửa)*: thay block greedy lines 297–328 bằng gọi `solveHungarian`; giữ nguyên chữ ký `classifyCubeFromLab` và `ClassifyCubeResult`; đánh dấu `?` cho ô có `margin < 0.18` hoặc màu gán ≠ top-1 gần nhất.
  - `src/components/CameraScannerModal.tsx` *(~20 dòng sửa)*: trong `handleConfirmApply` (lines 419–431), bắt `SolveError` và nối nguyên nhân cụ thể (góc xoắn / cạnh lật / màu bất khả thi) thay vì nuốt lỗi.
- **Test / Verify cần thêm**:
  - Unit (`tests/unit/hungarian.test.ts` mới + bổ sung `tests/unit/color-classifier.test.ts`): kiểm tra nghiệm tối ưu trên case greedy bị sai dây chuyền (đỏ/cam/vàng lệch ánh sáng ấm), đảm bảo luôn đúng 9 ô/màu, 6 tâm bất biến, hiệu năng <20 ms.
  - E2E (`tests/e2e/camera-scanner.spec.ts`): bổ sung case lỗi vật lý hiện thông điệp cụ thể trên màn Confirm.
  - Manual: chụp thử Rubik thật dưới đèn vàng ấm và ánh sáng cửa sổ.
- **Rủi ro**: Nếu chi phí deltaE có `NaN`/`Infinity` từ ảnh hỏng → chuẩn hoá clamp hữu hạn trước khi vào Hungarian.
- **Effort**: 3–4 giờ | **Phụ thuộc**: Không.

---

### Phase P1b — Offline PWA thật (Service Worker precache tự sinh)
- **Mục tiêu**: Mở lại được app và dùng trọn vẹn 5 tab (Học, Tự do + 4 solver, Bấm giờ, Lịch sử) khi thiết bị mất mạng, tương thích cả `/` và `/rubiktr/` (GitHub Pages).
- **Hành vi người dùng**: Sau lần mở đầu tiên có mạng, bạn bật chế độ máy bay trên điện thoại/iPad vẫn mở được **Rubik Trainer**, xoay khối 3D, học 16 bài, bấm giờ và giải khối bình thường. Riêng video `.mp4` chưa từng xem sẽ hiện poster + lời nhắc nhẹ `"Cần mạng để xem video minh hoạ — bạn vẫn có thể xem khối 3D từng bước!"` thay vì màn hình lỗi trắng.
- **File sẽ chạm**:
  - `scripts/generate-sw.mjs` *(mới, ~120 dòng)*: quét `dist/` sau `vite build`, gom precache list (HTML, JS, CSS, solver worker, manifest, icons, posters `.webp` — **loại trừ** `*.mp4` ~90 MB), tính hash SHA-256 làm `CACHE_VERSION`, sinh `dist/sw.js` từ template.
  - `public/sw.js` *(~70 dòng sửa, chuyển thành bản dev/template có comment rõ)*: chiến lược Cache-First cho tài nguyên đã precache (cùng origin, `GET`), Network-First fallback `index.html` cho navigation, Không cache `.mp4` kể cả runtime (Tuan chốt): request `*.mp4` cho SW đi thẳng mạng, offline hiện poster + lời nhắc; dọn cache cũ trong `activate`.
  - `package.json` *(~2 dòng sửa script `build`)*: nối `&& node scripts/generate-sw.mjs` vào `build` (không thêm dependency; `build:pages` tự kế thừa).
  - `src/main.tsx` *(~15 dòng sửa)*: giữ guard `!navigator.webdriver` (không ảnh hưởng E2E), lắng nghe cập nhật SW an toàn (không tự `location.reload()` giữa lượt bấm giờ).
  - `src/components/AlgorithmDemoMedia.tsx` *(~15 dòng sửa)*: bắt sự kiện `onError` của `<video>` khi offline để hiện thông báo thân thiện thay vì khung đen chết.
  - `public/manifest.webmanifest` *(~2 dòng sửa)*: bổ sung `id: "./"` cho cài đặt ổn định trên GitHub Pages `/rubiktr/`.
- **Test / Verify cần thêm**:
  - Unit (`tests/unit/sw-manifest.test.ts` mới): kiểm tra hàm lọc danh sách precache loại bỏ `.mp4`, giữ `index.html` + `assets/*.js` + `assets/*.css` + worker + posters, tính hash ổn định.
  - E2E / Manual trên `vite preview` (hoặc HTTP local): đăng ký SW → bật Playwright `context.setOffline(true)` → reload `/` → kiểm tra 5 tab hoạt động, bấm giải Kociemba trong worker thành công khi offline, không console error.
  - Gate storage: `npm run check:storage` vẫn xanh (SW dùng Cache API nằm ngoài `src/`).
- **Rủi ro**:
  - Cache cũ bám dai trên GitHub Pages `/rubiktr/`: giảm rủi ro bằng hash precache theo nội dung file + `skipWaiting()` chỉ khi không đang chạy timer hoặc ở lần mở tiếp theo.
  - Safari/iOS lỗi khi cache response `206` của video: chặn rõ `res.status === 200` mới gọi `cache.put`.
- **Effort**: 4–5 giờ | **Phụ thuộc**: Không.

---

### Phase P1c — Celebration khi phá kỷ lục cá nhân (PB) ở màn Bấm giờ
- **Mục tiêu**: Khen thưởng trực quan khi bạn phá kỷ lục thời gian nhanh nhất của chính mình.
- **Hành vi người dùng**: Ở tab **Bấm giờ**, khi bạn lưu lượt hợp lệ (`ok` hoặc `+2`) có thời gian hiệu lực nhỏ hơn `bestMs` trước đó (đã có ít nhất 1 lượt hợp lệ trước đó), hiện thẻ chúc mừng `"🏆 Kỷ lục mới của bạn! {thời gian} (nhanh hơn {độ lệch})"` kèm hiệu ứng confetti nhẹ rơi 2,2 giây và âm báo 3 nốt vui (nếu đang bật Âm thanh). Nếu bật `prefers-reduced-motion`, chỉ hiện thẻ chúc mừng tĩnh, không rơi hạt.
- **File sẽ chạm**:
  - `src/sound.ts` *(~30 dòng thêm)*: thêm `playPbFanfare()` (3 nốt C5–E5–G5 Web Audio, tự bọc `try/catch`).
  - `src/components/PbCelebration.tsx` *(mới, ~110 dòng)*: thẻ chúc mừng + canvas 2D confetti tự vẽ (~40 mảnh, `requestAnimationFrame` tự hủy sau 2200ms, `pointer-events: none`, tôn trọng `reducedMotion`, nút đóng ≥44px).
  - `src/App.tsx` *(~30 dòng sửa)*: trong `saveSolve` (`lines 738-776`), chụp `prevBestMs = stats?.bestMs ?? null` trước `postSolve`; tính `effectiveMs = status === 'plus2' ? current.timeMs + 2000 : current.timeMs`; nếu `status !== 'dnf' && prevBestMs !== null && effectiveMs < prevBestMs` thì set state `pbCelebration` + gọi `playPbFanfare()` khi `soundEnabled`. Xóa banner khi bắt đầu lượt mới hoặc đổi tab.
  - `src/styles/components.css` *(~60 dòng thêm)*: style `.pb-celebration` rõ nét trên 3 theme `light`/`dark`/`neon`, nút đóng ≥44px, không tràn ngang ở 360px.
- **Test / Verify cần thêm**:
  - Unit (`tests/unit/pb-celebration.test.ts` mới): test hàm thuần `detectNewPb(prevBestMs, timeMs, status)` cho các nhánh: lượt đầu (`prevBestMs === null` → false), bằng PB cũ (false), nhanh hơn (`ok` → true), `+2` vẫn nhanh hơn (true), `+2` bị vượt PB cũ (false), `dnf` (false).
  - E2E (`tests/e2e/app.spec.ts` hoặc spec mới `tests/e2e/pb-celebration.spec.ts`): seed 1 lượt 30s → bấm giờ lượt ngắn hơn → Lưu → thấy banner `"Kỷ lục mới của bạn!"`, nút đóng ≥44px, không tràn ngang ở 360×800, axe sạch.
- **Rủi ro**: Bắn confetti ở lượt đầu tiên (dễ bị bấm nhầm 0.2s) gây loãng → chỉ kích hoạt khi đã có `prevBestMs !== null` (lượt phá kỷ lục thật sự).
- **Effort**: 3–4 giờ | **Phụ thuộc**: Không.

---

### Phase P1d — Học tương tác: phục hồi nước sai 1 chạm + gợi ý 3 bậc + X-ray 3D
- **Mục tiêu**: Nâng cấp màn **Học** từ xem công thức sang tự xoay theo hướng dẫn có sửa sai dịu dàng, gợi ý từng bậc và chế độ X-ray làm mờ viên không liên quan.
- **Hành vi người dùng**:
  - Khi bạn tự bấm nút/phím (hoặc kéo 3D ở P1f) theo công thức mà **lỡ xoay nhầm 1 nước** (vd cần `R` nhưng bấm `U`): khối không lập tức mất dấu bài học; thanh nhắc hiện ngay `"Bạn vừa xoay U, bước này cần R"` kèm 2 nút ≥44px: **`↶ Quay lại 1 nước`** (tự xoay `U'`) và **`✨ Làm giúp bước này`** (tự sửa rồi xoay `R`). Nếu bạn vẫn tự xoay tiếp nước khác → chuyển sang `freeCube` như cũ.
  - Nút **`💡 Gợi ý`** mở gợi ý 3 bậc bấm tăng dần: Bậc 1 (nhắc viên mục tiêu từ `currentStep.hint`), Bậc 2 (chỉ rõ mặt + chiều xoay bằng tiếng Việt + tạm bật X-ray nhóm viên đích), Bậc 3 (nút `"Làm giúp bước này"` / `"Làm nốt"`).
  - Nút **`👁 X-ray`** (mặc định TẮT, ≥44px) trên HUD màn Học: làm mờ các viên không thuộc giai đoạn đang học (vd bài chữ thập trắng chỉ giữ sáng 4 cạnh trắng + 6 tâm) để bạn nhìn rõ viên đích di chuyển đi đâu.
  - Tự xoay xong nước cuối công thức: hiện thông báo khen `"🌟 Giỏi lắm! Bạn đã xoay đúng công thức!"` (+ `playChime()` nếu bật âm thanh).
- **File sẽ chạm**:
  - `src/cube3d/CubeSceneController.ts` *(~80 dòng thêm)*: thêm `setXrayTargets(positions: ReadonlySet<string> | null)` (chuyển opacity nhựa/sticker của cubie ngoài tập đích xuống `0.18`/`0.22` khi bật, khôi phục opaque hoàn toàn khi `null`; quản lý dispose material sạch).
  - `src/cube3d/lessonFocus.ts` *(mới, ~85 dòng)*: hàm thuần `getLessonFocusPositions(stateString, category, lessonId)` xác định các cubie đích theo giai đoạn (`whiteCross`, `firstLayer`, `secondLayer`, `yellowCross`, `oll`, `pll`, `demo`) dựa trên `FACELET_GEOMETRY` — không cần sửa 16 bài trong `shared/curriculum.ts`.
  - `src/components/CubeViewport.tsx` *(~15 dòng sửa)*: thêm prop tuỳ chọn `xrayTargets?: ReadonlySet<string> | null`, đồng bộ vào controller.
  - `src/components/CubeStage.tsx` *(~25 dòng sửa)*: thêm nút HUD `👁` tuỳ chọn (`xrayEnabled` / `onToggleXray`, ≥44px, chỉ hiện khi truyền handler — màn Học).
  - `src/App.tsx` *(~90 dòng sửa)*: thêm state `wrongMoveToken`, `hintLevel (0|1|2|3)`, `xrayEnabled`; cập nhật `handleFaceMove` (lines 652–696) cho phép 1 bước lệch có nút hoàn tác/làm giúp trước khi rơi về `freeCube`; thêm thanh nhắc lỗi + nút Gợi ý 3 bậc + khen hoàn thành.
  - `src/styles/components.css` *(~65 dòng thêm)*: style thanh sửa nước sai, thẻ gợi ý 3 bậc, badge hoàn thành trên 3 theme + mobile 360px.
- **Test / Verify cần thêm**:
  - Unit (`tests/unit/lesson-focus.test.ts` mới): kiểm tra `getLessonFocusPositions` cho từng nhóm bài (cross/first-layer/second-layer/OLL/PLL) và trạng thái trộn ngẫu nhiên luôn giữ 6 viên tâm + đúng tập viên đích.
  - E2E (`tests/e2e/learn-redesign.spec.ts` mở rộng hoặc `tests/e2e/learn-interactive.spec.ts` mới):
    - Xoay sai 1 nước → hiện nút `"Quay lại 1 nước"` + `"Làm giúp bước này"` → bấm quay lại khớp state trước khi sai, không mất `moveIndex`.
    - Bấm `"Gợi ý"` qua 3 bậc → hiện nội dung tiếng Việt rõ ràng.
    - Bật/tắt nút X-ray → `aria-pressed` đổi, nút ≥44px, không lỗi WebGL/console.
    - Giữ nguyên pass cho các test cũ kiểm tra xoay tự do ở màn Học.
- **Rủi ro**:
  - Độ trong suốt WebGL (`transparent: true`) dễ gây lỗi thứ tự vẽ mặt sau (`depthWrite`) → đặt `depthWrite: false` cho cubie bị làm mờ và `renderOrder` cao hơn cho cubie sáng đích, kiểm tra visual thực tế trên SwiftShader + desktop.
  - Test E2E cũ có thể giả định 1 nước sai bật ngay `freeCube` → rà `tests/e2e/learn-redesign.spec.ts` trước khi sửa; giữ thông báo rõ và cho phép bấm nước sai thứ 2 hoặc nút "Ngẫu nhiên" vào `freeCube`.
- **Effort**: 8–10 giờ | **Phụ thuộc**: Không.

---

### Phase P1e — Color-blind mode (ký hiệu phân biệt trên cả 54 sticker)
- **Mục tiêu**: Hỗ trợ trẻ mù màu (đỏ–xanh lá, cam–đỏ) phân biệt chắc chắn cả 6 màu trên 3D, lưới 2D và bảng chọn màu.
- **Hành vi người dùng**: Trong nhóm cài đặt header (hoặc bảng Tuỳ chỉnh) có nút bật/tắt **Ký hiệu màu** (mặc định TẮT, lưu vào `rubik-trainer-state` qua `src/api.ts`, đồng bộ giữa các tab qua `BroadcastChannel`). Khi bật, cả 54 sticker trên 3D và 2D đều hiện ký hiệu tương phản cao (viền tối/chữ sáng) ứng với màu của từng ô; nút màu trong `FacePad` và palette `CubeNet2D` cũng hiện ký hiệu tương ứng.
- **File sẽ chạm**:
  - `src/cube3d/constants.ts` *(~15 dòng thêm)*: bảng `COLORBLIND_SYMBOLS` cho 6 màu (`U/D/F/B/R/L`).
  - `src/cube3d/CubeSceneController.ts` *(~75 dòng thêm)*: thêm `setColorBlindMode(enabled: boolean)` — tái sử dụng đúng **6 `CanvasTexture`** (1 texture/màu, gán vào `material.map` của sticker khi bật, tháo về `null` khi tắt → cực nhẹ, 0 leak GPU). Không đè lên nhãn tâm `faceLabelMeshes`.
  - `src/components/CubeViewport.tsx` *(~10 dòng sửa)*: thêm prop `colorBlindMode?: boolean`.
  - `src/components/CubeNet2D.tsx` *(~25 dòng sửa)*: khi `colorBlindMode` bật, hiển thị ký hiệu trên cả 54 ô (tránh đè dấu `?` uncertain).
  - `src/App.tsx` *(~30 dòng sửa)* + `src/components/FreeSolvePage.tsx` *(~10 dòng sửa)*: state `colorBlindMode`, đọc/ghi key `colorblind_mode` qua `updateAppState` (đi qua `src/api.ts`, giữ nguyên prefix `rubik-trainer-`), truyền xuống `CubeViewport` và `CubeNet2D`.
  - `src/styles/components.css` *(~30 dòng thêm)*: style badge ký hiệu trên sticker 2D đủ tương phản ở cả 3 theme.
- **Test / Verify cần thêm**:
  - Unit (`tests/unit/colorblind.test.ts` mới): kiểm tra 6 màu có 6 ký hiệu duy nhất, không rỗng; `CubeNet2D` render đủ ký hiệu khi `colorBlindMode=true` và ẩn khi `false`.
  - E2E (`tests/e2e/app.spec.ts` hoặc spec mới): bật toggle → reload trang vẫn giữ `colorblind_mode: true` trong `rubik-trainer-state` → kiểm tra 2D/3D hiển thị, `check:storage` xanh, nút ≥44px.
- **Rủi ro**: Ký hiệu trên ô sticker màu Vàng/Trắng bị chìm → vẽ chữ nền pill tối nhỏ hoặc viền stroke đen quanh chữ trên `CanvasTexture` + text-shadow trên 2D.
- **Effort**: 3–4 giờ | **Phụ thuộc**: Không.

---

### Phase P1f — Drag-to-turn trực tiếp trên khối 3D
- **Mục tiêu**: Cho phép bạn kéo ngón tay/chuột trực tiếp trên một sticker 3D để xoay đúng lớp đó, tạo cảm giác cầm khối Rubik thật.
- **Hành vi người dùng**:
  - Kéo ở **vùng nền ngoài khối** → xoay góc nhìn camera như cũ.
  - Chạm trúng **một sticker** rồi kéo vượt ngưỡng `14px` theo hướng ngang/dọc trên mặt đó → khối xoay đúng lớp tương ứng (`U/D/L/R/F/B`, thuận/ngược), đi qua đúng hàng đợi `enqueueFaceMove` (nên ở màn Học tự động đối chiếu bước + sửa sai P1d; ở màn Tự do tự hủy lời giải cũ nếu đang mở).
  - Chạm 2 ngón (pinch-zoom) → hủy drag-to-turn ngay, nhường zoom cho `OrbitControls`.
  - Double-tap nhanh (<8px) → vẫn gọi `resetView()` như cũ.
  - Khi bật **Khóa góc (`🔒`)**: càng dễ kéo xoay lớp mà không bị trượt camera.
- **File sẽ chạm**:
  - `src/cube3d/dragTurn.ts` *(mới, ~130 dòng)*: toán học thuần (không phụ thuộc DOM) nhận `(cubiePos, faceNormal, screenDragVec, camera)` → chiếu vector kéo màn hình lên 2 trục tiếp tuyến của mặt → quyết định đúng `FaceMoveToken` (`U/U'/D/D'/L/L'/R/R'/F/F'/B/B'`) khớp `AXIS_CONVENTION` trong `shared/cubeEngine.ts`. (Chỉ nhận 6 lớp ngoài; kéo hàng giữa bỏ qua hoặc không kích hoạt để tránh xoay nhầm `M/E/S` cho trẻ nhỏ.)
  - `src/cube3d/CubeSceneController.ts` *(~90 dòng thêm)*: gắn `THREE.Raycaster` trên `stickerMeshes`, quản lý pointer single-touch, tạm tắt `controls.enabled` chỉ khi pointer bắt đầu trên sticker, gọi callback `onDragMove(token)` khi vượt ngưỡng 14px, luôn trả `controls.enabled = true` ở `pointerup`/`pointercancel`/multi-touch.
  - `src/components/CubeViewport.tsx` *(~20 dòng sửa)*: thêm prop `onDragMove?: (token: string) => void` và `dragTurnEnabled?: boolean`, đảm bảo không xung đột listener double-tap (`lines 66-127`).
  - `src/App.tsx` + `src/components/FreeSolvePage.tsx` *(~25 dòng sửa)*: nối `onDragMove={enqueueFaceMove}` (tắt khi `busy` / `pendingResult` / đang phát `isPlaying`).
- **Test / Verify cần thêm**:
  - Unit (`tests/unit/drag-turn.test.ts` mới): test đủ 6 mặt × 4 hướng kéo từ nhiều góc camera (mặt trước, xoay 90°, nhìn từ dưới) xác minh token sinh ra khớp `AXIS_CONVENTION` 100% (kéo phải trên hàng trên mặt F → `U'`, kéo lên trên cột phải mặt F → `R`, v.v.).
  - E2E (`tests/e2e/cube-controls-ux.spec.ts` + `tests/e2e/mobile-cube-controls.spec.ts`): chạy lại toàn bộ test cũ đảm bảo không hồi quy kéo xoay camera/double-tap/khóa góc + thêm test kéo trên sticker ở màn Trang chủ & Học làm đổi `data-cube-state` đúng token.
  - Manual: thử thật trên iPhone Safari + Android Chrome + trackpad laptop (kiểm tra pinch-zoom, double-tap, khóa góc).
- **Rủi ro**:
  - Xung đột kéo xoay góc nhìn khi trẻ chạm nhầm vào khối thay vì nền ngoài → cân nhắc câu hỏi mở #2 bên dưới (mặc định trực tiếp hay có nút gạt chế độ).
  - Kẹt `controls.enabled = false` nếu mất `pointerup` ngoài canvas → luôn lắng nghe `pointerup`/`pointercancel` trên `window` và reset trong `finally`/`dispose`.
- **Effort**: 7–9 giờ | **Phụ thuộc**: Nên làm sau **P1d**.

---

## 5. Hạng mục ĐỀ XUẤT BỎ (không đưa vào P1)

| Hạng mục (từ brief đối thủ) | Lý do đề xuất BỎ |
|---|---|
| **2×2 / 4×4** (`rubik-tutor`) | Đổi hoàn toàn mô hình 3×3 (`54 facelets`), solver Kociemba, 16 bài + 28 video; vi phạm ràng buộc "không đổi solver" và loãng định vị sản phẩm cho trẻ <15. |
| **3 ngôn ngữ / i18n** (`cube-coach`) | Chi phí dịch & bảo trì 16 bài + 28 thuật toán + quiz + glossary rất lớn (>30–40h), không phục vụ trực tiếp người dùng hiện tại (trẻ em Việt Nam). |
| **AI giải thích tuỳ chọn** (`cube-coach`) | Phá vỡ kiến trúc 100% client-side offline (cần API key, backend proxy, chi phí và kiểm duyệt an toàn cho trẻ <15). Đã có `ExplanationPanel` + gợi ý 3 bậc deterministic (P1d). |
| **View 2D "vòng tròn" radial** (`cube-puzzle`) | `CubeNet2D` (4×3 + bản mobile) đã đồng bộ 1:1 với 3D và quen thuộc với mọi giáo trình Rubik; thêm kiểu vẽ thứ 3 gây rối trẻ nhỏ, tốn CSS/test không tương xứng. |
| **Paint 3D trực tiếp** (`R-Cube-Solver`) | Tô màu trên lưới 2D (`CubeNet2D`) có Undo/Redo 30 bước, bộ đếm /9, nhìn thấy cả 6 mặt cùng lúc dễ hơn nhiều cho trẻ <15; paint 3D đụng trực tiếp drag-to-turn và OrbitControls. |
| **Keyboard hai tay kiểu csTimer (18–24 phím)** (`cube-coach`) | Phải đổi schema `KeyMap` (hiện 1 phím/mặt + Shift trong `FacePad.tsx:45-109`), quá phức tạp với trẻ mới học. `KeyMapEditor` hiện tại đã đủ dùng. |
| **Đổi colour scheme mặc định ở màn Học/Bấm giờ** (`cube-coach`) | Tô màu + Giải + Camera đã hỗ trợ sơ đồ màu tuỳ ý; đổi màu ở màn Học sẽ làm lệch toàn bộ 28 video MP4 và lời giảng ("chữ thập trắng", "mặt vàng"). |

---

## 6. Vấn đề mở cần Tuan quyết định (tối đa 3 câu hỏi)

1. **P1b — Xử lý 28 video MP4 (~90 MB) khi offline**: Có đồng ý chỉ precache app shell (~1–2 MB, loại `.mp4` khỏi precache) và cache video theo kiểu *xem bài nào lưu bài đó* (giới hạn ~6 video), hay không cache `.mp4` trong SW (khi mất mạng chỉ hiện poster + khối 3D chạy từng bước)? *(Đề xuất: không precache `.mp4`, chỉ cache-on-demand tối đa 6 video có kiểm tra `status === 200`.)*
2. **P1f — Drag-to-turn 3D trên màn hình nhỏ (360–390px)**: Chọn **(A)** Kéo trên sticker = xoay lớp, kéo vùng nền ngoài khối = xoay góc nhìn (giống `cube-puzzle`), hay **(B)** Thêm nút gạt chế độ `"Xoay góc / Kéo mặt"` trên HUD `CubeStage` (mặc định xoay góc như cũ để tránh chạm nhầm)? *(Đề xuất: A trên desktop + nút gạt B hoặc mặc định A nhưng chỉ kích hoạt khi kéo rõ >14px và có thể tắt nhanh bằng nút HUD.)*
3. **P1e — Ký hiệu trong Color-blind mode**: Trên 54 sticker, dùng **chữ cái chuẩn cubing (`U D F B R L`)** (khớp công thức & nhãn tâm hiện có) hay **chữ tắt màu tiếng Việt + hình học (`V T L D Đ C` + chấm/gạch/tam giác)** cho trẻ nhỏ chưa thuộc ký hiệu tiếng Anh? *(Đề xuất: chữ cái chuẩn `U D F B R L` kèm viền/hình phân biệt nhẹ để trẻ học luôn ký hiệu công thức.)*
