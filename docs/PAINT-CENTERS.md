# Viên tâm tô được + sơ đồ màu tùy chỉnh (2026-12-22)

Phạm vi: `feat/paint-centers-2026-12-22` (code `654d96d`, `500eb71`, `7adc806`; docs `7adc806` + follow-ups).
Quyết định chi tiết: DECISIONS.md mục 2026-12-22. Tài liệu này là ma trận hành
vi + bản đồ test + QA thủ công đã chạy ngày 2026-12-22.

## Quy tắc hành vi

| Tình huống | Hành vi | Nguồn |
| --- | --- | --- |
| Tô viên tâm (2D) | Được phép — `CubeNet2D` truyền `lockCenters: false` | `src/components/CubeNet2D.tsx` |
| Tô tâm bằng màu tâm khác đang dùng | Từ chối: “Màu X đã dùng ở viên tâm khác — chọn màu khác” | `findOtherCenterWithColor`, `getDuplicateCenterMessage` (`src/utils/faceletModel.ts:164-180`), guard trong `applyPaintAction` |
| Tẩy một tâm | Được phép; màu đó được giải phóng cho tâm khác dùng lại | guard trên chỉ chặn khi tâm *khác* còn giữ màu |
| Giới hạn 9 ô/màu | Giữ nguyên (tính cả viên tâm) | check `counts[tool] >= 9` trong `applyPaintAction` |
| Sơ đồ tâm không hợp lệ (thiếu tâm / trùng màu / 2 mặt đối diện cùng màu) | Chẩn đoán + `isSolvedState` trả `false`; solver từ chối | `validateCenters` (`faceletModel.ts:120-136`), `validateAndCanonicalize` |
| `Xoá trắng` | Xóa ngay 54 ô (kể cả tâm) → `'.'.repeat(54)`, Hoàn tác khôi phục; lời nhắn: “Bảng đã trắng. Viên tâm đang trống — bạn có thể tự tô (mỗi tâm một màu khác nhau), bấm Tô sẵn solved hoặc ↶ Hoàn tác.” | `CubeNet2D.tsx:333` |
| `Tô sẵn solved` | Điền bảng về sơ đồ solved chuẩn (SOLVED_STATE_STRING) | `CubeNet2D.tsx:348` |
| Vào chế độ tô | Bảng ở trạng thái solved (6 tâm điền sẵn) | hành vi hiện hành, xác minh runtime |
| Bảng sơ đồ tùy chỉnh hợp lệ + “Áp dụng & Giải” | Thông báo “Khối đã giải xong — hãy bấm Ngẫu nhiên hoặc xoay thử nhé!” (không lỗi “chưa hợp lệ”) | `FreeSolvePage.tsx` solveForState nhánh `canonicalState === SOLVED` |
| Banner 🎉 “Đã giải xong khối!” | Vẫn cần `showSolutions` (chỉ bật khi giải bảng chưa solved; mọi thay đổi tô xóa panel) — gating cũ, không đổi | `FreeSolvePage.tsx:706` |
| Reset trang Tự do + editor 2D | “Về Solved”; timer giữ “Đặt lại” | `App.tsx`, `ControlBar.tsx`, `FaceletEditor.tsx` |

## Hoàn tác / Làm lại

- Mọi thao tác tô/tẩy tâm đi qua `applyPaintAction` nên vào stack undo/redo
  (`usePaintHistory`, 30 snapshot). Tô tâm hợp lệ → undo → redo khớp trạng thái.
- Thao tác bị từ chối (trùng màu tâm) KHÔNG đổi trạng thái và KHÔNG đẩy stack
  (`changed: false` + error message).
- `Xoá trắng` đẩy snapshot cũ lên stack → Hoàn tác khôi phục cả 6 tâm.

## Sơ đồ tùy chỉnh (custom scheme)

