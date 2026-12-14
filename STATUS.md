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