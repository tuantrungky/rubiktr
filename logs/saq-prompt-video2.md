# Việc cho saq (PHASE 2 — tiếp nối): hoàn thiện composition + render video mẫu Sexy Move

Bạn là saq. Lần trước bạn bị timeout 900s ở giữa: đã xong cube-model.js, facelet-data.js, facelet-states.txt, fonts, tools/gen-facelet-states.ts trong videos-src/rubik-algo/ — NHƯNG index.html vẫn là khung trống mặc định và CHƯA render. Phase này chỉ làm phần còn thiếu. KHÔNG sửa src/, shared/, curriculum.ts. Không chia việc tiếp. Repo: /home/tpine/Documents/13-12-2026/rubik-trainer.

## Đọc lại nhanh (đừng làm lại)
- videos-src/rubik-algo/cube-model.js (ESM, WCA_COLORS, rotateVecAroundAxis, quy ước R/U góc -90° trục x/y)
- videos-src/rubik-algo/facelet-data.js (FACELET_GEOMETRY 54 sticker) + facelet-states.txt (5 trạng thái sau từng nước)
- videos-src/rubik-algo/hyperframes.json, package.json (lệnh dùng npx --yes hyperframes@0.9.32 check/render), fonts/ (NotoSans local có sẵn — dùng font local này cho chữ tiếng Việt, KHÔNG phụ thuộc CDN nếu được)

## Việc DUY NHẤT trong phase này
1. Viết videos-src/rubik-algo/index.html là composition thật, đúng đặc tả:
   - 1280x720, 30fps, tổng ~8s, data-composition-id/data-start/data-duration đúng contract; timeline seekable theo t (GSAP paused timeline như khung mẫu, KHÔNG dùng Date.now/setInterval/requestAnimationFrame tự chạy).
   - Khối Rubik 3 mặt nhìn thấy được (U/F/R chẳng hạn), vẽ từ mô hình cubie của bạn (cube-model.js): mỗi beat quay THẬT lớp quanh trục theo đúng góc của engine (R: trục x -90°, U: trục y -90°, R'/U' +90°), lớp đang quay phát sáng viền trong lúc quay, token lớn "R"/"U"/"R'"/"U'" góc dưới, caption tiếng Việt trẻ em:
     * R: "Xoay mặt phải — cột trước đi lên trên"
     * U: "Xoay mặt trên — hàng trước đi sang trái"
     * R': "Xoay mặt phải ngược lại — cột trước đi xuống dưới"
     * U': "Xoay mặt trên ngược lại — hàng trước đi sang phải"
   - Kịch bản thời gian: 0.0–1.0s mở đầu (tiêu đề "Sexy Move", chuỗi "R U R' U'", khối solved) → 4 beats × 1.4s quay thật → 1.4s cuối toàn cảnh trạng thái sau "R U R' U'" (đối chiếu facelet-states.txt trạng thái 4) + dấu ✓ + dòng "Lặp 6 lần sẽ trở lại như ban đầu".
   - Màu sticker WCA_COLORS, trạng thái cuối beat phải khớp facelet-states.txt (bạn tự đối chiếu trong lúc viết).
   - Chú ý cube-model.js là ESM export: trong index.html nạp bằng <script type="module"> import được, hoặc chép phần cần thiết vào inline script — chọn cách chạy được ở renderer, đừng để lỗi module làm trống màn hình.
2. Chạy check thật: npx --yes hyperframes@0.9.32 check (trong videos-src/rubik-algo). Sửa lỗi báo ra (đúng nghĩa, không tắt kiểm tra).
3. Render: npx --yes hyperframes@0.9.32 render → xuất ../videos/sexy-move.mp4 tính từ thư mục gốc repo (đường dẫn tuyệt đối: /home/tpine/Documents/13-12-2026/rubik-trainer/videos/sexy-move.mp4; tạo thư mục videos/ nếu cần). Lệnh render có cờ output/dir thì dùng đúng --help của bản 0.9.32.
4. Kiểm chứng file thật: ffprobe = 1280x720, ~8s (7–9s), r_frame_rate 30. Trích bằng ffmpeg 4 frame PNG: giữa beat R (~1.7s), giữa beat U (~3.1s), ngay sau beat R' (~4.5s), frame cuối (~7.6s) → lưu videos-src/rubik-algo/frames/frame1.png..frame4.png.
5. Báo cáo THẬT, ngắn: đường dẫn mp4 + size bytes + ffprobe (width,height,duration,fps), 4 đường dẫn frame, kết quả check, lỗi còn lại nếu có. Không mp4 → báo rõ vì sao + nguyên văn lỗi đầu tiên; KHÔNG bịa số.

## Kỷ luật thời gian (rút kinh nghiệm lần trước)
- Tối đa 900 giây. Ưu tiên: composition chạy được trước, đẹp sau. Nếu check/render lỗi 2 lần liên tiếp cùng một chỗ, DỪNG và báo nguyên văn lỗi + bạn đã thử gì — đừng đốt thời gian mò tiếp. Master-orc sẽ xử lý phần kẹt tooling.
- index.html phải được GHI RA ĐĨA ngay khi viết xong bản đầu (đừng giữ trong đầu tới phút cuối).
