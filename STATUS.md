# STATUS — rubik-trainer

_2026-12-22. Branch: `main`, HEAD `ba264b0` + P0 (commit docs/P0 ngay sau), remote `git@github.com:tuantrungky/rubiktr.git`. Site live: https://tuantrungky.github.io/rubiktr/ (`gh-pages` `8c7cfb9`)._

## P0 hoàn thành (2026-12-22) — nền tảng & hạ tầng

| Mã | Kết quả | Số đo thật |
|---|---|---|
| **P0a** CI | `.github/workflows/ci.yml` (mới): `on: push` + `pull_request`, `permissions: contents: read`, Node 22 `cache: npm`; `npm ci` → typecheck → lint → test:unit → test:integration → check:storage → **build** → **verify:p1p2** → build:pages (không e2e, không deploy) | YAML parse OK; `verify:p1p2` phải chạy **sau** `build` vì script `preview` phục vụ `dist/` |
| **P0b** Video | Re-encode tại chỗ 29 file `src/assets/videos/*.mp4`: `854x480`, libx264 `-preset slow -crf 30 -profile:v main -level 3.1 -movflags +faststart -an` | **93.55 MB → 10.28 MB** (đủ 29 file, tên y hệt, duration lệch 0.000s, 29 frame trích > 20KB). `dist` 90MB → **12MB** (28 mp4 = 9.64 MB). `sexy-move.mp4` không được app tham chiếu — giữ lại, không xoá |
| **P0c** Manifest | `public/icon-maskable-512.png` mới (nền `#ffffff` full-bleed, icon gốc thu 410×410 = 80% vùng an toàn, 4 góc trắng, tâm `#dc2626`); manifest thêm `"id": "./"`, icon maskable riêng; giữ `theme_color`/`background_color: #ffffff` (= theme mặc định light — manifest tĩnh không đổi theo theme; `meta[name=theme-color]` runtime vẫn đổi theo theme ở `App.tsx`) | `build` + `build:pages` đều có `dist/icon-maskable-512.png`; `dist/index.html` trỏ `/rubiktr/manifest.webmanifest` |
| **P0d** Docs | Chính file này + README (số test, PWA/offline, mục 2026-12-22) | — |
| **P0e** A11y nợ | Đo lại `--warning-strong` light `#b45309`: 5.02:1 trên `#fff`, 4.56:1 trên `#f3f4f6`, **4.06:1 trên `--surface-secondary #e5e7eb`** — chỗ dùng là chấm/dot đồ hoạ (`.face-strip-expected-dot`), ngưỡng WCAG 1.4.11 là ≥3:1 → **đạt, không cần sửa** | Không đổi token |

**Sửa kèm khi verify (drift có sẵn ở `ba264b0`):** `scripts/verify-p1p2.mjs:99,107` còn tìm heading `'3 điều bé cần biết…'` trong khi copy đã đổi thành `'3 điều bạn cần biết…'` (đợt sửa "bé"→"bạn"), làm `verify:p1p2` FAIL dù UI đúng → cập nhật chuỗi mong đợi sang `bạn`. Không xoá/skip check nào.

**Verify gate đo thực tế 2026-12-22** (`bash verify.sh`, log `.hermes/logs/p0/verify-p0.log`):

| Bước | Kết quả |
|---|---|
| `npm run typecheck` | PASS, 0 lỗi |
| `npm run lint` | PASS |
| `npm run test:unit` | **203/203** (25 file) |
| `npm run test:integration` | **13/13** (2 file) |
| `npm run check:storage` | PASS |
| `npm run build` | OK (`✓ built in 138ms`) |
| `npm run test:e2e` | **43/43** (1.4 phút, chromium) |
| `npm run verify:p1p2` | **75 PASS, 0 FAIL** |
| `bash verify.sh` | **EXIT 0** |

## Trạng thái hiện tại (2026-12-22)

- **Kiến trúc: client-side thuần.** UI React 19 + Three.js; dữ liệu người dùng lưu trong `localStorage` qua `src/api.ts` (prefix `rubik-trainer-`). Không server runtime, không API, không Firebase/Vercel.
- **Mốc chuyển đổi:** 2026-12-18 (`0f0953e` "client-side: replace server API with localStorage") + 2026-12-21 (`7893b9a` "green verify gate on localStorage branch"). `server/` chỉ còn là di sản cho test integration + static server E2E — UI không gọi gì trong đó.
- **Tính năng đang có:** 16 bài học (7/5/4) với video thuật toán + quiz + glossary; timer WCA +2/DNF + Best/Ao5/Ao12/Mean; lịch sử sửa/xóa; Free Solve 3D/2D + paint mode + solver đa phương án 4 plans (lesson/easy/fast/Kociemba ≤21) trong Web Worker; 3 theme; keymap editor; PWA + deploy GitHub Pages base `/rubiktr/`.
- **P1–P5 UX camera (2026-12-21, 5 commit 2573da0..0df712a):** HUD trong khối 3D (toàn màn hình CSS + fallback native, khóa góc, zoom, ↺ reset, `U` nhãn mặt) + double-tap reset; nhãn U/D/L/R/F/B ở mọi màn 3D; tô màu tự do với undo/redo 30 bước, khóa tâm mặc định, giữ bản tô dở, chẩn đoán trực tiếp, mobile tab `x/9`; scanner camera 6 mặt F→R→B→L→U→D (CIE Lab, ô `?`, retake, fallback tải ảnh, handoff Tô màu 2D, không lưu frame); gợi ý cài PWA trên iPhone. Chi tiết: [docs/PLAN-2026-12-21-ux-camera.md](docs/PLAN-2026-12-21-ux-camera.md).
- **Repo:** đã là git repo (có remote GitHub). Các ghi chú cũ "project không phải git repo" trong lịch sử bên dưới không còn đúng.

