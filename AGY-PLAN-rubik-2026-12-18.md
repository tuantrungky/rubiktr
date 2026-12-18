# AGY REVIEW & PLAN — Rubik Trainer (2026-12-18)

> **Vai trò**: `agy` (REVIEW + PLAN). Không implement, không sửa code, không commit.
> **Repo**: `/home/tpine/Documents/13-12-2026/rubik-trainer` (`HEAD = 2e04c97`, Node `v26.8.2`, Vite 8 + React 19 + TS 6 + Three.js 0.187).
> **Bối cảnh working tree**: Bẩn nặng — **127 file thay đổi (+1418 / −31988)** + **12 file untracked** (`rubik-*.tmp.mjs`, `src/components/LessonQuiz.tsx`, `tests/unit/{quiz,zz-audit-edges,zz-audit-fuzz}.test.ts`). Bản build production đang chạy tại `https://127.0.0.1:8600` (`PID 2294760`, `DB_PATH=/tmp/rubik-audit.db`, `dist/` build lúc `Dec 18 09:41`).

---

## MỤC TIÊU (1 câu)

Kiểm toán thực chứng toàn bộ đồng bộ nội dung–3D–video (16 bài), đo đạc UX/layout/a11y bằng Chromium thật trên desktop/mobile, và lập kế hoạch kiến trúc triển khai không-dependency cho tính năng **"Tự do / Free Solve"** nhiều phương án giải (gồm cả mục tiêu dưới 22 bước).

## PHẠM VI / NGOÀI PHẠM VI

- **Trong phạm vi**:
  - Audit A: 16 bài học, 51 step gốc (`HEAD`) vs 72 step hiện tại (working tree), 32 quiz, 28 thuật toán, 28 video MP4 + 28 poster WebP, và toàn bộ component render học tập.
  - Audit B: Đo thật Playwright + `/usr/bin/chromium` + `@axe-core/playwright` ở `1280×900` và `390×844` trên 5 route (`home`, `learn`, `timer`, `history`, `freeplay`) + `home+color-solver`, kèm đề xuất bố cục progressive disclosure cho trẻ em (<15 tuổi).
  - Plan C: Đánh giá `src/solver/solve.ts` bằng benchmark thật, thiết kế kiến trúc multi-plan solver (Theo bài học / Dễ làm / Nhanh / Không tưởng <22 bước), UI 3D/2D + mobile 390, lộ trình file/test/rủi ro/phân công worker, và khôi phục tuân thủ no-browser-storage.
- **Ngoài phạm vi**: Không sửa code, không commit, không thêm tính năng gamification/xã hội ngoài yêu cầu, không thêm thư viện 3D hay public tunnel.

---

## PHẦN A — AUDIT ĐỒNG BỘ HỌC (CÓ BẰNG CHỨNG CHẠY THẬT)

### A.1. Kết quả chạy lệnh kiểm tra thật (không sửa code)

| Lệnh | Kết quả | Chi tiết bằng chứng | Nguồn lỗi |
| --- | --- | --- | --- |
| `npm run test:unit` | **FAIL** (exit 1) | 18/19 file pass, **139/140 test pass**; fail duy nhất `tests/unit/zz-audit-edges.test.ts:46` (`U/D seed 1`) | **Working tree bẩn** — bug trong file test untracked `zz-audit-edges.test.ts:46`: áp `solution` lên `target` (khối đã solved) thay vì lên `swapped`! `solveCube` không sai ở case này. |
| `npm run test:integration` | **PASS** (exit 0) | 2/2 file, **7/7 test pass** (209ms) | — |
| `npm run lint` | **FAIL** (exit 1) | **3 lỗi / 0 cảnh báo** ở `rubik-timer2.tmp.mjs:15`, `rubik-ui-audit.tmp.mjs:61`, `rubik-ui-audit2.tmp.mjs:61` (tracked `src/`/`shared/`/`server/` có 0 lỗi) | **Working tree bẩn** (3 script tạm untracked ở root). |
| `npm run typecheck` | **PASS** (exit 0) | `tsc -p tsconfig.json --noEmit && tsc -p tsconfig.server.json --noEmit` sạch | — |
| `npm run check:storage` | **PASS GIẢ TẠO** (exit 0) | Script báo `OK`, nhưng **vi phạm thật ràng buộc no-browser-storage**! `src/App.tsx:67,76,100,394,402-408` và `index.html:16` dùng `localStorage` (`rubik-theme`, `rubik-keymap`, `rubik-lessonStepIndex`, `rubik-timerScramble`, `rubik-guideDismissed`). Lý do lọt: `scripts/check-no-browser-storage.mjs:48` whitelist mọi dòng có chuỗi `rubik-` và không quét `index.html`. | **Có sẵn từ HEAD** (`rubik-keymap/lessonStepIndex/timerScramble/guideDismissed`) + **nặng thêm ở working tree bẩn** (`rubik-theme` ở `src/App.tsx` & `index.html`). |

### A.2. Các lỗi hệ thống xuyên suốt (Root Causes)

1. **LỆCH VIDEO 28/28 (NGHIÊM TRỌNG — có sẵn từ HEAD, chưa được sửa ở working tree)**:
   - **Bằng chứng**: Đọc `videos-src/rubik-batch/algo-sune/pose-model.js:302-320` và `algo-config.js` + trích frame bằng `ffmpeg` (`sune_10.png`, `ycross_10.png`, `new_rh_15.png`, `poster_sune.png`).
   - `tools/batch-videos.mjs` không xuất `setupMoves` vào `algo-config.js`; `poseAt(t)` luôn gọi `createCubies()` (khối 100% solved) rồi chạy `ALGO.notation`. Kết quả: **28/28 video MP4 và 28/28 poster WebP đều bắt đầu từ khối ĐÃ GIẢI và PHÁ khối**, ngược hoàn toàn với `CubeViewport` 3D bên cạnh (bắt đầu từ `demo.setupMoves` chưa giải và **GIẢI** khối).
   - Ngoài ra, ở **working tree bẩn**, 5 video (`algo-final-corners`, `algo-left-hand`, `algo-niklas`, `algo-notation-demo`, `algo-right-hand`) được render lại vào `videos/*.mp4` (Dec 16 15:33–15:34) **nhưng không copy sang `src/assets/videos/*.mp4`** (nơi `src/components/AlgorithmDemoMedia.tsx:4-5` thực sự bundle, timestamp cũ Dec 16 08:39, kích thước khác nhau; SSIM cho thấy chỉ lệch nhẹ cuối video 44–235 frame vì `algo-config.js` vẫn không có `setupMoves`!), và `src/assets/videos/posters/*.webp` cũng không được tạo lại. File thừa `videos/sexy-move.mp4` (1.76 MB) không dùng.
2. **9/28 VIDEO (~36 MB TRONG `dist/assets/`) KHÔNG THỂ MỞ ĐƯỢC TRONG UI (có sẵn từ HEAD)**:
   - `src/App.tsx:1513-1523` chỉ render `<AlgorithmDemoMedia>` theo `currentDemo.algorithm` của bước đang chọn.
   - `adv-3-oll-2look` khai báo 10 `algorithmIds` nhưng chỉ 4 bước gắn `algorithmId` ⇒ **6 video bị chôn chết**: `algo-antisune`, `algo-oll-h`, `algo-oll-pi`, `algo-oll-u`, `algo-oll-t`, `algo-oll-l`.
   - `adv-4-pll-2look` khai báo 6 `algorithmIds` nhưng chỉ 3 bước gắn `algorithmId` ⇒ **3 video bị chôn chết**: `algo-y-perm`, `algo-ub-perm`, `algo-z-perm`.
3. **FACEPAD KHÔNG KHỚP KÝ HIỆU `2`, WIDE (`f/r`), SLICE (`M`) TRONG 9/16 BÀI (có sẵn từ HEAD)**:
   - `src/components/FacePad.tsx:4-17` chỉ có 12 nút `U/U'/D/D'/L/L'/R/R'/F/F'/B/B'`, không có `R2/U2/F2/B2/L2`, `f/f'/r/r'`, `M'/M2`.
   - `src/App.tsx:717-725` so khớp chính xác chuỗi `token === learnMoves[moveIndex]?.token`. Khi tới bước `R2` (ví dụ `basic-1-step-2`), **không nút nào được tô đỏ**, và nếu bé bấm `R` hai lần (dù `FacePad.tsx:203` ghi *"Bấm cùng một phím hai lần = xoay nửa vòng"*!), app lập tức nhảy `setFreeCube(true)` báo lệch bài học!
