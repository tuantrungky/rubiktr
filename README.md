# Rubik Trainer

Webapp học giải Rubik 3×3 bằng tiếng Việt, cho trẻ dưới 15 tuổi.

**Hoàn toàn client-side**: mọi dữ liệu người dùng lưu trong `localStorage` của trình duyệt — không server, không backend, không Firebase, không Vercel, không API bên thứ ba, không CDN.

## Tính năng

- **Trang chủ**: khối Rubik 3D tương tác (Three.js), xoay tự do, nút 🎲 Ngẫu nhiên / Đặt lại.
- **Học**: 16 bài học (7 cơ bản, 5 trung cấp, 4 nâng cao) — từng bước có animation 3D, video minh họa thuật toán, quiz và glossary; tiến độ lưu theo từng bài.
- **Tự do**: xoay khối tùy ý, chế độ **tô màu 2D** (tô 6 mặt rồi bấm "Giải"), nhận tối đa **4 phương án giải**:
  - "Theo bài học" — giải từng tầng bám sát giáo trình;
  - "Dễ làm" — beginner có rút gọn nước trùng liên tiếp;
  - "Nhanh" — CFOP rút gọn (cross tối ưu + F2L từng khe + 2-Look OLL + 2-Look PLL);
  - "Không tưởng ≤21" — solver Kociemba Two-Phase (≤21 nước).

  Solver chạy trong Web Worker nên không chặn UI.
- **Bấm giờ**: đồng hồ WCA (nhấn giữ để bắt đầu), scramble 20 bước, +2 giây / DNF; thống kê Best / Ao5 / Ao12 / Mean.
- **Lịch sử**: danh sách các lượt giải, sửa hình phạt (+2/DNF), xóa lượt.
- **Âm thanh & giao diện**: bật/tắt âm thanh (Web Audio, mặc định tắt), 3 giao diện (light / dark / neon), tùy biến phím điều khiển và các nút bấm giờ.
- **Điều khiển nằm trong khối 3D**: toàn màn hình (CSS full-viewport, fallback native Fullscreen API), khóa góc nhìn xoay, zoom `+`/−, về góc nhìn ban đầu (nút ↺ hoặc bấm 2 lần nhanh vào khối), và nút `U` hiện/ẩn nhãn mặt. Mỗi nút ≥44×44px, dùng được bằng ngón tay.
- **Nhãn mặt U/D/L/R/F/B**: chữ trên 6 viên tâm của khối 3D ở mọi màn (Trang chủ, Học, Bấm giờ, Tự do) và nhãn chữ nhỏ ở viên tâm của lưới 2D/editor. Mặc định bật ở bài `basic-1-notation`, tắt ở các bài khác; bấm `U` để đổi và lựa chọn được lưu.
- **Tô màu tự do (mở rộng)**: Hoàn tác/Làm lại 30 bước (kể cả `Xoá trắng` — xóa ngay 54 ô kể cả 6 viên tâm, khôi phục bằng Hoàn tác, kèm lời nhắn mời tự tô tâm), 6 viên tâm **tô được nhưng mỗi màu chỉ dành cho một tâm** (tô màu đã dùng ở tâm khác bị từ chối — “Màu X đã dùng ở viên tâm khác — chọn màu khác”; tẩy một tâm giải phóng màu đó), bảng tô ở trạng thái solved khi vào chế độ tô (6 tâm điền sẵn sơ đồ chuẩn), sơ đồ màu tùy chỉnh hợp lệ cũng được công nhận là đã giải, giữ nguyên bản tô dở khi chuyển sang Xoay mặt/Ngẫu nhiên rồi quay lại, chẩn đoán trực tiếp “Còn X ô · Mặt tiếp: F 7/9”, mobile tab hiển thị `F · 7/9 ✓`; nút đặt lại ở trang Tự do và editor 2D là **Về Solved** (timer giữ **Đặt lại**).
- **Quét khối bằng camera**: 6 mặt theo thứ tự F → R → B → L → U → D, hiệu chuẩn màu bằng 6 viên tâm (CIE Lab), ô không chắc hiện `?`, chụp lại từng mặt, tải ảnh từng mặt làm fallback, chuyển sang Tô màu 2D. Không thêm dependency, không lưu ảnh/frame.
- **PWA iPhone**: gợi ý nhẹ “Chia sẻ ⎙ → Thêm vào MH chính”, tắt được bằng “Đã hiểu”.
- **PWA**: manifest (icon `maskable` riêng) + `sw.js`, cài được lên màn hình chính (iOS: gợi ý Chia sẻ → Thêm vào MH chính); **chưa offline thật** vì `sw.js` mới là stub — hạng mục P1b trong [docs/ROADMAP-2026-12-22.md](docs/ROADMAP-2026-12-22.md); deploy GitHub Pages base `/rubiktr/`.

## Công nghệ

