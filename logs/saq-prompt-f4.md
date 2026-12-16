Bạn là saq (worker code-support). Chỉ kiểm chứng + tài liệu, KHÔNG sửa shared/curriculum.ts hay src/ (thuộc opencode/master-orc). Không chia việc tiếp. Repo: /home/tpine/Documents/13-12-2026/rubik-trainer.

Việc 1 — Kiểm chứng ĐỘC LẬP bảng audit (không dùng lại test của opencode):
- Đọc docs/F4-audit.md + ALGORITHMS trong shared/curriculum.ts.
- Viết test riêng tests/unit/saq-curriculum-check.test.ts tự tính lại: với mỗi algorithm, dùng CubeEngine (shared/cubeEngine.ts) áp dụng notation lên khối solved rồi áp dụng tiếp (order-1) lần nữa — trạng thái phải về solved; đồng thời kiểm tra order khai báo trong curriculum (nếu có field order) khớp số lần thật.
- Kiểm tra nội dung: (a) cả 16 bài đều có đủ 3 steps + 2 quizzes; (b) mọi step có field hint không rỗng; (c) mọi quiz explanation nhắc được đáp án đúng (so chuỗi correctIndex text xuất hiện trong explanation); (d) mọi algorithmId trong steps đều tồn tại trong ALGORITHMS (không tham chiếu hỏng).
- Chạy test, báo cáo THẬT: pass/fail từng nhóm, liệt kê cụ thể bài/step/algorithm nếu fail.

Việc 2 — Tài liệu:
- Đọc docs/F4-audit.md; nếu bảng audit thiếu cột nào so với thực tế test (vd thiếu order thật), bổ sung 1 đoạn "Kết quả kiểm chứng độc lập (saq)" ngắn ở cuối file với số liệu bạn vừa chạy. Ngoài ra không sửa tài liệu khác.

Giới hạn: tối đa 240 giây. Chạy npx vitest run tests/unit/saq-curriculum-check.test.ts để xác nhận trước khi báo. Báo cáo cuối gồm: kết quả từng test thật, file đã tạo/sửa, mọi phát hiện sai lệch giữa báo cáo opencode (28/28 notation, 51 step, 32 quiz) và thực tế.
