# F4 giai đoạn 1 — Audit ký hiệu & viết lại hướng dẫn

Ngày: 2026-12-15. File kiểm chứng: `tests/unit/curriculum-audit.test.ts`.
Engine là nguồn sự thật (`shared/cubeEngine.ts`), không sửa engine.

## Bảng audit notation (28 thuật toán)

`order` = số lần lặp notation từ khối solved để quay lại solved (`algorithmOrder`, max 24).
Cột "KT" = test audit pass (order hữu hạn ≤ 24 và, với thuật toán giải thế, áp đúng order lần thì `isSolved`).

| id | notation | order | order khai báo | KT |
| --- | --- | --- | --- | --- |
| algo-notation-demo | `R R' U U' F F' L L' D D' B B' R2` | 2 | 2 | pass |
| algo-right-hand | `R U R' U'` | 6 | 6 | pass |
| algo-left-hand | `L' U' L U` | 6 | 6 | pass |
| algo-cross-flip | `F' U L' U'` | 10 | 10 | pass |
| algo-cross-land | `F2 R2 B2 L2` | 6 | 6 | pass |
| algo-second-layer-right | `U R U' R' U' F' U F` | 15 | 15 | pass |
| algo-second-layer-left | `U' L' U L U F U' F'` | 15 | 15 | pass |
| algo-yellow-cross | `F R U R' U' F'` | 6 | 6 | pass |
| algo-oll-cross-l | `f R U R' U' f'` | 6 | 6 | pass |
| algo-oll-cross-dot | `F R U R' U' F' f R U R' U' f'` | 6 | 6 | pass |
| algo-sune | `R U R' U R U2 R'` | 6 | 6 | pass |
| algo-antisune | `R U2 R' U' R U' R'` | 6 | 6 | pass |
| algo-oll-h | `R U2 R' U' R U R' U' R U' R'` | 3 | 3 | pass |
| algo-oll-pi | `R U2 R2 U' R2 U' R2 U2 R` | 6 | 6 | pass |
| algo-oll-u | `R2 D R' U2 R D' R' U2 R'` | 3 | 3 | pass |
| algo-oll-t | `r U R' U' r' F R F'` | 3 | 3 | pass |
| algo-oll-l | `F' r U R' U' r' F R` | 3 | 3 | pass |
| algo-niklas | `U R U' L' U R' U' L` | 3 | 3 | pass |
| algo-final-corners | `R' D' R D` | 6 | 6 | pass |
| algo-f2l-pair-1 | `R U' R'` | 4 | 4 | pass |
| algo-f2l-pair-2 | `R U R'` | 4 | 4 | pass |
| algo-f2l-pair-3 | `F' U' F` | 4 | 4 | pass |
| algo-t-perm | `R U R' U' R' F R2 U' R' U' R U R' F'` | 2 | 2 | pass |
| algo-y-perm | `F R U' R' U' R U R' F' R U R' U' R' F R F'` | 2 | 2 | pass |
| algo-ua-perm | `R U' R U R U R U' R' U' R2` | 3 | 3 | pass |
| algo-ub-perm | `R2 U R U R' U' R' U' R' U R'` | 3 | 3 | pass |
| algo-h-perm | `M2 U M2 U2 M2 U M2` | 2 | 2 | pass |
| algo-z-perm | `M2 U M2 U M' U2 M2 U2 M' U2` | 2 | 2 | pass |

**Sửa notation:** không có. Toàn bộ 28 thuật toán có order hữu hạn ≤ 24 và khớp `order` khai báo; không có thuật toán nhận dạng (lessonIds rỗng hoặc mô tả nói rõ là nhận dạng) nên mọi entry đều được kiểm tra apply-order về solved.

## Việc 2 — Viết lại hướng dẫn

- 16/16 bài (7 basic + 5 intermediate + 4 advanced).
- 51/51 step: body theo mẫu **Mục tiêu → Cách làm (đánh số) → Kiểm tra**; thêm `hint` cho cả 51 step.
- 32/32 quiz: explanation nêu vì sao đáp án đúng và vì sao các lựa chọn sai chính bị loại. Không đổi `options`/`correctIndex` (không phát hiện đáp án sai).
- 28/28 algorithm: giữ nguyên id/lessonIds/notation, bổ sung câu "Phân rã: …" (setup/trigger) vào `description`.
- Giữ nguyên toàn bộ `id`, `moves`, `algorithmId`, `tip` của step.

## Kiểm chứng

- `npx tsc --noEmit`: sạch.
- `npx eslint shared/curriculum.ts tests/unit/curriculum-audit.test.ts`: sạch.
- `npx vitest run tests/unit/curriculum-audit.test.ts`: 30/30 pass.
- `npx vitest run tests/unit`: 111/111 pass (13 file).

## Kết quả kiểm chứng độc lập (saq)

Ngày: 2026-12-15. Test: `tests/unit/saq-curriculum-check.test.ts` (viết độc lập, không dùng lại `curriculum-audit.test.ts`; tự tính bậc notation từ khối solved bằng `CubeEngine`). Lệnh: `npx vitest run tests/unit/saq-curriculum-check.test.ts` → **8/8 pass**. `eslint` + `tsc --noEmit` trên file test: sạch.

- **A — order (28/28 pass):** bậc thật do test tự tính khớp `order` khai báo và `expectedCheck.order` của cả 28 thuật toán; áp đúng `order` lần notation từ solved đều về solved; mọi bậc ≤ 24. Khớp bảng audit ở trên, không phát hiện sai lệch.
- **B — cấu trúc (pass):** 16 bài (7 basic + 5 intermediate + 4 advanced); mọi bài ≥ 3 steps và ≥ 2 quizzes; tổng đúng 51 steps / 32 quizzes — khớp báo cáo opencode.
- **C — hint (51/51 pass):** mọi step có `hint` không rỗng.
- **D — quiz explanation (32/32 về nội dung, 7/32 theo criterion nguyên văn):** mọi explanation đều dẫn ra đáp án đúng (mẫu "Đáp án đúng: …" kèm lý do loại đáp án sai). Tuy nhiên nếu yêu cầu solution chứa NGUYÊN VĂN chuỗi `options[correctIndex]` thì chỉ 7/32 đạt; 10/32 chỉ khác hoa/thường (vd adv-2-quiz-1 "Tối đa 8 bước" vs "tối đa 8 bước"); 15/32 là paraphrase (vd basic-1-quiz-1: option "Xoay mặt phải 90° ngược chiều kim đồng hồ", explanation viết "…R' là xoay 90° ngược chiều kim đồng hồ khi nhìn vào mặt phải"). Đây là khác biệt văn phong, không phải đáp án sai; muốn đạt criterion nguyên văn thì cần sửa text explanation (thuộc quyền opencode, saq không sửa).
- **E — tham chiếu (pass):** không có `algorithmId` hỏng trong steps và `lesson.algorithmIds`.

Kết luận: các claim của opencode (28/28 notation, 51 step, 32 quiz, hint đủ, không tham chiếu hỏng) đều được xác nhận độc lập; điểm lệch duy nhất là criterion "explanation chứa nguyên văn đáp án đúng" chỉ đạt 7/32 ( xem mục D).