| Lớp | Công nghệ |
|-----|-----------|
| UI | React 19 + TypeScript (strict) + Vite 8 |
| 3D | Three.js 0.187 — 26 cubies + lõi, OrbitControls |
| Engine Rubik | TypeScript thuần trong `shared/` — U D L R F B, lát giữa M E S, xoay rộng r l u d f b, xoay khối x y z |
| Solver | `src/solver/` — giải từng tầng + Kociemba Two-Phase, chạy trong Web Worker |
| Dữ liệu | `localStorage` qua `src/api.ts` (duy nhất, prefix `rubik-trainer-`) |
| Test | Vitest (unit + integration) + Playwright (E2E, Chromium) |
| Deploy | GitHub Pages — `npm run build:pages` + `npm run deploy` (base `/rubiktr/`) |

Không có dependency runtime nào ngoài bundle: không font/CDN ngoài, không service bên ngoài.

## Cài đặt & chạy

```bash
npm install
npm run dev        # dev server http://127.0.0.1:5173
npm run build      # build production vào dist/
npm run preview    # xem thử bản build (http://127.0.0.1:4173)
npm run verify     # gate đầy đủ: typecheck, lint, test, check:storage, build, E2E, regression P1/P2
```

Deploy lên GitHub Pages (làm trên `main` sau khi merge):

```bash
git switch main && git pull
# merge PR của branch feat/ux-camera-2026-12-21 vào main
git push origin main
npm run build:pages   # VITE_BASE=/rubiktr/ + typecheck + vite build → dist/
npm run deploy        # gh-pages -d dist → đẩy dist/ lên nhánh gh-pages
```

`npm run deploy` đẩy `dist/` lên nhánh `gh-pages`; GitHub Pages phục vụ app ở `/rubiktr/`. Không cần server, không cần build lại trên server.

> **Lưu ý**: thư mục `server/` cùng các script `npm start` / `npm run cert` là **di sản** từ thời kỳ Phase 3 (server HTTPS nội bộ + SQLite). UI hiện tại không dùng chúng; chúng chỉ còn được giữ cho test integration và làm static server cho Playwright E2E. Xem [DECISIONS.md](DECISIONS.md).

## Dữ liệu (localStorage)

Toàn bộ dữ liệu người dùng nằm trong trình duyệt, do `src/api.ts` quản lý duy nhất, prefix `rubik-trainer-`:

| Key | Nội dung |
|-----|----------|
| `rubik-trainer-state` | Preferences: theme, keymap, sound, free_solve_view, learn_ui_prefs, bài học gần nhất…, `show_face_labels` (nhãn mặt), `pwa_hint_dismissed` (đã đọc mẹo PWA) |
| `rubik-trainer-solves` | Danh sách lượt giải (giới hạn 2000 lượt gần nhất) |
| `rubik-trainer-pb` | Tóm tắt thống kê (Best/Ao5/Ao12/Mean, tổng số lượt) |
| `rubik-trainer-progressList` | Tiến độ 16 bài học |
| `rubik-trainer-db` | Marker health-check |

Quy tắc cứng (do gate `npm run check:storage` kiểm tra):

- `localStorage` **chỉ** được phép xuất hiện trong `src/api.ts`, và mọi key phải mang prefix `rubik-trainer-`.
- `sessionStorage`, `IndexedDB`, `document.cookie` — **cấm** ở mọi nơi.
- Xóa dữ liệu trình duyệt = mất toàn bộ lượt giải/tiến độ (không có backup phía server).

## Cấu trúc thư mục

```
├── src/
│   ├── App.tsx              # UI chính + routes (home / learn / freeplay / timer / history)
│   ├── api.ts               # tầng dữ liệu duy nhất — localStorage (prefix rubik-trainer-)
│   ├── pages/               # FreeSolvePage, HistoryPage
│   ├── components/          # CubeViewport, Stepper, TimerDisplay, FaceletEditor, SolutionsPanel,
│   │                        # CameraScannerModal (quét 6 mặt bằng camera)
│   ├── camera/              # colorClassifier (CIE Lab), orientationGuide (thứ tự F→R→B→L→U→D)
│   ├── hooks/               # useCubeFullscreen, usePaintHistory (undo/redo 30 bước)
│   ├── utils/               # faceletModel — parse/encode tô màu, chẩn đoán, độc nhất tâm, solved tùy chỉnh
│   ├── cube3d/              # scene Three.js (CubeSceneController: zoom, rotate-lock, reset)
│   ├── solver/              # multiplan (4 phương án) + kociemba + Web Worker
│   ├── sound.ts             # Web Audio (mặc định tắt)
│   └── assets/videos/       # 28 video thuật toán + sexy-move
├── shared/                  # engine thuần TS: cubeEngine, curriculum (16 bài), notation,
│                            # scramble, stats, glossary, types
├── server/                  # di sản Phase 3 — UI không dùng (xem DECISIONS.md)
├── scripts/                 # check-no-browser-storage, verify-p1p2, gen-icons, gen-cert (di sản)
├── tests/                   # unit / integration / e2e
├── videos-src/              # nguồn HyperFrames để render video thuật toán
└── public/                  # manifest.webmanifest, sw.js, icons
```

