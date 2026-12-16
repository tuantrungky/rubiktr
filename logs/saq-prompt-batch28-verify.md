# TASK: Verify text-only batch 28 video (KHÔNG XEM HÌNH)

Repo: /home/tpine/Documents/13-12-2026/rubik-trainer
Manifest: logs/batch-manifest.json (28 entries, khẳng định pass 28)
Mẫu gốc: videos/sexy-move.mp4 sha256 67cd04ab452941130e44ab9fb38403ad842ea16b1cf008ade934205770559df5 — phải giữ nguyên, không bị ghi đè.

## CẤM (quan trọng nhất)
- KHÔNG gọi vision_analyze, KHÔNG trích frame xem hình. Model của bạn không có vision encoder — gọi sẽ 400 và đốt hết thời gian. Chỉ đo bằng lệnh chữ trong terminal.
- KHÔNG sửa file gì trong src/, shared/, videos-src/, videos/. Chỉ đọc + chạy lệnh kiểm chứng.

## Việc — tự kiểm độc lập, KHÔNG chép số trong manifest câu nào mà không tự chạy lại
B1. Đọc logs/batch-manifest.json: ghi số đếm pass/fail/total, tổng số nước (moves_count cộng lại), tổng thời lượng.
B2. Với cả 28 entry: tự chạy lại `sha256sum` + `stat -c%s` đối chiếu size_bytes và sha256 trong manifest. Đếm số khớp lệch. Liệt kê mọi id lệch (nếu có).
B3. Với cả 28 file: tự chạy `ffprobe` (codec, width, height, r_frame_rate, nb_frames, duration) đối chiếu manifest và đặc tả h264/1280x720/30fps. Đếm số đạt.
B4. Đọc shared/curriculum.ts đếm số ALGORITHMS và đối chiếu tập id trong manifest có đủ 28, không thiếu/không thừa. Kiểm tổng moves_count = 219.
B5. Chạy `node videos-src/rubik-algo/tools/verify-pose.mjs` — mẫu gốc vẫn PASS không bị phá.
B6. `sha256sum videos/sexy-move.mp4` đối chiếu hash gốc ở đầu prompt.

## Báo cáo (in thẳng ra stdout, ngắn)
- B1: pass/fail/total, tổng nước, tổng thời lượng từ manifest.
- B2: sha/size khớp bao nhiêu/28, liệt kê lệch.
- B3: ffprobe đạt bao nhiêu/28.
- B4: đủ id không, tổng nước độc lập 219 hay khác.
- B5: PASS/FAIL từng mốc.
- B6: hash khớp gốc hay không.
- Kết luận một dòng: BATCH 28 VIDEO ĐẠT / CHƯA ĐẠT (kèm lý do nếu chưa).
- Ghi đĩa báo cáo vào logs/saq-batch28-verify.md trước khi kết thúc (terminal: cat > file hoặc python) — nếu không ghi được thì báo nguyên văn.
