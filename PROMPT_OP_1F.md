# Task 1f/1 — Hoàn tất Foundation (không làm lại engine)

Workspace: `/home/tpine/Documents/13-12-2026/rubik-trainer`

Đã có: `shared/types.ts`, `shared/notation.ts`, `shared/cubeEngine.ts` (54 facelet + geometry 9x9x9), `shared/scramble.ts`, `shared/stats.ts`, `package.json`, `node_modules`.
Đã KHÔNG có: `tsconfig.shared.json`, `tsconfig.server.json`, `vitest.config.ts`, `tests/**`, `shared/curriculum.ts`, `shared/glossary.ts`, `scripts/check-no-browser-storage.mjs`, `STATUS.md`. `scripts/_scratch*.ts` là thử nghiệm tạm, phải xoá.

Quy tắc:
- Đọc `SPEC.md` (§7 curriculum 16 bài, §8 engine/notation/axis, §9 stats), `DECISIONS.md`, `PROMPT_OP_1.md` và toàn bộ `shared/*.ts`. KHÔNG rewrite engine/notation/scramble/stats trừ khi test chứng minh bug; nếu bug, sửa tại chỗ + thêm test.
- Phase 1 chỉ: `shared/**`, `tests/unit/**`, `scripts/check-no-browser-storage.mjs`, `tsconfig.shared.json`, `tsconfig.server.json`, `vitest.config.ts`, `STATUS.md`. KHÔNG `src/**`, `server/**`, `tests/e2e/**`, `README/VERIFY/verify.sh`, UI/backend. Không đổi `SPEC.md`, `DECISIONS.md`, prompt của các task khác.
- Engine 54 facelet là nguồn sự thật; 3D sau này dựng body 9x9x9 từ `FACELET_GEOMETRY`/`faceletsAtPosition`; không tạo engine/third axis/transform thứ hai. Dùng `AXIS_CONVENTION` có sẵn.
- Thêm `export const MAX_APPLY = 500` trong `shared/cubeEngine.ts`; `applyMoves` > 500 token ném `RangeError`; `applyMove` một move thì không cần giới hạn. Test.
- `notation.ts` có `flipMove` trùng `invertMove` (cả hai đều đảo ngược). Bỏ `flipMove` nếu không ai dùng, hoặc sửa đúng ý nghĩa; không thêm API thừa.
- Curriculum 16 bài theo `SPEC.md` §7: 7 basic + 5 intermediate + 4 advanced. Advanced = tổng quan CFOP + 2-Look OLL/PLL phổ biến, KHÔNG full 21 PLL. Dùng ID/order/stage chính xác; mỗi algorithm có `setupMoves` + `notation` + `expectedCheck` hợp lý; MỌI algorithm phải pass `runAlgorithmCheck`. Không gán `solved` cho thuật toán chỉ giữ F2L/OLL; không nới test để pass. Nếu algorithm fail, sửa setup/notation/check theo lý do cubing.
- `shared/glossary.ts`: thuật ngữ/notations, định nghĩa tiếng Việt ngắn + ví dụ.
- `scripts/check-no-browser-storage.mjs`: quét `shared` và `src` (nếu có), bỏ qua `node_modules/dist/data/certs`, báo `file:dòng` với `localStorage/sessionStorage/indexedDB/document.cookie/window.*`, exit 1 nếu có, exit 0 nếu sạch; không quét chính script.
- Configs: `tsconfig.shared.json` (shared + tests/unit, ESNext/Bundler, strict, noEmit); `tsconfig.server.json` (server + shared, NodeNext, types node, noEmit); `vitest.config.ts` (environment node, include `tests/unit/**/*.test.ts` và `tests/integration/**/*.test.ts`; integration có thể chưa tồn tại).
- Tests unit: notation (valid/invalid, suffix, wide, whole, invert/normalize/expand, rỗng/mảng); engine (solved, inverse, 180, composition, M/E/S, wide/slice, x/y/z, move/state không hợp lệ, `hasValidColorCounts`, getter mặt, `MAX_APPLY`); scramble (seed deterministic, độ dài, không trùng trục, validate valid/invalid/20); stats (effective +2/DNF, best/mean/Ao5/Ao12 với 0/1/2 DNF, +2, rỗng, cửa sổ, format); curriculum/glossary (16 ID unique/order/stage counts, algorithmIds tồn tại, `runAlgorithmCheck` cho mọi algorithm). Không dùng screenshot/UI.
- Chạy và để green: `npm run typecheck:shared`, `npm run test:unit`, `npm run check:storage`. Sửa cho pass; không bỏ test để pass. Nếu timeout/blocked: dừng, ghi `STATUS.md` phần đã làm/chưa + lỗi; không treo, không tạo file ngoài phạm vi.
- `STATUS.md`: files đã tạo, kết quả test/typecheck/check tóm tắt (kèm output thật), giả định, phase tiếp theo (OP_2 backend, 3A/3B UI/3D). Không claim pass nếu chưa chạy.
- Không git commit; không đổi file ngoài phạm vi. Nếu cần thêm dependency, dừng và ghi `BLOCKED.md` + báo.

Timeout: 590s. Nếu chưa xong, stop và ghi STATUS; không loop.