4. **SỐ STEP THAY ĐỔI 51 → 72 & `getStepDemo` BỎ QUA `setupMoves` (working tree bẩn)**:
   - `HEAD` có **51 step**; working tree thêm **21 `case-*` step** ở 7 bài cơ bản thành **72 step** (cập nhật trong `tests/unit/saq-curriculum-check.test.ts:98`).
   - Tại `shared/curriculum.ts:1840-1847`, `getStepDemo` ưu tiên nhánh `if (step.moves?.trim())` và chỉ dùng `step.setup`, **bỏ qua `algo.setupMoves`**. Hậu quả: `basic-1-step-2` có cả `moves` lẫn `algorithmId: 'algo-notation-demo'` nhưng không có `step.setup` ⇒ khối 3D khởi đầu **SOLVED** thay vì `inverseSetup`!
5. **KHÔNG CÓ VIEW 2D TRONG MÀN HỌC (có sẵn từ HEAD)**:
   - `FaceletEditor` chỉ xuất hiện trong Home → "Giải theo màu"; `face-legend-net` chỉ là bảng chú giải tĩnh 6 màu trong "Cài đặt nâng cao". Màn `learn` chỉ có 3D WebGL + video MP4 (và video bị lazy-load đen sì ở `readyState=0` khi chưa cuộn tới vì trang quá dài).

### A.3. Bảng kiểm toán từng bài (16 bài / 72 step hiện tại / 32 quiz)

> **Cách kiểm chứng đã chạy**: (1) Script Node compile `shared/{curriculum,cubeEngine,notation}.ts` kiểm tra mọi step (`setup` + `moves`/`algorithmId`), trạng thái mặt `U/D/F/R/B/L` trước & sau bước; (2) `ffprobe` + SHA-256 + `ffmpeg` SSIM & trích khung hình trên 28 MP4 (`videos/` vs `src/assets/videos/`) + 28 WebP posters; (3) Playwright kiểm tra render thật trên `https://127.0.0.1:8600`.
> **Metadata video chung**: Cả 28/28 MP4 có codec `h264`, `1280×720`, `30fps`, duration đúng công thức `1.0 + n*1.4 + 1.4` giây (`6.6s` đến `26.2s`); 28/28 poster WebP đều `640×360` (tất cả chụp từ khối solved lúc đầu).

| # | Bài (`lesson.id`) | Steps (HEAD→WT) | Quiz | Video gắn UI | Kết luận | Chi tiết lệch / thiếu / file:dòng & phân loại nguồn |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | `basic-1-notation` | 3 → **10** | 2 | `algo-notation-demo` (20.6s) | **LỆCH** | **(WT)** `shared/curriculum.ts:527-534` + `:1840-1847`: `basic-1-step-2` có `moves` nhưng thiếu `setup` ⇒ 3D mở ở `solved` dù `algo-notation-demo.setupMoves` khác rỗng. **(WT)** `basic-1-case-demo` (L593) ghi *"chuỗi **14** nước"* nhưng thực tế **13 nước** (`R R' ... B B' R2`). **(WT)** `videos/algo-notation-demo.mp4` chưa sync sang `src/assets/videos/`. **(HEAD)** Video mở từ khối solved; `FacePad` không xử lý được `R2` ở bước 13. |
| 2 | `basic-2-white-cross` | 3 → **5** | 2 | `algo-cross-flip` (8.0s), `algo-cross-land` (8.0s) | **LỆCH** | **(WT)** `basic-2-step-1` (L645-647) dạy *Bông hoa cúc (4 cánh trắng quanh tâm vàng)* nhưng `setup: "U L U' F"` cho mặt U `[["U","U","U"],["U","U","U"],["F","F","D"]]` — **0 cánh trắng**! **(HEAD)** `basic-2-step-2` (L653) viết *"lật cạnh lên quanh tâm vàng"* nhưng `algo-cross-flip` (L122) và 3D thực tế lại đưa cạnh **xuống mặt D (solved)**. **(HEAD)** Cả 2 video mở từ khối solved (lệch 3D); `FacePad` không gõ được `F2/R2/B2/L2`. **(WT)** Lỗi đánh máy L677 `"đưa4"`. |
| 3 | `basic-3-first-corners` | 3 → **6** | 2 | `algo-right-hand` (8.0s), `algo-left-hand` (8.0s) | **LỆCH** | **(WT)** `algo-right-hand`/`algo-left-hand` đổi `setupMoves` sang không-rỗng (L87, L103) nên 3D mở ở thế lệch; **video ở `src/assets/videos/` vẫn bản cũ** (chưa copy từ `videos/`) và cả bản mới trong `videos/` vẫn mở từ khối solved (`pose-model.js:303`). **(WT)** Lỗi đánh máy L773 `"với3"`. 3 case mới (L754-776) đúng toán về `solved`. |
| 4 | `basic-4-second-edges` | 3 → **5** | 2 | `algo-second-layer-right` (13.6s), `algo-second-layer-left` (13.6s) | **LỆCH (video)** | Text + 3D `setup`/`moves` + 2 quiz **đồng bộ chuẩn** (kiểm chứng `CubeEngine`: trước bước có chữ T ngược ở F, sau bước đạt `F2L`/`SOLVED`). **(HEAD)** Lệch duy nhất: 2 video MP4 mở từ khối solved nên phá tầng 2 thay vì lắp vào khe. |
| 5 | `basic-5-yellow-cross` | 3 → **6** | 2 | `algo-yellow-cross` (10.8s) | **LỆCH** | **(WT + HEAD)** `basic-5-case-l` (L935) ghi *"Đặt chữ L ở **góc9 giờ**. Chạy `f R U R' U' f'`. Kiểm tra: chữ L thành thanh ngang rồi thành chữ thập"* — **SAI TOÁN RUBIK**: `CubeEngine` chứng minh `setup: "f U R U' R' f'"` đặt chữ L ở **3–6 giờ (trước–phải)** và giải **trực tiếp** thành chữ thập trong 1 công thức; đặt ở **9 giờ** rồi chạy `f R U R' U' f'` ra **thế chấm (0 cạnh vàng)**! (Đặt 9 giờ chỉ đúng với `F` thường, không phải `f` rộng). **(HEAD)** Video `algo-yellow-cross.mp4` mở từ mặt vàng đã solved; `FacePad` không có nút `f`/`f'`. |
| 6 | `basic-6-yellow-align` | 3 → **5** | 2 | `algo-sune` (12.2s), `algo-niklas` (13.6s) | **LỆCH** | **(HEAD)** `basic-6-step-1` (L990) dạy Sune để *xếp cạnh vàng* và bảo *"giữ cạnh đúng ở **phía sau**"* — `CubeEngine` chứng minh 1 lần `R U R' U R U2 R'` giữ cố định cạnh **trước (UF)**, di chuyển cạnh sau (UB); hơn nữa demo 3D `algo-sune` lại hiển thị thế OLL góc bị lật thay vì thế cạnh! **(HEAD + WT)** `basic-6-step-2` (L998) & `basic-6-case-niklas` (L1020) ghi *"Đặt góc đúng ở **sau–phải**"* — `CubeEngine` chứng minh `U R U' L' U R' U' L` giữ cố định góc **trước–phải (UFR)**, làm dịch chuyển góc sau–phải (UBR)! **(HEAD + WT)** Video `algo-sune` & `algo-niklas` mở từ khối solved (`videos/algo-niklas.mp4` chưa sync sang `src/assets/videos/`); `FacePad` thiếu `U2`. |
| 7 | `basic-7-final-solve` | 3 → **5** | 2 | `algo-final-corners` (8.0s) | **LỆCH NGHIÊM TRỌNG** | **(WT)** `basic-7-case-ua` (L1105-1111) viết **SAI HOÀN TOÀN BẢN CHẤT**: tiêu đề *"Case: đổi vị trí **3 góc** bằng U-Perm"*, body *"hoán vị **3 góc** tầng cuối"*, hint *"chỉ **đổi3 góc**"*. `CubeEngine` chứng minh `setup`/`moves` Ua-Perm chỉ hoán vị **3 CẠNH** (`F[0]=['F','R','F']`, 4 góc đứng yên!), mâu thuẫn chính `algo-ua-perm` (L439). **(WT)** Lỗi đánh máy L1099 `"cả6"`, L1108 `"đổi3"`; `videos/algo-final-corners.mp4` chưa sync sang `src/assets/videos/`. **(HEAD)** Video mở từ solved; `FacePad` thiếu `R2`. |
| 8 | `inter-1-finger-tricks` | 3 → 3 | 2 | `algo-right-hand`, `algo-left-hand` | **LỆCH (video)** | Text + 3D + 2 quiz khớp nhau (bài luyện trigger). **(WT + HEAD)** Video `algo-right-hand`/`algo-left-hand` ở `src/assets/videos/` chưa sync và mở từ khối solved, lệch trạng thái đầu với 3D (`setupMoves` mới ở WT). |
| 9 | `inter-2-f2l-intro` | 4 → 4 | 2 | `algo-f2l-pair-1/2/3` (6.6s ×3) | **LỆCH (video)** | Text + 3D + 2 quiz đồng bộ (cả 3 cặp `R U' R'`, `R U R'`, `F' U' F` đều từ `inverseSetup` → `SOLVED`). **(HEAD)** Cả 3 video MP4 bắt đầu từ khối solved (rút cặp ra thay vì ghép cặp vào khe). |
| 10 | `inter-3-lookahead` | 3 → 3 | 2 | `algo-right-hand` | **LỆCH (video)** | Text + 3D + 2 quiz đồng bộ (`step-3` text-only `setup=(none)`). **(WT + HEAD)** Video `algo-right-hand` mở từ solved, lệch 3D setup mới. |
| 11 | `inter-4-efficiency` | 3 → 3 | 2 | `algo-left-hand`, `algo-right-hand` | **LỆCH (video)** | Text + 3D + 2 quiz đồng bộ. **(WT + HEAD)** 2 video mở từ solved, chưa sync từ `videos/`. |
| 12 | `inter-5-common-mistakes` | 3 → 3 | 2 | `algo-final-corners`, `algo-right-hand` | **LỆCH (video)** | Text + 3D + 2 quiz đồng bộ. **(WT + HEAD)** 2 video mở từ solved, chưa sync từ `videos/`. |
| 13 | `adv-1-cfop-overview` | 3 → 3 | 2 | `algo-right-hand`, `algo-sune` | **LỆCH (video)** | Text tổng quan + 2 quiz đồng bộ (`step-1` mượn `algo-right-hand`, `step-3` mượn `algo-sune` minh hoạ; `step-2` text-only). **(HEAD)** Video mở từ solved; `FacePad` thiếu `U2`. |
| 14 | `adv-2-cross-bottom` | 3 → 3 | 2 | `algo-cross-flip`, `algo-cross-land` | **LỆCH (video + FacePad)** | Text + 3D + 2 quiz hợp lý cho Cross mặt D (khác bài 2, bài này thực sự làm Cross thẳng ở D nên `algo-cross-flip` khớp ngữ cảnh hơn). **(HEAD)** 2 video mở từ solved; `FacePad` không có nút `F2/R2/B2/L2`. |
| 15 | `adv-3-oll-2look` | 4 → 4 | 2 | 4/10 video (`yellow-cross`, `oll-cross-l`, `sune`, `oll-cross-dot`) | **LỆCH + THIẾU VIDEO TRÊN UI** | **(HEAD)** **6/10 video bị ẩn hoàn toàn khỏi UI**: `algo-antisune`, `algo-oll-h`, `algo-oll-pi`, `algo-oll-u`, `algo-oll-t`, `algo-oll-l` (có file trong `src/assets/videos/` nhưng không có bước/selector nào cho bé chọn xem!). **(HEAD)** `adv-3-step-2` (L1637) + `algo-oll-cross-l` (L196-197) lặp lại **lỗi góc 9 giờ** cho `f R U R' U' f'` (thực tế cần 3–6 giờ). **(HEAD)** 4 video hiện được đều mở từ solved; `FacePad` thiếu `f/f'/r/r'/U2/R2`. |
| 16 | `adv-4-pll-2look` | 4 → 4 | 2 | 3/6 video (`t-perm`, `ua-perm`, `h-perm`) | **LỆCH + THIẾU VIDEO TRÊN UI** | **(HEAD)** **3/6 video bị ẩn hoàn toàn khỏi UI**: `algo-y-perm`, `algo-ub-perm`, `algo-z-perm`. (`adv-4-step-1` kiểm chứng đúng: T-Perm setup đặt đèn pha ở mặt L khớp text *"Đặt đèn pha bên trái"*). **(HEAD)** 3 video hiện được đều mở từ solved; `FacePad` thiếu `M2/M'/U2/R2`. |

