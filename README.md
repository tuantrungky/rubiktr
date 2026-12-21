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
- **PWA**: manifest + service worker có sẵn, cài được lên màn hình chính; deploy GitHub Pages với base `/rubiktr/`.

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

Deploy lên GitHub Pages:

```bash
npm run build:pages   # build với VITE_BASE=/rubiktr/
npm run deploy        # đẩy dist/ lên nhánh gh-pages
```

> **Lưu ý**: thư mục `server/` cùng các script `npm start` / `npm run cert` là **di sản** từ thời kỳ Phase 3 (server HTTPS nội bộ + SQLite). UI hiện tại không dùng chúng; chúng chỉ còn được giữ cho test integration và làm static server cho Playwright E2E. Xem [DECISIONS.md](DECISIONS.md).

## Dữ liệu (localStorage)

Toàn bộ dữ liệu người dùng nằm trong trình duyệt, do `src/api.ts` quản lý duy nhất, prefix `rubik-trainer-`:

| Key | Nội dung |
|-----|----------|
| `rubik-trainer-state` | Preferences: theme, keymap, sound, free_solve_view, learn_ui_prefs, bài học gần nhất… |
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
│   ├── components/          # CubeViewport, Stepper, TimerDisplay, FaceletEditor, SolutionsPanel…
│   ├── cube3d/              # scene Three.js (CubeSceneController)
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
- `localStorage` bị khóa trong `src/api.ts` bằng gate `check:storage` (CI chạy trong `npm run verify`).
- Cert tự ký trong `server/certs/` (nếu có) là di sản LAN-only, không liên quan runtime app.

## Trạng thái (2026-12-21)

- ✅ Hoàn tất các phase phát triển: engine 3D → giáo trình 16 bài → timer/lịch sử → UX/UI WCAG.
- ✅ Chuyển đổi client-side (2026-12-18): thay server API bằng `localStorage`.
- ✅ PWA + deploy GitHub Pages base `/rubiktr/`.
- ✅ Verify gate xanh (đo thực tế 2026-12-21): typecheck ✓, lint ✓, check:storage ✓, build ✓, unit+integration 186/186 ✓, E2E 33/33 ✓.

Xem thêm [STATUS.md](STATUS.md) (trạng thái chi tiết) và [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) (kiến trúc).