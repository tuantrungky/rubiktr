# STATUS — rubik-trainer (2026-12-14)

## Trạng thái

- P0 (bước 1–5): ✅ DONE.
- P1 (bước 6–9): ✅ DONE — tiếng Việt trẻ em, PATCH/DELETE, tách Luyện công thức, mobile 360–390.
- P2 (bước 10): ✅ DONE — BroadcastChannel + queue last-write-wins + beforeunload, regression E2E.
- Gate: `npm run verify` EXIT 0 (typecheck 0 lỗi, lint PASS, unit 70/70/11 file, integration 7/7/2 file, check:storage PASS, build OK, E2E 12/12, verify:p1p2 toàn bộ PASS/74).
- Bổ sung QA Task E: timer đang chạy giữ FacePad F trượt được nhưng Ngẫu nhiên/Đặt lại bị disabled; home cube+hint nằm trọn trong màn đầu ở 360×800/375×812/1280×800 (cube 280 mobile/360 desktop).

## Model routing

- Mặc định: `opencode/deepseek-v4.1-flash-free`; dự phòng: `opencode/muse-ember-1.1-free`.
- `opencode/big-pickle` không dùng.
- Run deepseek ds2: EXIT 1 (free usage limit). Run muse-ember: EXIT 143 (đã kill sau 5 retry endpoint unavailable). Code P1/P2 do run trước + KSB verify/fix; gate hiện tại PASS.

## Files chính

- Feature: `src/App.tsx`, `src/api.ts`, `server/db.ts`, `server/routes.ts`, `src/pages/HistoryPage.tsx`, `src/styles/*`.
- Regression: `scripts/verify-p1p2.mjs` (server tự khởi động 8555, DB temp, 46 check), `verify.sh`, `checklist.md`.
- Đã bỏ: `verify-ui.tmp.mjs` (bản tạm; thay bằng `scripts/verify-p1p2.mjs`).

## Lưu ý

- Project không phải git repo; `checklist.md` + file này là ledger thay cho git log.
- Hiện tại: rời trang/lượt mới khi còn kết quả chưa chọn sẽ tự lưu `ok` (không tự áp +2/DNF). Nếu Tuan muốn đổi thành "hủy/báo nhắc", nói KSB.
- Chứng chỉ self-signed LAN-only, không public tunnel; không có `localStorage`/`sessionStorage`.

## Tiếp theo

- Tuan review UI/UX bằng mắt (app tại LAN IP), comment/đi chỉ từng dòng.
- Không còn bước P1/P2 đang chờ; nếu thêm yêu cầu, tạo task mới và chạy lại `npm run verify`.

---

## [Gộp từ docs/checklist/STATUS.md] Chi tiết gate & lỗi đã fix (2026-12-14, QA Task E + master fix)

QA đã sửa `tests/e2e/app.spec.ts`, `scripts/verify-p1p2.mjs` và file này.
Master-orc sau đó sửa `src/App.tsx` (timer disabled) và `src/styles/layout.css`/`components.css` (cube home một nguồn, mobile 280 / desktop 360) để fix 2 lỗi app thật. Không commit (project không git repo).

### Gate thật (cuối cùng, toàn bộ xanh)

| Bước | Exit | Kết quả |
|---|---|---|
| `npm run typecheck` | 0 | PASS, client + server |
| `npm run lint` | 0 | PASS |
| `npm run test:unit` | 0 | 70/70 PASS (11 file) |
| `npm run test:integration` | 0 | 7/7 PASS (2 file) |
| `npm run check:storage` | 0 | PASS — không localStorage/sessionStorage/IndexedDB/document.cookie |
| `npm run build` | 0 | PASS (vite; chỉ cảnh báo chunk >500kB) |
| `npm run test:e2e` | 0 | 12/12 PASS (27s) |
| `npm run verify:p1p2` | 0 | toàn bộ PASS/74 |

Kết luận gate: **PASS**. Chạy `npm run verify` sau khi build để giữ ledger.

### Lỗi app đã fix (không nới assertion)

#### 1. Timer đang chạy: Ngẫu nhiên/Đặt lại bị disabled nhưng FacePad vẫn chạy

- E2E: `tests/e2e/app.spec.ts:328` `timer running: face pad F turns cube while Ngẫu nhiên and Đặt lại stay disabled`.
- Nguyên nhân: `src/App.tsx` route timer chỉ truyền `disabled={busy}` cho ControlBar; handler chặn thật nhưng nút vẫn enabled.
- Sửa: ControlBar timer dùng `disabled={busy || (route === 'timer' && (timerRunning || pendingResult !== null))}`; FacePad vẫn `disabled={busy}` nên F trượt được khi đang chạy.
- Kiểm tra: e2e #10 PASS; verify `Timer khoá khi còn lượt chưa lưu` / `Timer không chạy...` PASS.

#### 2. Home: cube/hint chưa nằm trọn trong màn hình đầu ở 3 viewport

- Verify: `scripts/verify-p1p2.mjs` home no-scroll metrics trước mọi click.
- Sửa: `src/styles/layout.css` cube home `clamp(320px,45dvh,460px)` desktop, `clamp(280px,34dvh,300px)` ≤640px; xoá override trùng trong `components.css`.
- Số đo cuối: 360×800 cube 280, bottom 767.16, hint 783.16; 375×812 y hệt; 1280×800 cube 360, bottom 770.05, hint 786.05. Không tràn ngang, nút ≥44px, PASS.
- Kiểm tra: e2e responsive PASS; verify 4 check home × 3 viewport PASS.

### Đã sửa trong test-script của QA (không phải nguyên nhân 2 fail trên)

- E2E home loads: canvas + `.cube-hint` ngay trên `/`, giữ screenshot byte check.
- E2E scramble: `/Ngẫu nhiên/`, enabled ≤2s + 20 token + `data-cube-state` không uniform-solved; bỏ kỳ vọng disabled-đang-animation.
- Thêm E2E: home tile F đổi state; keyboard `r→R` về uniform-solved rồi `Shift+R` xoay lại; 12 tiles chờ enabled; timer-running pad F; Learn basic-1 Bước 2 tile R expected tiến, tile sai→notice→Reset xóa; Learn Random giữa Play→freeCube notice + cube non-solved.
  - 2 lỗi locator của QA đã tự sửa: tab "Bước 2" là `listitem` nên dùng `.lesson-step-tab` nth(1); summary đúng `0 / 13 bước`.
- Verify: thêm resume basic-5 (`PUT stepIndex=2` → reload → Học → "Bước 2" + 6 `.move-chip`, PASS); giữ basic-1 + guide-card; `Tráo khối` → `/Ngẫu nhiên/`; TECH regex 5 route.

### Việc còn lại

- Không còn lỗi gate. Tuan review UI/UX bằng mắt (app tại LAN IP), comment/đi chỉ từng dòng.
- Nếu thêm yêu cầu, tạo task mới và chạy lại `npm run verify`.