## Verify gate (đo thực tế 2026-12-21, máy local)

| Bước | Kết quả |
|---|---|
| `npm run typecheck` (client + shared + server) | PASS, 0 lỗi |
| `npm run lint` | PASS |
| `npm run test:unit` (vitest — gộp unit + integration theo `vitest.config.ts`) | 200/200 |
| `npm run test:integration` | 13/13 (2 file) |
| `npm run check:storage` | PASS (localStorage chỉ trong `src/api.ts`, prefix `rubik-trainer-`) |
| `npm run build` | OK (Vite 8, ~2.5s) |
| `npm run test:e2e` (Playwright, Chromium swiftshader) | 40/40 pass (1.2 phút) |
| `npm run verify:p1p2` | PASS 75/75, 0 FAIL |
| `bash verify.sh` (gộp 8 bước trên) | PASS toàn bộ |

Ghi chú: số test đã tăng so với các báo cáo cũ (70 unit / 12 E2E / 74 p1p2) do thêm test regression qua nhiều đợt (audit, AUDIT-CS, mobile controls, learn redesign, P1–P5 camera/UX). Số ở bảng trên là số đo trực tiếp tại thời điểm ghi chú này.

## Chi tiết P1–P5 (2026-12-21)

| Commit | Nội dung |
|---|---|
| `2573da0` | P1 — `CubeSceneController` zoom + rotate-lock, double-tap reset, `useCubeFullscreen`, `--safe-*` |
| `1e82f99` | P2 — HUD 44px trong `CubeStage`, nhãn mặt toàn cục (mọi màn 3D), E2E `cube-controls-ux` |
| `57db549` | P3 — `faceletModel.ts`, `usePaintHistory` (30 bước), khóa tâm mặc định, giữ draft, chẩn đoán, mobile `x/9`, E2E |
| `f21b8e2` | P4 — scanner 6 mặt `orientationGuide` + `colorClassifier` (CIE Lab), `CameraScannerModal`, fallback tải ảnh, handoff Tô màu 2D, E2E |
| `0df712a` | P5 — gợi ý PWA iOS dismissible, touch/focus polish |

Không thêm dependency, không đổi server, không sửa test; commit docs-only (kèm file plan).

## Residue đã biết (chưa dọn — cần quyết định của Tuan)

Các mảnh của thời kỳ server vẫn còn trong repo, **không ảnh hưởng runtime app** (UI không gọi `/api/*`, không `fetch(` trong `src/`):

- `server/db.ts`, `server/index.ts`, `server/routes.ts`, `server/static.ts` — server HTTPS 8443 + SQLite (test integration vẫn import; `playwright.config.ts` webServer dùng `npm start` làm static server + `/api/health`).
- `tests/integration/api.test.ts`, `migration.test.ts` — test cho server cũ.
- `vite.config.ts` còn proxy `/api → https://127.0.0.1:8443` (vô hại vì không code nào gọi `/api`).
- `package.json` còn scripts `start`, `cert`, `typecheck:server`.
- `tests/e2e/learn-redesign.spec.ts` còn vài lời gọi thẳng `request.put('/api/state')` (đi qua webServer cũ, test vẫn xanh).

Đây là code/config nên KHÔNG đụng trong đợt sync docs này; chỉ ghi nhận để quyết định dọn dẹp sau.

---

## Lịch sử — snapshot 2026-12-14 (thời kỳ server, giữ để đối chiếu)

_Dưới đây là nguyên văn snapshot trạng thái 2026-12-14 (kiến trúc server Node.js + SQLite, gate cũ). Giữ lại làm bản ghi lịch sử; các số liệu và ràng buộc trong phần này đã được thay thế bởi phần trên._

- **Gate tại thời điểm đó:** unit 70/70 (11 file), integration 7/7 (2 file), E2E 12/12, verify:p1p2 PASS/74.
- **QA fixes đã hoàn tất (2026-12-14, KSB):**
  - Timer không khóa nút dừng khi chạy: `disabled={busy || (route==='timer' && (timerRunning || pendingResult !== null))}`.
  - Cube trang chủ một nguồn CSS trong `layout.css`: mobile `clamp(320px,45dvh,460px)` / desktop ≤640px `clamp(280px,34dvh,300px)`; đo thực tế 360×800 cube 280px bottom 767.16 / hint 783.16; 1280×800 cube 360px bottom 770.05 / hint 786.05.
  - Regression P1/P2: guide ẩn qua reload + PUT 500/timeout 8s; 0 chuỗi kỹ thuật ở 5 route; 16 bài, stepIndex reload, Play/Pause/Lùi, nhãn mặt, Glossary; scramble 20 token; PATCH +2 và DELETE xóa lượt; BroadcastChannel 2 tab queue last-write-wins; mobile 360×800/375×812.
- **Routing model thời đó:** mặc định `opencode/deepseek-v4.1-flash-free`; `ds2` EXIT 1 (free usage limit); `muse-ember` EXIT 143 sau 5 retry; `big-pickle` không dùng.
- **verify-p1p2 thời đó:** server tự khởi động 8555, DB temp, 46 check.
