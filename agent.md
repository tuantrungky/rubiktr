# AGENT.md — ghi nhớ cho agent tiếp tục (rubik-trainer)

_Đọc file này trước khi làm việc gì với repo. Mục đích: không mất context giữa các phiên._

## Project

- **App:** rubik-trainer — webapp học giải Rubik 3×3 cho trẻ em.
- **Đường dẫn:** `/home/tpine/Documents/13-12-2026/rubik-trainer`
- **Chạy (2026-12-21):** app client-side thuần — `npm run dev` → `http://127.0.0.1:5173` (hoặc bản deploy GitHub Pages base `/rubiktr/`). Không cần server; `server/` + `npm start` (HTTPS 8443) chỉ còn là di sản cho integration test + static server E2E.
- **Dữ liệu:** `localStorage` qua `src/api.ts` (prefix `rubik-trainer-`: `-state`, `-solves` ≤2000, `-pb`, `-progressList`, `-db`). Không còn SQLite runtime; schema SQLite trong `server/db.ts` là di sản.

## Trạng thái hiện tại (2026-12-21)

- **P0 + P1 + P2 ✅ DONE** (2026-12-13/14) + **chuyển đổi client-side ✅** (2026-12-18, `0f0953e` + `7893b9a`). Chi tiết: [`STATUS.md`](STATUS.md), [`checklist.md`](checklist.md), [`DECISIONS.md`](DECISIONS.md).
- **Verify gate xanh** (đo thực tế 2026-12-21): typecheck 0 lỗi, lint PASS, unit+integration 186/186, integration 13/13, check:storage PASS, build OK, E2E 33/33, verify:p1p2 75/75.
- **Residue chưa dọn** (chờ quyết định Tuan): `server/*.ts`, `tests/integration/*`, proxy `/api` trong `vite.config.ts`, scripts `start`/`cert` trong `package.json`, vài lời gọi `/api/state` trong `tests/e2e/learn-redesign.spec.ts`. UI không dùng bất kỳ thứ nào trong số đó.

## Ràng buộc cứng (KHÔNG bao giờ vi phạm) — cập nhật 2026-12-21

1. **`localStorage` chỉ trong `src/api.ts`, prefix `rubik-trainer-`**; `sessionStorage`/IndexedDB/cookie **cấm** toàn repo. Gate `npm run check:storage` phải luôn xanh. _(Thay cho ràng buộc cũ "cấm localStorage, mọi thứ qua /api/*" — đã hết hiệu lực từ 2026-12-18.)_
2. Không phụ thuộc seed/sample data. _(server là di sản)_
3. **`+2`/DNF chọn trước khi lưu** → 1 lần ghi/solve; Ao5/Ao12/Mean/Best client-side (`shared/stats.ts`).
4. Cert tự ký LAN-only; không mở Cloudflare Tunnel public. _(chỉ còn liên quan server di sản)_
5. Không đổi API cũ khi thêm mới. _(API `/api/*` chỉ còn trong server di sản + test)_
6. **Không xóa test đang xanh.**
7. **WCAG: đo contrast bằng code, không tin số tay** (bài học saq — agy tự phát hiện mình tính tay sai `4.12`→`4.39`).

## Pipeline tri-tool (agy → opencode → saq → master-orc verify)

- **agy** (profile `default`): plan/review TRƯỚC, hoặc phần đặc thù. Đọc code thật, chốt số liệu.
- **opencode** (CLI v2, worker chính): `opencode run --auto -m opencode/big-pickle "$(cat prompt.txt)"`, workdir=repo, background+notify. Kiểm tra quota trước (`opencode models`). Hết quota → agy `gemini-4-hydrogen-medium` hoặc master-orc fallback.
- **saq** (profile `saq`, strata `qwen4-35b-a3b-balanced` @8889): docs, log check, test, file output/convert. **KHÔNG trùng file với opencode.**
- **master-orc** (KSB): orchestrator + merge/verify gate. Read-only trên file worker (chỉ merge report/reply). Verify thật trước khi báo xong.
- Luồng: agy plan/review → opencode implement → saq verify/docs → master-orc merge/verify. Không 2 worker cùng sửa 1 file.

### Workaround saq (QUAN TRỌNG — đã mất 3 lần timeout)

`hermes --profile saq -z` bị timeout (600s+300s) vì model strata chậm (~35s/câu) + wrapper load context nặng. **Cách đã hoạt động:** gửi context đã extract trực tiếp đến strata API `http://127.0.0.1:8889/v1/chat/completions`, model `qwen4-35b-a3b-balanced`, persona saq trong system prompt. Vẫn đúng model saq, nhanh, ổn định. Cần khắc phục hẳn sau (giảm context profile hoặc tăng timeout).

