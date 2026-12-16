# F4 giai đoạn 1: notation audit + viết lại hướng dẫn 16 bài trong shared/curriculum.ts

Workdir: /home/tpine/Documents/13-12-2026/rubik-trainer
Quyền sở hữu: bạn sửa CHỈ shared/curriculum.ts + thêm tests/unit/curriculum-audit.test.ts.
KHÔNG sửa src/, src/cube3d/, shared/cubeEngine.ts (engine là nguồn sự thật). UI copy tiếng Việt.

## Bối cảnh (đã kiểm chứng)
- shared/curriculum.ts: ALGORITHMS (dòng ~46, ~20 thuật toán: id, notation, mô tả, lessonIds),
  LESSONS (dòng ~502, 16 bài: 7 basic, 5 intermediate, 4 advanced; mỗi bài 3 steps + 2 quizzes).
- Step hiện có: id, title, body, tip, moves, algorithmId?. Quiz: question, options,
  correctIndex, explanation.
- Engine: algorithmOrder(notation, maxOrder=24) và CubeEngine.applyMoves/isSolved trong
  shared/cubeEngine.ts — dùng để audit, không sửa engine.

## Việc 1 — Notation audit (test thật)
Viết tests/unit/curriculum-audit.test.ts:
- Với MỌI algorithm trong ALGORITHMS: order = algorithmOrder(notation) phải hữu hạn (<=24).
  Nếu >24 hoặc Infinity: test FAIL kèm id + notation (để lộ lỗi thật, không che).
- Với thuật toán mà lessonIds rỗng HOẶC mô tả nói rõ là thuật toán nhận dạng: ghi chú trong
  test name; KHÔNG ép apply-order phải về solved. Các thuật toán còn lại: áp dụng notation
  lên khối solved order lần -> trạng thái phải quay về solved (isSolved).
Chạy test, ghi kết quả THẬT vào summary (algorithm nào fail, order bao nhiêu). Nếu có notation
sai theo WCA: sửa notation trong ALGORITHMS cho đúng chuẩn (ghi rõ sửa gì, vì sao) rồi chạy lại.

## Việc 2 — Viết lại hướng dẫn chi tiết (shared/curriculum.ts)
Với TOÀN BỘ 16 bài (7 basic + 5 intermediate + 4 advanced):
- Mỗi step: viết lại body theo mẫu "Mục tiêu → Cách làm (đánh số) → Kiểm tra": câu ngắn cho
  trẻ 8-12 tuổi, thuật ngữ nhất quán (mặt trên/dưới/trái/phải/trước/sau, "xoay theo chiều kim
  đồng hồ khi nhìn vào mặt đó"). Thêm field tuỳ chọn `hint` = dấu hiệu nhận biết đã làm đúng.
  GIỮ NGUYÊN: id, moves, algorithmId, tip (tip chỉ sửa nếu sai kỹ thuật). Không đổi shape cũ.
- Mỗi quiz: explanation phải giải thích vì sao đáp án đúng đúng và vì sao lựa chọn sai bị loại
  (ít nhất nêu lý do cho các lựa chọn sai chính). correctIndex/options chỉ đổi nếu sai thật
  (ghi rõ); đáp án đúng phải suy ra trực tiếp từ body của step tương ứng của cùng bài.
- ALGORITHMS: bổ sung/giữ mô tả phân rã cụm nếu có (setup/trigger) vào mô tả hiện tại bằng
  tiếng Việt ngắn; không đổi id/lessonIds trừ khi audit Việc 1 bắt buộc sửa notation.

## Kiểm chứng bắt buộc
- npx tsc --noEmit sạch; eslint file sửa sạch.
- npx vitest run tests/unit/curriculum-audit.test.ts pass (trừ khi audit phát hiện lỗi thật
  chưa sửa được — khi đó báo cáo rõ, không nới lỏng test).
- npm run verify càng xanh càng tốt nhưng E2E có thể chạm UI text: nếu verify vỡ do text đổi,
  ghi rõ trong summary (master-orc sẽ xử lý phần test sau; KHÔNG tự sửa tests/ ngoài file audit).

## Giới hạn & báo cáo
- Chỉ sửa: shared/curriculum.ts + tests/unit/curriculum-audit.test.ts (+ docs/F4-audit.md nếu
  cần bảng audit — ghi vào đó, không ghi vào F4-plan.md).
- Timeout ~10 phút. Báo cáo cuối: bảng audit (id, notation, order, pass/fail), danh sách sửa
  notation nếu có, số bài/step/quiz đã viết lại, kết quả test THẬT.
