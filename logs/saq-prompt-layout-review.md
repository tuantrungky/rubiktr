# TASK: Phản biện bố trí (layout) video/GIF trong app — ĐỌC file của opencode rồi chấm, KHÔNG code

Repo: /home/tpine/Documents/13-12-2026/rubik-trainer
File cần đọc: logs/layout-opencode.md (đề xuất của opencode, sẽ có khi bạn bắt đầu; nếu chưa có, chờ bằng lệnh `sleep 20` rồi đọc lại tối đa 3 lần).
Tài sản: videos/<id>.mp4 (28 file, 1.3–7.3MB, 1280x720), videos-gif/<id>-slow025.gif (~8MB/file, 1280x720, chạy chậm 0,25x). File tham chiếu dung lượng thật: logs/batch-manifest.json (có size từng mp4).

## Việc của bạn (text-only, đo bằng lệnh chữ, KHÔNG xem hình, KHÔNG gọi vision_analyze)
1. Đọc logs/layout-opencode.md. Trích các con số chính nó đề xuất: max-width hiển thị, rule chọn mp4/GIF, kích thước mobile.
2. Kiểm tra bằng số THẬT (chạy lệnh, không tin miệng):
   - Tổng dung lượng nếu tải kèm cả 28 GIF cùng lúc (cộng size videos-gif/) — con số MB cụ thể.
   - Dung lượng nếu chỉ tải 1 GIF trung bình / 1 mp4 trung bình (trung bình từ manifest).
   - Nếu đề xuất hiển thị GIF ở max-width nhỏ (vd 480px) trên mobile mà vẫn tải file 1280px gốc: tính tỉ lệ lãng phí (bytes tải vs bytes cần) — nêu số lần.
   - Kiểm tra aspect-ratio: mọi file đều 1280x720 (16:9) — khẳng định bằng ffprobe vài file mẫu nếu cần.
3. Chấm từng đề xuất trong layout-opencode.md: HỢP LÝ / CẦN SỬA + lý do bằng số. Đặc biệt soi: (a) có chỗ nào phá layout hiện tại trong App.tsx không (đọc lướt App.tsx layout thật), (b) mobile có phải tải file quá nặng không, (c) có quên lazy-load/poster/reduced-motion không.
4. Đề xuất phiên bản chốt của RIÊNG bạn trong 5-8 dòng cuối: vị trí đặt, max-width desktop/mobile, khi nào mp4 khi nào GIF, tải thế nào. Phải dựa trên số đã đo ở bước 2.

## Đầu ra
- In báo cáo ra stdout VÀ ghi file `logs/layout-saq-review.md` (terminal cat > file).
- Kết luận một dòng cuối: ĐỀ XUẤT OPCODE ĐẠT / ĐẠT VỚI SỬA (liệt kê sửa) / CHƯA ĐẠT.
- KHÔNG sửa src/, shared/, videos-src/, videos/, videos-gif/. Chỉ đọc + đo + viết file báo cáo của bạn.
