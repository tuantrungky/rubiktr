# TASK: Generator batch 28 video thuật toán (Three.js generic, bằng code)

Repo: /home/tpine/Documents/13-12-2026/rubik-trainer
Runtime: Node v26.8.2, hyperframes 0.9.32
Template đã đứng vừng: videos-src/rubik-algo/ (index.html, cube3d.js, pose-model.js — Sexy Move ĐẠT, videos/sexy-move.mp4 1,764,632B sha256 67cd04ab452941130e44ab9fb38403ad842ea16b1cf008ade934205770559df5).
User duyệt clip mẫu, yêu cầu: subtitle TO HƠN (40px), caption tiếng Việt + tip/trick dễ hiểu cho trẻ trong kịch bản, batch bằng code (không sửa tay 28 lần).

## Đầu vào
- shared/curriculum.ts: ALGORITHMS (28 thuật toán: id, name, notation, expectedCheck, order, fingerTrick, description). Tổng 219 nước.
- shared/cubeEngine.ts: AXIS_CONVENTION (moves U/D/L/R/F/B/M/E/S/r/l/u/d/f/b/x/y/z: axis, layerAxis, min, max, angleRad, description tiếng Việt).
- videos-src/rubik-algo/pose-model.js: chỉ quay được R/U/R'/U' ±90° hardcode (MOVES/T_END/BEATS) — phải tổng quát hoá.
- videos-src/rubik-algo/cube3d.js: renderer Three.js WebGL (26 cubie + sticker + pivot + mũi tên tube+cone, camera ortho 86px/unit tâm (640,396), GSAP paused, poseAt(t) thuần, không Date.now/Math.random/RAF) — phải tổng quát hoá theo chuỗi move.

## Việc (CHỈ trong videos-src/ + videos/, KHÔNG sửa src/, shared/, curriculum.ts)

1. **Mở rộng pose-model**: parser notation → danh sách move {token, axis, layerAxis, min, max, angle}; chép nguyên văn AXIS_CONVENTION làm nguồn sự thật (không tự chế góc). Hỗ trợ ′ (đảo dấu góc) và 2 (180°, angle ±π). Hỗ trợ wide (f/r: min..max 2 lớp), M/E/S lát giữa. `poseAt(t)` thuần hàm t, sinh cho chuỗi move tùy ý: BEAT_DUR=1.4s/nước, intro 1.0s, finale 1.4s sau nước cuối; T_END = 1.0 + n*1.4 + 1.4. Giữ API tương thích với renderThree hiện có (trả cubies + active {index, move, progress, eased}).

2. **Mở rộng cube3d**: mũi tên tự sinh từ mỗi move (axis + layer + góc), thay ARROW_CFG hardcode 4 mũi cho R/U/R'/U'. Viền vàng lớp quay giữ nguyên. GSAP timeline tự sinh theo danh sách beat (token + caption trượt). Không còn hardcode BEATS r@1.0/u@2.4/rp@3.8/up@5.2 hay window.__timelines['sexy-move'].

3. **Template index.html**: subtitle 40px (từ 31px), token chip to; intro hiển thị tên tiếng Việt + chuỗi ký hiệu; mỗi beat: token lớn + caption tiếng Việt ngắn (lấy từ AXIS_CONVENTION description của mặt đó, rút gọn cho trẻ) + 1 dòng tip/trick dễ hiểu lấy từ fingerTrick (gọn bớt); finale: dòng kiểm tra tiếng Việt (ví dụ "Lặp 6 lần sẽ trở lại như ban đầu" cho order, hoặc "Xong! Kiểm tra đạt" cho các check khác) + badge ✓.

4. **Generator** (`tools/batch-videos.mjs` hoặc .py — chọn cái chạy được bằng node hiện có): đọc trực tiếp shared/curriculum.ts (parse ALGORITHMS, không chép tay danh sách), với mỗi thuật toán:
   - sinh thư mục composition riêng `videos-src/rubik-batch/<algo-id>/` từ template (pose-model/cube3d/index.html tham số hoá theo notation + captions + tip)
   - trước khi render: đối chiếu facelet cuối 54 ký tự của chuỗi notation với CubeEngine (dùng shared/cubeEngine qua node/tsx hoặc tự chép logic applyMoves — phải chứng minh bằng log); chỉ render khi PASS
   - render: `npx hyperframes render --quality looks -o <repo>/videos/<algo-id>.mp4` trong thư mục composition đó (hoặc lệnh tương đương đã chạy thành công cho sexy-move)
   - ghi đĩa ngay sau mỗi video; lỗi 1 video → ghi FAIL vào manifest, tiếp tục video khác (không dừng loạt)
   - Thứ tự: render thử 3 video đầu (algo-right-hand, algo-f2l-pair-1, algo-h-perm vì có M2) để chứng minh generic đúng cả 3 họ move, ghi tiến độ, rồi chạy nốt 25 còn lại.

5. **Manifest** `logs/batch-manifest.json`: mỗi mục {id, name, notation, moves_count, duration_s, path, size_bytes, sha256, verify_final_pass: true/false, render_exit: 0}. Tổng kết cuối: đếm PASS/FAIL.

## Kiểm chứng bắt buộc bằng CODE (không bằng mắt, không vision)
- Mỗi video: `npx hyperframes check` exit 0 trước render (hoặc ghi nhận lỗi nếu có); verify facelet cuối PASS trước render.
- Sau render: ffprobe mỗi mp4 (h264, 1280x720, 30fps, nb_frames ≈ duration*30) + sha256 — ghi vào manifest. Không tự tính tay số liệu, phải chạy lệnh thật.
- Chạy lại `node tools/verify-pose.mjs` gốc của sexy-move để chắc không phá mẫu.

## Kỷ luật
- Chỉ sửa/tạo trong videos-src/ (rubik-batch/, pose-model/cube3d mở rộng trong template mới hoặc bản sao tham số hoá — KHÔNG phá videos-src/rubik-algo/ đang ổn định; nếu phải sửa rubik-algo thì giữ sexy-move.mp4 render lại được đúng hash cũ hoặc ghi rõ thay đổi) và videos/. KHÔNG sửa src/, shared/, curriculum.ts.
- Không tự chia việc tiếp. Không gọi vision_analyze.
- Kẹt cùng lỗi 2 lần → dừng, báo cáo nguyên văn (lệnh + stderr), phần đã xong ghi rõ.
- Báo cáo cuối ngắn: số video PASS/FAIL, 3 video mẫu đã kiểm, manifest path, lệnh render đã dùng.
- Trước khi sửa lần đầu trong videos-src/rubik-algo (nếu có): `npx hyperframes history begin --who opencode --label "batch generic"` trong thư mục đó; xong `history end`.
