# AGENT.md — ghi nhớ cho agent tiếp tục (rubik-trainer)

_Đọc file này trước khi làm việc gì với repo. Mục đích: không mất context giữa các phiên._

## Project

- **App:** rubik-trainer — webapp học giải Rubik 3×3 cho trẻ em.
- **Đường dẫn:** `/home/tpine/Documents/13-12-2026/rubik-trainer`
- **Chạy:** `python3 ~/.hermes/bin/https-serve.py 8443 <dir>` → `https://127.0.0.1:8443` (cert tự ký LAN-only, SAN theo IP LAN). `/api/health` kiểm tra.
- **DB:** SQLite. Schema version hiện tại: `1`.

## Trạng thái hiện tại (2026-12-13)

- **P0 (5 bước) ✅ DONE** — race saveSolve, timer lock, lõi 3D, stats, WCAG. Verify gate PASS: tsc 0, unit 43/43, integration 5/5, build OK, E2E 6/6, contrast ≥4.5.
- **P1 (bước 6–9) + P2 (bước 10) ⏳ CHƯA** — để mai. Chi tiết: [`checklist.md`](checklist.md) + [`docs/DISCUSSIONS/SYNTHESIS.md`](docs/DISCUSSIONS/SYNTHESIS.md).
- **opencode hết quota** giữa lúc làm P0 → đã fallback master-orc cho bước 5. Kiểm tra quota trước khi dispatch.

## Ràng buộc cứng (KHÔNG bao giờ vi phạm)

1. **Không `localStorage`/`sessionStorage`/IndexedDB/cookie** cho dữ liệu người dùng — mọi thứ qua `/api/*`. E2E `never writes localStorage or sessionStorage` phải luôn xanh.
2. **Server sample data tự làm sạch** — không phụ thuộc seed.
3. **`+2`/DNF chọn trước khi lưu** → 1 POST/solve; Ao5/Ao12/Mean/Best client-side.
4. **Cert tự ký, LAN-only** — không mở Cloudflare Tunnel public.
5. **Giữ API cũ** — không đổi endpoint hiện có khi thêm mới.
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
npx tsc --noEmit && npm run test:unit && npm run test:integration && npx vite build && npm run test:e2e
```

- Worker non-zero ≠ fail: đọc log verify thật.
- Timeout opencode mặc định 180s; prompt lớn → 600s/background+notify.
- Master-orc có tổng budget (~10 phút), không chờ vô hạn. Hết → gộp kết quả + báo Tuan.

## Docs liên quan (đọc khi cần)

| File | Nội dung |
|------|----------|
| [`checklist.md`](checklist.md) | Trạng thái 10 bước P0/P1/P2 + lệnh verify từng bước |
| [`docs/DISCUSSIONS/SYNTHESIS.md`](docs/DISCUSSIONS/SYNTHESIS.md) | Tổng hợp tranh luận: 8 đồng thuận + 3 bất đồng chốt + kế hoạch 10 bước |
| [`docs/DISCUSSIONS/01-agy-review-ux-ui-logic.md`](docs/DISCUSSIONS/01-agy-review-ux-ui-logic.md) | agy review: 25 phát hiện, phân loại P0/P1/P2 |
| [`docs/DISCUSSIONS/02-saq-review-qa-edge-cases.md`](docs/DISCUSSIONS/02-saq-review-qa-edge-cases.md) | saq review: 5 test thiếu, 5 edge case, 3 câu hướng dẫn |
| [`docs/DISCUSSIONS/03-debate-round1.md`](docs/DISCUSSIONS/03-debate-round1.md) | Tranh luận vòng 1 (phản biện) |
| [`docs/DISCUSSIONS/04-debate-round2.md`](docs/DISCUSSIONS/04-debate-round2.md) | Tranh luận vòng 2 (CHỐT 3 điểm A/B/C) |
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | Kiến trúc app |
| [`docs/TEST_CHECKLIST.md`](docs/TEST_CHECKLIST.md) | Checklist test hiện có |
| [`HUONG-DAN-SU-DUNG.md`](HUONG-DAN-SU-DUNG.md) | Hướng dẫn sử dụng cho trẻ em (90 dòng, chưa nhúng in-app) |
| [`SPEC.md`](SPEC.md), [`DECISIONS.md`](DECISIONS.md), [`README.md`](README.md) | Spec, quyết định thiết kế, readme |

## File chính cần biết khi implement P1/P2

- `src/App.tsx` — UI chính, luồng Practice/Timer, saveSolve.
- `src/components/TimerDisplay.tsx` — hold-to-start, pointer handlers.
- `src/cube3d/constants.ts` (`CORE_RADIUS`), `src/cube3d/CubeSceneController.ts` — lõi 3D.
- `shared/stats.ts` (`formatTimeMs`, `computeMeanOfValid`), `shared/notation.ts` (`isValidNotation`).
- `server/db.ts`, `server/routes.ts` — API + schema (thêm PATCH/DELETE ở bước 7).
- `src/styles/global.css`, `src/styles/components.css`, `src/styles/layout.css` — WCAG + mobile (bước 9 xóa CSS chết 1–156).
- `tests/e2e/app.spec.ts` (6 E2E), `tests/unit/*`, `tests/integration/*`.
- `shared/types.ts` — types dùng chung (đã có `client_id`).

## Quy ước giao tiếp

- Trả lời Tuan bằng **tiếng Việt**, ngắn gọn, không vòng vo.
- Mỗi câu trả lời kết thúc bằng **"Blessing"** — kiến thức giáo dục bổ sung (ví dụ tương tự / câu hỏi liên quan / ôn lại), tiếng Việt hoặc song ngữ.
- Quyết định về dữ liệu/tài nguyên là của Tuan — đề xuất xoá nhưng để anh ấy chọn.
- Task dài: kill/restart process thay vì sleep chờ; làm từng nhóm + hỏi trước khi mở scope.
- Trước mỗi task: trình kế hoạch chi tiết + tự review. DỪNG chờ Tuan xác nhận trước khi dispatch worker.