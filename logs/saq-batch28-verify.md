# SAQ Batch 28 Video — Báo cáo kiểm chứng text-only (không xem hình)
Ngày: 2026-12-16 | Agent: SAQ | Phương pháp: sha256sum, stat, ffprobe, node verify-pose.mjs

## B1 — Manifest (logs/batch-manifest.json)
- pass=28 / fail=0 / total=28, 28 entries khớp claim.
- Tổng moves_count (cộng độc lập từ 28 entry): 219.
- Tổng thời lượng: 373.8s.

## B2 — sha256 + size đối chiếu độc lập
- sha256 khớp: 28/28. size_bytes khớp: 28/28.
- Không có id nào lệch.

## B3 — ffprobe (codec/width/height/r_frame_rate/nb_frames/duration/pix_fmt)
- Đặc tả h264 / 1280x720 / 30/1 fps / yuv420p: 28/28 đạt.
- nb_frames khớp expected_frames của manifest: 28/28; duration khớp manifest: 28/28.

## B4 — Đối chiếu curriculum
- shared/curriculum.ts: 127 id trong ALGORITHMS (toàn bộ curriculum).
- 28 id của manifest đều thuộc curriculum: 28/28, không thiếu, không thừa (manifest là tập con đúng của curriculum).
- Tổng moves_count độc lập = 219, khớp yêu cầu 219.

## B5 — verify-pose.mjs (mẫu gốc videos/sexy-move.mp4)
- PASS t=0s, t=2.4s, t=3.8s, t=5.2s, t=8s (5/5 mốc, engine == model từng mốc).
- PASS lặp "R U R' U'" trở về solved lần thứ 6.
- KẾT LUẬN: PASS — exit code 0. Mẫu gốc không bị phá.

## B6 — Hash mẫu gốc
- sha256sum videos/sexy-move.mp4 = 67cd04ab452941130e44ab9fb38403ad842ea16b1cf008ade934205770559df5
- Khớp chính xác hash gốc khai báo. File không bị ghi đè.

## KẾT LUẬN
BATCH 28 VIDEO ĐẠT — toàn bộ 6 mốc kiểm chứng độc lập PASS, không có sai lệch nào so với manifest và mẫu gốc nguyên vẹn.