## Verify gate (bắt buộc chạy, không tin báo cáo worker)

```bash
cd /home/tpine/Documents/13-12-2026/rubik-trainer
npm run verify
# = typecheck && lint && test:unit && test:integration && check:storage && build && test:e2e && verify:p1p2
```

- Worker non-zero ≠ fail: đọc log verify thật.
- Timeout opencode mặc định 180s; prompt lớn → 600s/background+notify.
- Master-orc có tổng budget (~10 phút), không chờ vô hạn. Hết → gộp kết quả + báo Tuan.

## Docs liên quan (đọc khi cần)

| File | Nội dung |
|------|----------|
| [`STATUS.md`](STATUS.md) | Trạng thái + số liệu verify gate mới nhất (đo thực tế) |
| [`checklist.md`](checklist.md) | Bản ghi lịch sử 10 bước P0/P1/P2 + gate hiện hành |
| [`docs/DISCUSSIONS/SYNTHESIS.md`](docs/DISCUSSIONS/SYNTHESIS.md) | Tổng hợp tranh luận: 8 đồng thuận + 3 bất đồng chốt + kế hoạch 10 bước |
| [`docs/DISCUSSIONS/01-agy-review-ux-ui-logic.md`](docs/DISCUSSIONS/01-agy-review-ux-ui-logic.md) | agy review: 25 phát hiện, phân loại P0/P1/P2 |
| [`docs/DISCUSSIONS/02-saq-review-qa-edge-cases.md`](docs/DISCUSSIONS/02-saq-review-qa-edge-cases.md) | saq review: 5 test thiếu, 5 edge case, 3 câu hướng dẫn |
| [`docs/DISCUSSIONS/03-debate-round1.md`](docs/DISCUSSIONS/03-debate-round1.md) | Tranh luận vòng 1 (phản biện) |
| [`docs/DISCUSSIONS/04-debate-round2.md`](docs/DISCUSSIONS/04-debate-round2.md) | Tranh luận vòng 2 (CHỐT 3 điểm A/B/C) |
| [`docs/AUDIT-CS/`](docs/AUDIT-CS/) | Audit UX/UI + logic + e2e trên baseline client-side (`7893b9a`) |
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | Kiến trúc app (đã cập nhật client-side) |
| [`HUONG-DAN-SU-DUNG.md`](HUONG-DAN-SU-DUNG.md) | Hướng dẫn sử dụng cho trẻ em (đã cập nhật theo UI hiện tại) |
| [`SPEC.md`](SPEC.md), [`DECISIONS.md`](DECISIONS.md), [`README.md`](README.md) | Spec, quyết định thiết kế, readme |

## File chính cần biết khi implement

- `src/App.tsx` — UI chính, routes, updateAppState/BroadcastChannel, luồng timer.
- `src/api.ts` — **tầng dữ liệu duy nhất** (localStorage, prefix `rubik-trainer-`).
- `src/components/TimerDisplay.tsx` — hold-to-start, pointer handlers.
- `src/cube3d/constants.ts` (`CORE_RADIUS`), `src/cube3d/CubeSceneController.ts` — lõi 3D.
- `shared/stats.ts` (`formatTimeMs`, `computeMeanOfValid`, Ao5/Ao12), `shared/notation.ts` (`isValidNotation`), `shared/curriculum.ts` (16 bài).
- `src/solver/multiplan.ts` + `src/solver/kociemba/` — solver đa phương án (4 plans) trong Web Worker.
- `scripts/check-no-browser-storage.mjs` — gate storage; `scripts/verify-p1p2.mjs` — regression P1/P2.
- `server/*`, `tests/integration/*` — di sản, chỉ cần khi động vào test server.
- `src/styles/global.css`, `src/styles/components.css`, `src/styles/layout.css` — WCAG + mobile.
- `tests/e2e/*` (33 E2E), `tests/unit/*` (21 file), `tests/integration/*` (2 file).
- `shared/types.ts` — types dùng chung.

## Quy ước giao tiếp

- Trả lời Tuan bằng **tiếng Việt**, ngắn gọn, không vòng vo.
- Mỗi câu trả lời kết thúc bằng **"Blessing"** — kiến thức giáo dục bổ sung (ví dụ tương tự / câu hỏi liên quan / ôn lại), tiếng Việt hoặc song ngữ.
- Quyết định về dữ liệu/tài nguyên là của Tuan — đề xuất xoá nhưng để anh ấy chọn.
- Task dài: kill/restart process thay vì sleep chờ; làm từng nhóm + hỏi trước khi mở scope.
- Trước mỗi task: trình kế hoạch chi tiết + tự review. DỪNG chờ Tuan xác nhận trước khi dispatch worker.