**Tổng kết Phần A**:
- **0/16 bài đồng bộ hoàn toàn** (do lỗi gốc 28/28 video mở từ khối solved trong `pose-model.js:303` + `tools/batch-videos.mjs`).
- **7/16 bài lệch cả nội dung text/toán học với 3D** (`basic-1`, `basic-2`, `basic-3`, `basic-5`, `basic-6`, `basic-7`, `adv-3`).
- **2/16 bài thiếu khả năng truy cập video đã build** (`adv-3`: thiếu 6 video; `adv-4`: thiếu 3 video).
- **32/32 quiz** khớp đáp án đúng (`tests/unit/saq-curriculum-check.test.ts` pass), không có câu hỏi sai đáp án; nhưng nên thêm `LessonQuiz` vào tiến độ server thay vì reset mỗi lần đổi bài.

---

## PHẦN B — AUDIT UX / LAYOUT (ĐO THẬT BẰNG PLAYWRIGHT + CHROMIUM + AXE)

### B.1. Bảng số đo thực tế trên `https://127.0.0.1:8600`

Môi trường: `/usr/bin/chromium` headless (SwiftShader WebGL), `@axe-core/playwright`, **0 `console.error`, 0 `pageerror`, 0 failed network request (4xx/5xx)** trên cả 2 viewport.

| Route | Viewport | `scrollH` (tỉ lệ `×vh`) | Tràn ngang (`scrollW > vw`) | Interactive hiển thị | Tap target `<44×44` | Chữ nhỏ nhất / số node `<14px` | Axe violations |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `home` | 1280×900 | **1885px** (2.09×) | Không (1280) | 41 | 0 | **13.3px** / 70 | **12 serious** (`label-content-name-mismatch`) |
| `home` | 390×844 | **2459px** (2.91×) | Không (390) | 41 | 0 | **13.3px** / 70 | **12 serious** (`label-content-name-mismatch`) |
| `home+color-solver` | 1280×900 | **3132px** (3.48×) | Không | — | 0 | — | **19 serious** + **1 moderate** (`heading-order` `h4` nhảy cóc `h3`) |
| `home+color-solver` | 390×844 | **3764px** (4.46×) | Không | — | 0 | — | **19 serious** + **1 moderate** (`heading-order`) |
| `learn` (`basic-1 step-2`) | 1280×900 | **2390px** (2.66×) | Không (1280) | **106** | **4** (`input` 18×18 ×2; `summary` 436×24 ×2) | **12.0px** / **142** | **12 serious** (`label-content-name-mismatch`) |
| `learn` (`basic-1 step-2`) | 390×844 | **4365px** (**5.17×**) | Không (390) | **106** | **4** (`input` 18×18 ×2; `summary` 324×24 ×2) | **12.0px** / **142** | **12 serious** (`label-content-name-mismatch`) |
| `timer` | 1280×900 | **1369px** (1.52×) | Không (1280) | 30 | 0 | **12.5px** / 59 | **13 serious** (`label-content-name-mismatch`, gồm TimerDisplay) |
| `timer` | 390×844 | **1774px** (2.10×) | Không (390) | 30 | 0 | **12.5px** / 59 | **13 serious** (`label-content-name-mismatch`) |
| `history` | 1280×900 | **900px** (1.00×) | Không (1280) | 9 | 0 | **13.3px** / 12 | **0** |
| `history` | 390×844 | **844px** (1.00×) | Không (390) | 9 | 0 | **13.3px** / 12 | **0** |
| `freeplay` | 1280×900 | **1350px** (1.50×) | Không (1280) | 29 | 0 | **13.3px** / 52 | **12 serious** (`label-content-name-mismatch`) |
| `freeplay` | 390×844 | **1559px** (1.85×) | Không (390) | 29 | 0 | **13.3px** / 52 | **12 serious** (`label-content-name-mismatch`) |

