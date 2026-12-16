# F4: chuẩn hóa explanation quiz — nguyên văn đáp án đúng ngay sau "Đáp án đúng:"

Workdir: /home/tpine/Documents/13-12-2026/rubik-trainer
Chỉ sửa shared/curriculum.ts (25 explanations). KHÔNG đổi options, correctIndex, body, id, moves.

## Việc
Mọi quiz trong LESSONS hiện có explanation bắt đầu bằng mẫu "Đáp án đúng: ..." nhưng 25/32 câu diễn đạt lại đáp án đúng bằng lời riêng (paraphrase) chỉ 7/32 khớp NGUYÊN VĂN chuỗi options[correctIndex] (kiểm chứng độc lập của saq ở tests/unit/saq-curriculum-check.test.ts nhóm D).

Chuẩn hóa TỪNG explanation như sau:
- Mở đầu bằng đúng cấu trúc: `Đáp án đúng: <nguyên văn options[correctIndex]>.` (kèm dấu chấm kết câu nếu option không có).
- Phần sau dấu chấm: giữ nguyên văn hiện tại giải thích vì sao đúng + vì sao từng lựa chọn sai bị loại; chỉ cắt bỏ phần paraphrase trùng lặp ngay sau "Đáp án đúng:" nếu nó lặp lại ý đáp án (tránh đọc thừa 2 lần). Văn phong ngắn gọn, dễ hiểu cho trẻ 8-12 tuổi, thuật ngữ nhất quán với body của bài (mặt trên/dưới/trái/phải/trước/sau).
- 7 câu đã khớp nguyên văn: giữ nguyên, không động.

## Kiểm chứng bắt buộc
- npx vitest run tests/unit/saq-curriculum-check.test.ts: nhóm D về khớp nguyên văn phải đạt 32/32 (test hiện tại chấm 3 mức: nguyên văn / hoa-thường / marker — sau sửa, mức nguyên văn phải 32/32; nếu cần, cập nhật test nhóm D thành assert nguyên văn 32/32 là được phép vì tests thuộc phạm vi việc này).
- npx tsc --noEmit, eslint shared/curriculum.ts sạch; npm run verify xanh toàn bộ.

## Giới hạn
- Chỉ sửa shared/curriculum.ts + (nếu cần cho assert) tests/unit/saq-curriculum-check.test.ts.
- Timeout 5 phút. Báo cáo: số câu đã sửa, kết quả test thật trước/sau, verify EXIT.
