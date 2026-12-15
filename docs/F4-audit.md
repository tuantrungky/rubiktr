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