### B.2. Phân tích trực quan & nguyên nhân phình trang (cho trẻ <15 tuổi)

1. **Màn `learn` quá dài và rối (4365px / 106 nút trên 390×844)**:
   - `.viewport-card` chiếm **1542px** vì hiển thị cùng lúc `CubeViewport` (300px) + `cubeHint` + `FacePad` (402px) + **cả `AlgorithmScrambleBar` lẫn `StepIndicator` lặp y hệt cùng 13 bước cạnh nhau**!
   - `.learn-panel` chiếm **2575px** vì: (a) `.lesson-stage-list` mở sẵn **toàn bộ 7 thẻ bài Cơ bản (745px)** ngay trên đầu, đẩy bài đang học xuống y > 2400px; (b) `basic-1` có **10 tab bước** xếp dọc; (c) `<LessonQuiz>` (**437px**) luôn bung mở ở MỌI bước kể cả bước 1; (d) `<AlgorithmDemoMedia>` nằm quá sâu nên `IntersectionObserver` không kích hoạt → khung video hiện **màu đen `0:00`** trên màn hình đầu (`readyState=0`).
2. **Màn `home` đẩy khối 3D xuống khỏi màn hình đầu mobile**:
   - Trên 390×844: `.app-header` (132px) + `.home-hero` (344px) + `.guide-card` (257px) = **733px** trước khi thấy khối 3D! Dưới cùng còn `.feature-grid` (379px thẻ giới thiệu kiểu landing page).
3. **Màn `freeplay` bị "mồ côi" & copy-paste chữ**:
   - Không có nút `Tự do` trên thanh nav (chỉ vào được từ nút trên Home) ⇒ trên bottom nav mobile không có tab nào active.
   - `src/App.tsx:1712` hiển thị `"✓ Khối 3D đang khớp với bài học"` (nhầm copy từ màn Học!).
   - `FacePad` hiện nhãn phím tắt `Shift+W/A/S/D/F/X` ngay cả trên mobile `390px`, làm tăng chiều cao `.face-pad` từ 402px lên **489px**.
4. **Chữ nút & nhãn nhỏ (<14px) do CSS reset thiếu `font-size: inherit`**:
   - `src/styles/global.css:27-32` đặt `button { font-family: inherit; }` nhưng **không đặt `font-size: inherit`** ⇒ Chromium rơi về mặc định UA **13.33px** cho `.nav-button`, `.sound-toggle`, `.button`. `.step-dot` là 12px (`0.75rem`), `.step-summary` là 12.5px (`0.78rem`).
5. **Lỗi Axe `label-content-name-mismatch` (12–19 nút serious)**:
   - `FacePad.tsx:159,175,179`: visible text là `"U U Trên"` (trùng chữ `U` giữa `.face-pad-token` và `.face-pad-name`) nhưng `aria-label` là `"Xoay mặt U Trên U..."` ⇒ không chứa chuỗi con `"U U Trên"`. Sửa: bỏ lặp chữ cái ở `.face-pad-name` (`"Trên"`, `"Dưới"`, ...) và cho `aria-label` chứa đúng `"{token} {name}"`, hoặc dùng `aria-hidden` trên text phụ trang trí + `sr-only`.
   - `FaceletEditor.tsx:187,200-201`: `aria-label="Chọn màu Vàng"` thiếu phần đếm `9/9` đang hiện → đổi thành `aria-label="Chọn màu Vàng (${counts[color]}/9)"` (hoặc đặt `aria-hidden="true"` lên `.palette-count` và mô tả bằng `aria-describedby`).
   - `FaceletEditor.tsx:231`: đổi `<h4>` thành `<h3>` (hoặc truyền `headingLevel`) để hết lỗi `heading-order`.
   - `TimerDisplay.tsx`: đảm bảo `aria-label` chứa đúng text hiển thị hoặc bỏ `aria-label` thừa để screen reader đọc trực tiếp nội dung nút.

### B.3. Đề xuất bố cục & Progressive Disclosure (cụ thể từng block & trigger)

| Route | Block HIỆN mặc định (ưu tiên trên màn đầu) | Block ẨN mặc định | Trigger để mở | Hiệu quả dự kiến (mobile 390) |
| --- | --- | --- | --- | --- |
| **Toàn app** | Header 1 dòng gọn (tên app + 5 tab nav: `Trang chủ`, `Học`, `Tự do`, `Bấm giờ`, `Lịch sử`), chữ nút `>=15px`, tap target `>=48px` trên mobile. | Bộ chọn Theme (`Sáng/Tối/Neon`) + Âm thanh trên mobile gọn vào 1 nút `⚙️ Cài đặt` (popover) thay vì chiếm hàng 2 (56px) trong header; trên desktop giữ 1 hàng. | Nút `⚙️` góc phải header (mobile). | Header mobile 132px → **~64px** (−68px trên mọi trang). |
| **Home** | Hero rút gọn 1 dòng tiêu đề + 3 nút hành động (`Học bài`, `Tự do`, `Bấm giờ`) + Khối 3D + `ControlBar` + `FacePad` (ẩn `<kbd>` trên thiết bị chạm `@media (hover: none)`). | (1) `guide-card` chỉ hiện lần đầu (như hiện tại) dạng gọn 1 dòng; (2) `Cài đặt nâng cao` (`KeyMapEditor`, sơ đồ mặt) giữ `<details>` đóng; (3) bỏ `.feature-grid` marketing trùng lặp; (4) bỏ bảng "Giải theo màu" nhúng dài 1300px khỏi Home — nút dẫn thẳng sang tab **Tự do (chế độ Tô màu 2D)**. | Click `Cài đặt nâng cao` / click tab `Tự do`. | Home mobile 2459px → **~1250px** (~1.5×vh); khối 3D thấy ngay màn đầu! |
| **Learn** | (1) Thanh chọn bài gọn 1 dòng: `[Bài 1/16: Làm quen Rubik ▼]` (hiển thị tiến độ); (2) Khối 3D + `Phát / Lùi / Tiến / Đặt lại` + dải chip thuật toán (gộp `StepIndicator` vào `AlgorithmScrambleBar`: chỉ 1 thanh tiến độ + chip move, **bỏ chấm tròn lặp**); (3) Nội dung bước hiện tại (Mục tiêu + Cách làm) + `FacePad` gọn 2×6 hoặc 4×3; (4) Dải pill bước cuộn ngang (`overflow-x: auto`, 1 hàng, không xếp dọc 10 dòng!). | (1) Danh sách 16 bài (`.lesson-stage-list` 745px) ẩn trong drawer/collapsible; (2) `Quiz bài học` (437px) ẩn sau nút `"📝 Làm Quiz (0/2)"` (tự gợi ý mở ở bước cuối); (3) `Video minh hoạ` (261px) ẩn sau nút `"🎬 Xem video mẫu"` (load ngay khi bấm — hết lỗi khung đen `readyState=0`!); (4) `AxisDemoPanel` + tốc độ/nhãn mặt giữ trong `<details>` (`summary` `min-height: 44px`). | (1) Nút `Đổi bài (1/16) ▼`; (2) Nút `📝 Làm Quiz`; (3) Nút `🎬 Xem video mẫu`; (4) `<details>` với `min-height: 44px`. | Learn mobile 4365px → **~1450px** (~1.7×vh); nút hiển thị 106 → **~32**. |
| **Timer** | Khối 3D + Scramble 1 dòng + Đồng hồ lớn (`TimerDisplay`) + 2 chỉ số chính (`Tốt nhất`, `Số lần`). | `FacePad` trên Timer ẩn mặc định (trên Timer người chơi chủ yếu dùng Rubik thật + đồng hồ, hoặc bấm mở xoay thử); `Ao5/Ao12/Trung bình` giữ trong `<details>`. | Nút `"🎮 Hiện nút xoay khối"` (`aria-expanded`). | Timer mobile 1774px → **~950px** (~1.1×vh). |
| **Freeplay / Tự do** | Xem kiến trúc chi tiết Phần C.3 (mục tiêu mobile ≤ 1550px). | Full danh sách bước text + so sánh chi tiết mọi phương án + bảng tô màu 2D (chỉ hiện khi chọn tab `Tô màu 2D`). | Segmented tab + accordion từng giai đoạn. | ≤ 1.85×vh trên mobile 390. |

