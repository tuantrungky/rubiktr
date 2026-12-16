Bạn là saq (worker code-support). Chỉ làm đúng 2 việc sau trong repo /home/tpine/Documents/13-12-2026/rubik-trainer. KHÔNG sửa src/ hay shared/ (thuộc opencode). KHÔNG chia việc tiếp.

Việc 1 — Kiểm chứng độc lập solver (báo cáo, không sửa code):
- File solver: src/solver/solve.ts, hàm solveCube(stickers54, scheme) trả MoveToken[].
- Viết script tạm scripts/saq-verify-solver.mjs (hoặc .ts chạy bằng tsx nếu có sẵn — kiểm tra package.json trước; nếu không có tsx, dùng cách test hiện có: thêm test vào tests/unit/saq-solver-check.test.ts là HỢP LỆ vì tests/ thuộc quyền của bạn).
- Kiểm tra: 30 scramble ngẫu nhiên (dùng CubeEngine.applyMoves với chuỗi ngẫu nhiên) → solveCube → apply lời giải bằng CubeEngine → phải isSolved. Đếm số nước trung bình/tối đa.
- Kiểm tra các trạng thái lỗi: thừa màu (1 màu 10 viên), thiếu màu, tâm trùng màu đối diện, trạng thái không thể có (lật 1 cạnh) → solver phải trả lỗi tiếng Việt, không crash, không treo.
- In kết quả rõ ràng: N/N pass, số nước min/avg/max, danh sách lỗi nếu có. Nếu phát hiện solver sai → giữ nguyên code, báo cáo chi tiết (scramble cụ thể) để master-orc xử lý.

Việc 2 — Tài liệu:
- Thêm mục vào README.md (đọc README hiện tại trước, chèn đúng chỗ): mô tả phím mặc định WASDFX (U=W, F=A, L=S, B=D, R=F, D=X, Shift+phím = ngược chiều), cách đổi phím trong KeyMapEditor, tính năng "Giải theo màu" (tô 54 ô, ràng buộc 9 viên/màu, 6 tâm định nghĩa bảng màu), lưu ý lời giải beginner khá dài (~130 nước) nên animation lâu ở tốc độ 1x.
- Nếu README không tồn tại, tạo mới ngắn gọn.

Giới hạn: tối đa 240 giây. Chạy test bạn viết để xác nhận pass trước khi báo. Báo cáo cuối: việc 1 kết quả từng test, việc 2 file đã sửa, test thực tế đã chạy và kết quả thật.