- `isSolvedState(state)` (`faceletModel.ts:148-161`): đủ 54 ô, không ô trống,
  `validateCenters` hợp lệ, và 9 ô mỗi mặt cùng màu với viên tâm mặt đó.
  Sơ đồ chuẩn là trường hợp đặc biệt; hoán đổi U/D (kèm tâm) vẫn “đã giải”.
- Solver hiểu sơ đồ do 6 tâm quy định (`validateAndCanonicalize` + multiplan);
  test solver: `solver.test.ts:62` “giải theo sơ đồ màu khác do 6 viên tâm quy định”.
- Lưu ý UX: bảng tự tô solved rồi bấm “Áp dụng & Giải” nhận thông báo đã giải,
  không hiện banner 🎉 — banner chỉ cho luồng panel giải pháp (hành vi từ trước).

## Bản đồ test

Unit (`tests/unit/`):

- `facelet-model.test.ts:53` khóa tâm khi `lockCenters: true` (legacy; CubeNet2D truyền `false`)
- `facelet-model.test.ts:86` giới hạn 9 ô/màu tính cả tâm
- `facelet-model.test.ts:101` tô tâm: cho phép màu chưa dùng, chặn trùng tâm khác, tẩy giải phóng màu
- `facelet-model.test.ts:175` `isSolvedState` chấp nhận sơ đồ tùy chỉnh hợp lệ, từ chối bảng lỗi/trộn
- `facelet-model.test.ts:215` hoàn tác/làm lại thao tác tô và tẩy viên tâm
- `facelet-editor.test.ts:11,25` nút reset editor là “Về Solved”
- `facepad.test.ts:264-280` nhãn “Về Solved” trên ControlBar/facepad

E2E (`tests/e2e/`):

- `cube-controls-ux.spec.ts:201` Free-color UX: tâm tô được + độc nhất, từ chối trùng, Xoá trắng → 54, undo/redo tâm, “Về Solved”
- `cube-controls-ux.spec.ts:295` Camera button styling: outlined primary, chiều cao, không tràn, axe qua light/dark/neon
- `clear-paint.spec.ts:7,31` Xoá trắng xóa hết; tô lại viên tâm sau khi xóa
- `free-solve.spec.ts:84` “Về Solved” trên trang Tự do
- `learn-redesign.spec.ts:323` “Về Solved” (luồng learn/paint)

## QA thủ công (đã chạy 2026-12-22 — saq)

Script Playwright độc lập 53 check trên preview build (`:4173`, chromium headless):

1. Nhãn reset: “Về Solved” đúng ở chế độ xoay + tô; không còn “Về solved”/“Đặt lại” cho action này; timer giữ “Đặt lại”; trang chủ hiện “Về Solved”.
2. Tẩy tâm U được (ô `[4]` trống); tô U tâm xanh lá khi tâm F xanh lá → bị từ chối với message tiếng Việt; tẩy F tâm rồi tô lại U xanh lá → thành công; undo/redo khớp.
3. `Xoá trắng` → 54 ô trống; message mời tự tô tâm (không còn “…để có viên tâm”).
4. Tô 6 tâm độc nhất trên bảng đã xóa → OK; tô tiếp 48 ô theo sơ đồ hoán đổi U/D → state đúng từng ký tự; `isSolvedState` (import module thật trong browser) = `true` với sơ đồ tùy chỉnh, `false` với bảng trống/trộn; “Áp dụng & Giải” → thông báo “Khối đã giải xong”, không lỗi “chưa hợp lệ”.
5. Nút 📷 Quét camera: `border-color` = `--primary-color` ở cả 3 theme; chiều cao ≥44px desktop 1280, ≥48px ở 360×800 và 390×844; không tràn ngang; focus ring `3px solid var(--focus-ring)`; axe = 0 violation ở cả 3 theme.

Gate đầy đủ 2026-12-22: typecheck ✓, lint ✓, unit 240/240 ✓, integration 13/13 ✓, check:storage ✓, build ✓, E2E 54/54 ✓ (baseline 2026-12-21: 40/40 — thêm 3 test tâm/camera mới), verify:p1p2 PASS ✓.