## Quy ước bảo mật & dữ liệu

- Không backend, không API, không env vars, không secrets trong repo.
- Dữ liệu chỉ sống trong `localStorage` của chính trình duyệt người dùng; không gửi đi đâu cả.
- `localStorage` bị khóa trong `src/api.ts` bằng gate `check:storage` (chạy trong `npm run verify` và GitHub Actions CI — `.github/workflows/ci.yml`).
- Cert tự ký trong `server/certs/` (nếu có) là di sản LAN-only, không liên quan runtime app.

## Đã cập nhật 2026-12-22 (UX/UI + theme Neon + P0)

- UX/UI (branch `fix/ux-review-2026-12-22`, commit `cec770d`, `a8d7406`, merge `987bdff` → deploy `gh-pages` `8c7cfb9`): 4 batch sửa từ review, theme Neon mới (bg `#0B1226`, primary `#38D9FF` 11.1:1, border `#5C71B8` 3.62:1), palette 2D mobile 212px/2 hàng, modal polish, copy "bé" → "bạn".
- **P0a** CI `.github/workflows/ci.yml` (Node 22, `npm ci` → typecheck → lint → unit → integration → check:storage → build → verify:p1p2 → build:pages; không e2e/deploy).
- **P0b** 29 video thuật toán re-encode 854×480 CRF 30: **93.55 MB → 10.28 MB**, `dist` 90 MB → **12 MB**.
- **P0c** `public/icon-maskable-512.png` + manifest `id`, icon maskable riêng (nền/theme tĩnh `#ffffff` = theme light mặc định; `meta theme-color` đổi theo theme lúc chạy).
- Verify gate xanh (đo thực tế 2026-12-22): typecheck ✓, lint ✓, check:storage ✓, build ✓, unit **203/203** ✓, integration **13/13** ✓, E2E **43/43** ✓, verify:p1p2 **75 PASS / 0 FAIL** ✓, `bash verify.sh` EXIT 0.
- Kế hoạch tiếp theo: [docs/ROADMAP-2026-12-22.md](docs/ROADMAP-2026-12-22.md) (P1a–P1f, P2) + [docs/PLAN-P1-2026-12-22-repo-features.md](docs/PLAN-P1-2026-12-22-repo-features.md).

## Đã cập nhật 2026-12-21 (branch `feat/ux-camera-2026-12-21`, 5 commit 2573da0..0df712a)

- P1–P2: HUD trong khối 3D (toàn màn hình CSS + fallback native, khóa góc, zoom, ↺ reset, `U` nhãn mặt), double-tap reset, nhãn U/D/L/R/F/B ở mọi màn 3D, token `--safe-*`.
- P3: `faceletModel.ts` dùng chung, Hoàn tác/Làm lại 30 bước, khóa tâm mặc định, giữ bản tô dở qua chuyển chế độ, chẩn đoán trực tiếp, mobile tab `x/9`.
- P4: scanner 6 mặt F→R→B→L→U→D, hiệu chuẩn CIE Lab từ 6 viên tâm, ô `?`, chụp lại, fallback tải ảnh, chuyển Tô màu 2D, không lưu frame/ảnh.
- P5: gợi ý cài lên màn hình chính trên iPhone Safari, chỉ số 44px, `touch-action`, safe area/Dynamic Island.
- Verify gate xanh (đo thực tế 2026-12-21): typecheck ✓, lint ✓, check:storage ✓, build ✓, unit 200/200 ✓, integration 13/13 ✓, E2E 40/40 ✓, verify:p1p2 PASS ✓.

## Trạng thái (2026-12-22)

- ✅ Hoàn tất các phase phát triển: engine 3D → giáo trình 16 bài → timer/lịch sử → UX/UI WCAG.
- ✅ Chuyển đổi client-side (2026-12-18): thay server API bằng `localStorage`.
- ✅ PWA + deploy GitHub Pages base `/rubiktr/`; P0 (CI, video nhẹ, maskable icon) xong; offline SW thật = P1b.
- ✅ Verify gate xanh (đo thực tế 2026-12-22): typecheck ✓, lint ✓, check:storage ✓, build ✓, unit 203/203 ✓, integration 13/13 ✓, E2E 43/43 ✓, verify:p1p2 75 PASS/0 FAIL ✓.

Xem thêm [STATUS.md](STATUS.md) (trạng thái chi tiết), [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) (kiến trúc), [docs/ROADMAP-2026-12-22.md](docs/ROADMAP-2026-12-22.md) (P0–P3) và [docs/PLAN-2026-12-21-ux-camera.md](docs/PLAN-2026-12-21-ux-camera.md) (kế hoạch P1–P5).