**Cải tiến Typography & Touch cho trẻ em (áp dụng toàn app)**:
- `src/styles/global.css`: thêm `font-size: inherit;` cho `button`, nâng cỡ chữ nút chính `>= 15px–16px`, `.muted` / `.eyebrow` tối thiểu `14px` (`0.875rem`), `.step-dot` / chip move `>= 15px` bold.
- Mọi `<summary>` và `<label>` chứa checkbox phải có `min-height: 44px` (`display: inline-flex; align-items: center;`).

---

## PHẦN C — KẾ HOẠCH TÍNH NĂNG MỚI: "TỰ DO / FREE SOLVE"

### C.1. Đánh giá solver hiện tại (`src/solver/solve.ts`) & thiết kế Multi-Plan Solver

**Kết quả benchmark thực tế trên `src/solver/solve.ts` (50 scramble WCA 20 bước, Node 26)**:
- **Số nước giải**: `min = 86`, `p50 = 133`, `avg = 134.9`, `p95 = 173`, `max = 182` bước.
- **Thời gian chạy**: `min = 0.3ms`, `p50 = 1.2ms`, `avg = 10.0ms`, `p95 = 2.6ms`, `max = 439.9ms` (lần đầu khởi tạo bảng BFS Cross mất ~435ms, các lần sau ~1.2ms).
- **Hạn chế hiện tại**:
  1. Chỉ trả một mảng phẳng `MoveToken[]`, không có ranh giới giai đoạn (stage) để giải thích từng bước theo bài học.
  2. Không sinh được nhiều chiến lược (chỉ 1 thuật toán Beginner cố định).
  3. Không thể đạt <22 bước (trung bình 135 bước).
  4. Chạy đồng bộ trên main thread (nếu chạy tìm kiếm sâu sẽ đơ UI/animation WebGL).
- **Điểm mạnh tái dùng được**:
  - `validateSolvable` + `parseCubies` + `deriveScheme` + `canonicalize` (`src/solver/solve.ts:53-309`) đã kiểm chứng đầy đủ mọi bất biến vật lý của Rubik 3×3 (54 ô, mỗi màu 9 ô, 6 tâm hợp lệ không trùng đối diện, tổng hướng góc `≡ 0 mod 3`, tổng hướng cạnh `≡ 0 mod 2`, tính chẵn lẻ hoán vị góc = cạnh) kèm thông điệp lỗi tiếng Việt thân thiện!
  - `shared/cubeEngine.ts`, `shared/notation.ts`, `shared/scramble.ts`, `shared/curriculum.ts` hoàn toàn thuần TS, không phụ thuộc DOM/Three.js — tái dùng được trực tiếp trong Web Worker!

#### Kiến trúc Multi-Plan Solver — **0 dependency ngoài**, chạy Web Worker

Tách tầng solver thành module sạch trong `src/solver/` với kiểu dữ liệu chung `SolvePlan`:

```ts
export type PlanKind = 'lesson' | 'easy' | 'fast' | 'impossible'

export interface SolveStage {
  readonly id: string
  readonly title: string           // VD: "Bước 1: Tạo Chữ thập trắng"
  readonly explanation: string     // Giải thích ngắn tiếng Việt đúng bài học
  readonly lessonId?: string       // Liên kết trực tiếp sang bài trong shared/curriculum.ts
  readonly algorithmId?: string    // Nếu khớp công thức trong ALGORITHMS
  readonly startIndex: number      // Chỉ số bước bắt đầu trong moves[] (inclusive)
  readonly endIndex: number        // Chỉ số bước kết thúc trong moves[] (exclusive)
}

export interface SolvePlan {
  readonly kind: PlanKind
  readonly label: string           // "Theo bài học" | "Dễ làm" | "Nhanh" | "Không tưởng (<22)"
  readonly moves: readonly string[]
  readonly moveCount: number       // Half-Turn Metric (HTM)
  readonly stages: readonly SolveStage[]
  readonly elapsedMs: number
  readonly guaranteedUnder22: boolean
  readonly note?: string           // VD: "Gần tối ưu (hết 2s)" nếu trường hợp hiếm >= 22 bước
}
```

**Chi tiết thuật toán, độ dài, thời gian & giới hạn của 4 phương án**:

| Phương án (`kind`) | Thuật toán | Số nước (HTM) | Thời gian | Giải thích theo bài học |
| --- | --- | --- | --- | --- |
| 1. **Theo bài học** (`lesson`) | Refactor `src/solver/solve.ts` trả về từng stage thay vì chỉ `output[]`: Cross mặt D (`basic-2`) → 4 góc tầng 1 bằng Tay phải/Tay trái (`basic-3`) → 4 cạnh tầng 2 (`basic-4`) → Chữ thập vàng (`basic-5`) → Mặt vàng Sune (`basic-6`) → Xếp góc/cạnh (`basic-6`/`adv-4`). Không rút gọn xuyên ranh giới stage để giữ nguyên cấu trúc công thức bé nhận ra. | **85–150** bước | **< 5ms** (sau warm-up) | Từng stage trỏ đúng `basic-2` → `basic-7`, nêu rõ công thức đang dùng (`R U R' U'`, `F R U R' U' F'`, `Sune`...). |
| 2. **Dễ làm** (`easy`) | **CFOP 2-Look gọn**: Cross tối ưu ≤8 bước (`adv-2`) → F2L trực giác tối ưu chọn cặp ngắn nhất bằng BFS cục bộ ≤7 bước theo từng khe không phá khe đã xong (`inter-2`) → 2-Look OLL dùng đúng 10 công thức trong `shared/curriculum.ts` (`adv-3`, tra bảng theo 57 OLL mask → tối đa 2 công thức) → 2-Look PLL dùng đúng 6 công thức trong `shared/curriculum.ts` (`adv-4`: T/Y-Perm + Ua/Ub/H/Z-Perm). | **55–85** bước | **10–40ms** | Gắn trực tiếp `adv-2`, `inter-2`, `adv-3`, `adv-4` + tên hình nhận diện (Chữ L, Con cá Sune, Đèn pha T-Perm, Ua-Perm). |
| 3. **Nhanh** (`fast`) | **Kociemba Two-Phase thuần TS** trong Web Worker, dừng sớm ngay khi đạt nghiệm đầu tiên `≤ 25` bước hoặc hết ngân sách `timeBudgetMs = 150ms`. | **20–26** bước | **15–150ms** | 2 stage rõ ràng: (1) *Đưa khối về trạng thái cân bằng G1* (định hướng hết góc/cạnh & gom 4 cạnh giữa); (2) *Hoàn thiện nhanh bằng nửa vòng mặt bên + U/D*. |
| 4. **Không tưởng (<22 bước)** (`impossible`) | **Tầng 1 (Scramble ngắn)**: Bidirectional BFS / IDA* độ sâu `≤ 7` (<20ms) ⇒ **tối ưu tuyệt đối 1–7 nước** nếu bé chỉ xoay vài mặt.<br>**Tầng 2 (Scramble tổng quát)**: Kociemba Two-Phase iterative deepening trong Web Worker (`maxTotal` giảm dần, `timeBudgetMs = 2000ms`, có hỗ trợ huỷ job cũ ngay khi khối đổi). Bảng tỉa (pruning tables): Phase 1 `twist(2187)×slice(495)` + `flip(2048)×slice(495)` (~2.1 MB) & Phase 2 `corner(40320)×sliceP(24)` + `udEdge(40320)×sliceP(24)` (~1.9 MB) ⇒ **tổng RAM Worker ~10–12 MB**, dựng 1 lần mất **~250–450ms** (warm ngay khi vào tab `Tự do`). | **≤ 21 bước** (>98% WCA scrambles; trung bình ~19–20 bước) | **100ms–2000ms** (không đơ UI nhờ Worker) | 2 stage Phase 1 + Phase 2 kèm giải thích trực quan cho bé tại sao máy giải ngắn hơn người (nhìn cùng lúc cả 6 mặt, không giải từng tầng) + gợi ý so sánh với cách *Theo bài học*. |

