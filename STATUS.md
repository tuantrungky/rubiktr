# STATUS — rubik-trainer

_2026-12-21. Branch: `feat/ux-camera-2026-12-21`, HEAD `0df712a`, remote `git@github.com:tuantrungky/rubiktr.git`._

## Trạng thái hiện tại (2026-12-21)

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