**Giới hạn & xử lý trung thực**:
- **Không khẳng định "optimal tuyệt đối"** cho mọi trạng thái 20 nước (vì God's Number optimal solver tốn hàng chục giây tới phút và >100 MB RAM). Kociemba Two-Phase tìm nghiệm **gần tối ưu ≤ 21 HTM moves** trong ≤ 2 giây cho >98% scramble ngẫu nhiên.
- Với ~1–2% thế cực khó mà 2 giây mới xuống tới 22–23 bước: hiển thị trung thực chip `"22 bước (gần tối ưu)"` + nút `"Tìm ngắn hơn (+3s)"` để chạy tiếp trong Worker; **tuyệt đối không treo trình duyệt hay giả mạo kết quả**.
- Mọi lời giải từ cả 4 phương án đều bắt buộc qua kiểm chứng cuối `new CubeEngine(canonicalState).applyMoves(plan.moves).isSolved() === true` trước khi trả về UI.
- **Trạng thái bất hợp lệ** (khi bé tự tô màu 2D): tái dùng `validateSolvable` từ `src/solver/solve.ts`, báo lỗi rõ tiếng Việt (thiếu màu / sai tâm / góc xoắn / cạnh lật / lệch chẵn-lẻ) và **không chạy Worker**, đồng thời tô viền gợi ý vùng cần kiểm tra.
- **Khối đã giải sẵn**: không cần tính toán, hiện thông báo `"Khối đã giải xong — bấm xoay mặt hoặc Ngẫu nhiên để thử nhé!"`.

### C.2. Định nghĩa đề xuất cho "Không tưởng (dưới 22 bước)"

- **Định nghĩa kỹ thuật đề xuất**:
  - Metric chuẩn WCA **HTM (Half-Turn Metric)**: mỗi bước `U/U'/U2/D/D'/D2/L/L'/L2/R/R'/R2/F/F'/F2/B/B'/B2` tính là **1 bước** (đúng như cách đếm hiện tại của `AlgorithmScrambleBar` và `shared/scramble.ts`).
  - **Không tưởng = nghiệm HTM `≤ 21` bước** (thực sự **dưới 22 bước**, sát cận God's Number = 20 của Rubik 3×3), tính bằng Kociemba Two-Phase trong Web Worker với ngân sách `2000ms` (và optimal tuyệt đối 100% cho trạng thái cách solved `≤ 7` bước).
  - Hiển thị tiến trình streaming: phương án `Theo bài học` & `Dễ làm` hiện ngay sau **<40ms**, `Nhanh` hiện sau **~150ms**, `Không tưởng` cập nhật ngay khi tìm thấy `≤ 21` bước (không bắt bé chờ đủ 2s nếu tìm ra sớm ở 300ms!).

### C.3. Kiến trúc UI cho tab "Tự do / Free Solve" (Desktop 1280 + Mobile 390)

1. **Điều hướng**: Đưa **`Tự do`** lên thanh nav chính gồm 5 tab: `Trang chủ` | `Học` | `Tự do` | `Bấm giờ` | `Lịch sử` (route `freeplay` nâng cấp thành Free Solve; mobile bottom nav 5 cột gọn `min-height: 48px`, `font-size: 13–14px` không tràn ngang ở 390px).
2. **Bố cục 2 cột desktop / 1 cột gọn mobile (`.free-solve-workspace`)**:
   - **Cột trái — Sân khấu khối + Điều khiển trực tiếp**:
     - Thanh chế độ gọn 1 dòng:
       - Toggle xem: **`[ 3D | 2D ]`** (`role="tablist"` / segmented button).
         - Chế độ **3D**: tái dùng `<CubeViewport>` (WebGL Three.js thuần, có nút `↺ Nhìn lại`, hỗ trợ animation từng nước giải).
         - Chế độ **2D**: component mới `<CubeNet2D>` vẽ lưới trải chuẩn 4×3 (`U` trên, `L F R B` hàng giữa, `D` dưới — đúng hình học `shared/cubeEngine.ts:71-94`), **hiển thị trực tiếp trạng thái khối**, highlight các sticker thuộc mặt đang xoay khi animate 2D, và bấm vào mặt trên lưới 2D để xoay mặt đó (hoặc tô màu khi đang ở chế độ Tô màu 2D)!
       - Toggle nhập khối: **`[ Xoay mặt | Tô màu 2D ]`** + nút **`🎲 Ngẫu nhiên`** + nút **`Đặt lại`** (về solved).
         - Khi chọn `Xoay mặt`: hiện `<FacePad>` gọn (ẩn `<kbd>` trên mobile chạm) để tự đảo từng mặt, bấm xoay thấy ngay trên cả 3D và 2D.
         - Khi chọn `Tô màu 2D`: tự động chuyển khung hiển thị sang `<FaceletEditor>` (cải tiến bố cục lưới chữ thập 2D đồng bộ `CubeNet2D`), tô xong bấm **"Áp dụng & Tìm cách giải"**.
     - Nút CTA nổi bật ngay dưới khối: **`✨ Tìm cách giải`** (tự bật khi khối chưa solved; nếu đang xem lời giải và bé tự xoay thêm thì đánh dấu "Khối đã đổi — bấm Tính lại").
   - **Cột phải — Bảng phương án & Trình hướng dẫn từng bước (Progressive Disclosure)**:
     - **Hàng 1 — 4 thẻ/pill chọn phương án** (2×2 grid trên mobile, 4 pill trên desktop, `min-height: 52px`):
       - `📚 Theo bài học` — chip `128 bước`
       - `👍 Dễ làm` — chip `64 bước`
       - `⚡ Nhanh` — chip `23 bước`
       - `🤯 Không tưởng` — chip `19 bước` (hoặc spinner `"Đang tìm <22…"` khi Worker đang chạy)
     - **Hàng 2 — Trình phát & Hướng dẫn bước hiện tại (LUÔN HIỆN khi đã chọn phương án)**:
       - Thanh điều khiển 1 hàng: `⏮ Replay` | `◀ Lùi` | `▶ Phát / ⏸ Tạm dừng` | `Tiến ▶` + chọn tốc độ `0,5× / 1× / 1,5× / 2×`.
       - **Thẻ hướng dẫn giai đoạn đang đứng** (chỉ 1 thẻ gọn ~110px):
         - Tên giai đoạn (VD: `Giai đoạn 2/6 · Góc tầng 1`), tiến độ `Bước 12 / 64`, bước tiếp theo nổi bật lớn (`R'`).
         - Giải thích 1–2 câu tiếng Việt đúng giáo trình + link nhanh `"Xem bài học liên quan →"` (nhảy sang `learn` đúng `lessonId`, giữ nguyên trạng thái khối nếu quay lại).
       - Dải chip move cuộn ngang 1 dòng (`overflow-x: auto`, auto-scroll tới chip đang chạy, bấm chip bất kỳ để nhảy tức thì tới bước đó trên cả 3D và 2D!).
     - **Hàng 3 — Chi tiết ẩn mặc định (mở khi nhấn)**:
       - `<details>` **"Xem toàn bộ các giai đoạn & chuỗi công thức"**: liệt kê tất cả `SolveStage[]`, mỗi giai đoạn có nút "Nhảy tới giai đoạn này" và nút "Chép chuỗi bước".
       - `<details>` **"So sánh 4 cách giải"**: bảng ngắn so sánh số bước & khi nào nên dùng cách nào.
3. **Ngân sách chiều cao Mobile `390×844`**:
   - Header gọn (~64px) + Khối 3D/2D (280px) + Toggle/Actions (96px) + 4 pill phương án (116px) + Thanh phát & Thẻ hướng dẫn bước (240px) + FacePad (thu gọn khi đang ở chế độ "Xem hướng dẫn giải", mở lại bằng nút `"🎮 Tự xoay tay"`) ⇒ **tổng ~920–1450px (1.1–1.7×vh)**, không lộn xộn, mọi nút `>= 48px`, chữ `>= 15px`.

### C.4. Danh sách file sửa / tạo, thứ tự implement & khắc phục nợ kỹ thuật

> **Lưu ý xử lý working tree bẩn trước khi implement**: `master` cần chốt xử lý 127 file đang thay đổi (xóa 8 script `rubik-*.tmp.mjs`, sửa bug test `zz-audit-edges.test.ts:46`, chốt giữ hay tách 21 `case-*` step vào 1 commit nền sạch) trước khi giao `opencode` bắt đầu Phase 1.

#### Phase 0 — Dọn nền & đồng bộ bắt buộc (cần làm trước hoặc song song tách file)
- `shared/curriculum.ts` **(MODIFY)**: sửa 5 lỗi đồng bộ thật đã chứng minh (`basic-1-step-2` thêm `setup` hoặc sửa `getStepDemo` kế thừa `algo.setupMoves`; sửa `"14 nước"`→`"13 nước"` ở `basic-1-case-demo`; sửa `basic-2-step-1` setup Bông hoa cúc & `basic-2-step-2` text khớp `algo-cross-flip`; sửa góc 9 giờ→3–6 giờ cho `f R U R' U' f'` ở `algo-oll-cross-l`/`basic-5-case-l`/`adv-3-step-2`; sửa Sune/Niklas góc cố định ở `basic-6`; sửa `basic-7-case-ua` *"3 góc"*→*"3 cạnh"*; sửa lỗi typo `"đưa4"`, `"với3"`, `"góc9"`, `"cả6"`, `"đổi3"`).
- `tools/batch-videos.mjs` + `videos-src/rubik-batch/_template/pose-model.js` **(MODIFY)** + tái render 28 MP4 & 28 WebP vào `src/assets/videos/` (và xoá/sync `videos/`): nạp `ALGO.setupMoves` trước vòng lặp `MOVES` trong `poseAt(t)` để video bắt đầu từ thế bài toán và **GIẢI** khớp 100% với 3D!
- `server/db.ts` & `server/routes.ts` **(MODIFY)**: bổ sung khóa `theme`, `keymap`, `free_solve_view` vào `DEFAULT_STATE` (`app_state`).
- `src/App.tsx` & `index.html` & `scripts/check-no-browser-storage.mjs` **(MODIFY)**: gỡ bỏ 100% `localStorage` (`saveToLocalStorage`, `loadFromLocalStorage`, `rubik-theme`, `storage` listener, inline script `index.html`), đọc/ghi qua `GET/PUT /api/state`; xóa ngoại lệ `if (lines[index].includes('rubik-')) continue;` trong `check-no-browser-storage.mjs` và quét thêm `index.html`.

#### Phase 1 — Multi-Plan Solver & Web Worker (0 dependency)
- `src/solver/types.ts` **(NEW)**: `PlanKind`, `SolveStage`, `SolvePlan`, `MultiSolveRequest`, `MultiSolveResponse`, `WorkerMessage`.
- `src/solver/solve.ts` **(MODIFY)**: export thêm `validateCubeState(state, scheme)` và `solveBeginnerPlan(state, scheme): SolvePlan` (giữ nguyên signature `solveCube()` để 100% tương thích ngược mọi unit test hiện có!).
- `src/solver/easyCfop.ts` **(NEW)**: `solveEasyCfopPlan(state, scheme): SolvePlan` dùng Cross tối ưu + F2L cục bộ + 10 công thức 2-Look OLL + 6 công thức 2-Look PLL nhập trực tiếp từ `shared/curriculum.ts`.
- `src/solver/kociemba/coords.ts` **(NEW)**: tọa độ cubie (cornerOri, edgeOri, udSlice, cornerPerm, udEdgePerm, slicePerm) + move tables sinh trực tiếp từ `AXIS_CONVENTION`/`FACELET_GEOMETRY` của `shared/cubeEngine.ts` (không hard-code bảng dễ sai!).
- `src/solver/kociemba/pruning.ts` **(NEW)**: BFS dựng 4 bảng pruning `Int8Array` (~4 MB), cache 1 lần trong Worker.
- `src/solver/kociemba/search.ts` **(NEW)**: short-scramble bidirectional BFS/IDA* (depth ≤ 7, exact optimal) + Kociemba Two-Phase IDA* iterative deepening (time-bounded, cancellable qua callback `shouldAbort()`), trả cả `fast` (≤150ms) và `impossible` (≤2000ms, target ≤21 HTM).
- `src/solver/solverWorker.ts` **(NEW)**: Web Worker chuẩn Vite (`new Worker(new URL('./solverWorker.ts', import.meta.url), { type: 'module' })`), nhận `jobId` + `stateString`, stream lần lượt từng `SolvePlan` về UI (`lesson` → `easy` → `fast` → `impossible`), bỏ qua job đã bị hủy.
- `src/solver/planClient.ts` **(NEW)**: wrapper phía UI quản lý Worker lifecycle, fallback đồng bộ cho `lesson`/`easy` nếu môi trường không có Worker (unit test Node).

#### Phase 2 — Component 2D + Free Solve UI + Cải tiến UX/A11y
- `src/components/CubeNet2D.tsx` **(NEW)**: lưới 2D 6 mặt chuẩn WCA từ `CubeEngine`/`FACELET_GEOMETRY`, hỗ trợ highlight mặt đang xoay + animation phản hồi mượt khi chạy step 2D + click mặt để xoay (khi mode Xoay mặt).
- `src/components/FreeSolvePage.tsx` **(NEW)**: toàn bộ trải nghiệm tab `Tự do`: toggle `3D | 2D`, toggle `Xoay mặt | Tô màu 2D`, nút `🎲 Ngẫu nhiên`, 4 pill phương án với chip độ dài & streaming status, trình phát (`Replay`, `Lùi`, `Phát/Tạm dừng`, `Tiến`, tốc độ), thẻ giải thích từng giai đoạn kèm link tới bài học, `<details>` danh sách giai đoạn & so sánh.
- `src/components/FacePad.tsx` **(MODIFY)**: sửa `label-content-name-mismatch` (bỏ lặp ký tự ở `.face-pad-name`, đồng bộ `aria-label`), hỗ trợ prop `compact` và tự ẩn `<kbd>` trên màn cảm ứng; bổ sung xử lý bước `2` trong màn `learn` (nhấn 2 lần liên tiếp cùng mặt tiến 1 bước `R2`, hoặc hiện chip gợi ý cho `f/r/M`).
- `src/components/FaceletEditor.tsx` **(MODIFY)**: sửa `heading-order` (`h4` → `h3`) và `label-content-name-mismatch` ở palette; hỗ trợ layout 2D net khớp `CubeNet2D`.
- `src/components/TimerDisplay.tsx` **(MODIFY)**: sửa `label-content-name-mismatch` (13th violation trên `timer`).
- `src/components/AlgorithmDemoMedia.tsx` **(MODIFY)**: bỏ phụ thuộc lazy đen khi người dùng bấm mở theo yêu cầu (progressive disclosure trong `learn`) + hỗ trợ selector chọn xem đủ 10 OLL (`adv-3`) và 6 PLL (`adv-4`).
- `src/App.tsx` **(MODIFY)**: thêm tab `Tự do` vào nav 5 nút, mount `<FreeSolvePage>`, áp dụng progressive disclosure cho `home`/`learn`/`timer` (gộp `StepIndicator` vào `AlgorithmScrambleBar`, ẩn danh sách 16 bài vào drawer, ẩn Quiz & Video sau trigger nút), xóa câu copy-paste sai ở `freeplay`.
- `src/styles/global.css`, `src/styles/layout.css`, `src/styles/components.css` **(MODIFY)**: `button { font-size: inherit }`, nâng font trẻ em `>=15px`, `summary` `min-height: 44px`, bottom nav 5 cột 390px, style cho `CubeNet2D` & `FreeSolvePage`.

#### Phase 3 — Kiểm thử tự động & tài liệu
- `tests/unit/solver-multiplan.test.ts` **(NEW)**: kiểm tra cả 4 plan trên 30 scramble WCA + scramble ngắn 1–7 bước + state bất hợp lệ + xác minh `applyMoves(plan.moves).isSolved() === true` + đo tỷ lệ `impossible <= 21` moves và thời gian.
- `tests/unit/curriculum-sync.test.ts` **(NEW)**: guard toán học cho `basic-2` daisy, `basic-5`/`adv-3` L-case, `basic-6` Niklas/Sune, `basic-7` Ua-Perm, và xác minh mọi `lesson.algorithmIds` đều có lối vào xem trên UI.
- `tests/e2e/free-solve.spec.ts` **(NEW)**: E2E Playwright trên `1280×900` và `390×844` (Chromium + HTTPS self-signed): đảo mặt 3D/2D → Random → tính 4 phương án → chuyển 3D↔2D → Play/Pause/Replay/đổi tốc độ → chuyển sang tô màu 2D (nhập state lỗi & state đúng) → chạy `axe` kiểm chứng **0 violations** trên tất cả 5 route.
- `tests/e2e/app.spec.ts` **(MODIFY)**: cập nhật selector nếu nav/FacePad đổi `aria-label` hợp chuẩn axe.

### C.5. Kiểm thử bắt buộc (Test Matrix)

```bash
npm run check:storage          # Phải PASS với 0 ngoại lệ rubik-*, quét cả index.html
npm run typecheck              # tsc client + server = 0 lỗi
npm run lint                   # eslint . = 0 lỗi, 0 warning
npm run test:unit              # Vitest: 100% pass (gồm solver-multiplan & curriculum-sync)
npm run test:integration       # Vitest integration (server SQLite + /api/state mới)
npm run build                  # Vite production build (kiểm tra Worker bundle & kích thước chunk)
npm run test:e2e               # Playwright 1280x900 + 390x844 + axe = 0 violations trên 5 route
```

### C.6. Ràng buộc kỹ thuật, Performance & Rủi ro

| Hạng mục | Rủi ro | Biện pháp giảm thiểu |
| --- | --- | --- |
| **No browser storage** | Inline script `index.html` & `App.tsx` hiện đang dùng `localStorage` | Chuyển `theme`/`keymap` sang SQLite `app_state` (`/api/state`); chấp nhận flash cực nhẹ hoặc tiêm `data-theme` từ server (`server/static.ts`) nếu cần; siết chặt `check-no-browser-storage.mjs`. |
| **LAN HTTPS self-signed** | Web Worker URL khi build với `VITE_BASE` hoặc chạy sau `server/static.ts` | Dùng chuẩn Vite `new Worker(new URL('./solverWorker.ts', import.meta.url), { type: 'module' })`; đảm bảo `server/static.ts` phục vụ `.js` đúng MIME `application/javascript` + không chặn Worker bằng CSP. |
| **Kociemba Worker RAM & CPU** | Dựng bảng pruning trên điện thoại yếu có thể tốn 500–900ms | Dựng bảng **lười (lazy)** chỉ khi mở tab `Tự do`, cache suốt vòng đời Worker, giới hạn RAM bảng ≤ 12 MB (`Int8Array`/`Uint16Array`), hỗ trợ hủy job ngay khi đổi khối. |
| **Case hiếm ≥ 22 bước** | ~1–2% scramble ngẫu nhiên chưa đạt ≤21 trong 2s | Hiển thị trung thực số bước tìm được + nút `Tìm ngắn hơn (+3s)`; không hứa "100% mọi thế <22 trong 2s". |
| **Tái render 28 video** | Thời gian render HyperFrames 28 video MP4 có thể mất vài phút và tăng diff git | Tách thành PR/commit riêng của bước đồng bộ media; kiểm chứng bằng script đối chiếu frame đầu/cuối với `CubeEngine` trước khi copy sang `src/assets/videos/`. |
| **Working tree bẩn 127 file** | Merge xung đột hoặc sót file rác `rubik-*.tmp.mjs` | `master` dọn & commit/stash nền sạch trước khi `opencode` bắt đầu Phase 0/1. |

**Kế hoạch Rollback**:
- Tách triển khai theo 3 commit/PR độc lập: (1) Fix đồng bộ học + gỡ `localStorage` + fix axe; (2) Multi-plan Solver Worker + Free Solve UI; (3) Tái render 28 video đồng bộ `setupMoves`. Mỗi phase revert độc lập bằng `git revert` mà không làm hỏng `solveCube()` cũ hay schema DB (SQLite `app_state` chỉ thêm key mới vào `DEFAULT_STATE`, không đổi bảng).

### C.7. Phân công rõ ràng (KHÔNG 2 worker cùng chạm 1 file)

```
agy (REVIEW + PLAN)  ──▶  opencode (IMPLEMENT)  ──▶  saq (VERIFY + DOCS)  ──▶  master (MERGE + RELEASE)
```

| Worker | Quyền sở hữu file (tuyệt đối không chồng lấn) | Đầu ra |
| --- | --- | --- |
| **`agy`** | Chỉ `AGY-PLAN-rubik-2026-12-18.md` | Báo cáo audit + kế hoạch kiến trúc (đã xong). |
| **`opencode`** | `shared/curriculum.ts`, `server/{db,routes}.ts`, `scripts/check-no-browser-storage.mjs`, `index.html`, `src/solver/*`, `src/components/*`, `src/App.tsx`, `src/styles/*`, `tools/batch-videos.mjs`, `videos-src/rubik-batch/_template/*`, `src/assets/videos/*` | Code sạch theo Phase 0 → 1 → 2 + unit test cơ bản trong `tests/unit/solver-multiplan.test.ts`. |
| **`saq`** | Chỉ `tests/unit/saq-*.test.ts`, `tests/e2e/free-solve.spec.ts`, `STATUS.md`, `README.md`, `checklist.md` (KHÔNG sửa `src/`/`shared/`/`server/`) | Chạy verify độc lập toàn bộ test matrix, kiểm tra 30+ scramble WCA cho 4 plan, đo lại Playwright 1280/390 + axe = 0, cập nhật docs. |
| **`master`** | Dọn working tree ban đầu (xoá `rubik-*.tmp.mjs`, xử lý `zz-audit-edges.test.ts`), review PR, merge theo thứ tự Phase, chạy `npm run verify` cuối cùng và khởi động lại bản production LAN HTTPS. | Nhánh `master` sạch, xanh toàn bộ check. |

---

## CÂU HỎI CẦN TUẤN CHỐT TRƯỚC KHI IMPLEMENT

1. **Xử lý working tree bẩn (127 file, +1418/−31988)**: Tuấn muốn **giữ** 21 `case-*` step ở 7 bài cơ bản (thành 72 step) + theme Light/Dark/Neon (chỉ chuyển sang server DB và sửa các bug trong phần A), hay **revert về `HEAD` (51 step)** trước khi làm?
2. **Định nghĩa "Không tưởng (<22 bước)"**: Chốt dùng **Kociemba Two-Phase thuần TS (0 dependency, Web Worker, HTM ≤ 21 bước trong ≤ 2 giây, >98% scramble đạt, có nút tìm thêm +3s cho ~1–2% thế khó)** — có đồng ý không, hay muốn cho phép thêm 1 thư viện solver ngoài?
3. **28 video MP4 bị mở từ khối solved**: Tuấn muốn (a) **tái render lại toàn bộ 28 video + 28 poster** (có `setupMoves`, đồng bộ 100% với 3D) trong đợt này, hay (b) **tách riêng đợt sau** và tạm ưu tiên sửa text + UI + Free Solve trước?
4. **Chế độ "Giải theo màu" trên Home**: Đồng ý **gộp hẳn vào tab `Tự do` (chế độ Tô màu 2D)** và rút gọn Home (bỏ `.feature-grid` marketing) để Home mobile hiện ngay khối 3D trên màn hình đầu không?
5. **Gỡ `localStorage` cho `theme` & `keymap`**: Đồng ý chuyển hoàn toàn sang `GET/PUT /api/state` (SQLite) và bỏ ngoại lệ `rubik-*` trong `check-no-browser-storage.mjs` (đúng nguyên tắc LAN single-user, không còn GitHub Pages)?

**Ready for implementation**: **Chờ Tuấn chốt 5 câu hỏi trên + `master` dọn working tree bẩn.**
