# TASK: Kiểm chứng độc lập video mẫu Sexy Move bằng Three.js (CHỈ DÙNG LỆNH TERMINAL, KHÔNG XEM HÌNH)

Repo: /home/tpine/Documents/13-12-2026/rubik-trainer
Video: videos/sexy-move.mp4 | Nguồn: videos-src/rubik-algo/ (index.html, cube3d.js, pose-model.js, tools/verify-pose.mjs)

## Bối cảnh master-orc đã đo (KIỂM LẠI ĐỘC LẬP, đừng chép)
- ffprobe: h264 1280x720 30/1 240 frames 8.000000s size 1764632; sha256 67cd04ab452941130e44ab9fb38403ad842ea16b1cf008ade934205770559df5
- master-orc đã chạy `cd videos-src/rubik-algo && node tools/verify-pose.mjs` → PASS 5/5 mốc
- master-orc đã chạy `npx hyperframes check` → 0 errors
- renderer cũ SVG đã hỏng 3 lần (exploded/sticker nổi); bản này dùng Three.js WebGL thay thế

## Việc của bạn (CHỈ kiểm chứng bằng LỆNH TERMINAL + báo cáo, KHÔNG sửa src/shared/curriculum, KHÔNG sửa composition, KHÔNG XEM HÌNH, KHÔNG gọi vision_analyze)
1. Chạy lại ffprobe + sha256sum videos/sexy-move.mp4, in kết quả. So với số master-orc ở trên: khớp hay lệch?
2. Chạy lại `node tools/verify-pose.mjs` trong videos-src/rubik-algo/, in kết luận (5 mốc PASS/FAIL, chuỗi cuối sau R U R' U').
3. Đọc cube3d.js + pose-model.js: kiểm tra (a) poseAt(t) thuần hàm t, không Date.now/Math.random/RAF; (b) toán quay R/U/R'/U' khớp AXIS_CONVENTION trong shared/cubeEngine.ts và cách CubeSceneController.ts xoay; (c) camera/lớp quay/mũi tên được dựng bằng pivot + TubeGeometry như đặc tả hay còn sót logic SVG painter cũ.
4. Kiểm tra còn tồn đọng: file three.core.js/three.module.js trong assets có được composition tham chiếu đúng không (link hỏng?), index.html còn sót đoạn vẽ SVG chết không, `npx hyperframes check` trong videos-src/rubik-algo/ có lỗi nào không (chỉ chạy check, không render).
5. In tiến độ ngắn sau TỪNG bước (B1 xong/B2 xong...), ghi đĩa ngay khi có số đo.

## Kỷ luật
- Tổng budget 180s. Một bước kẹt >60s không tiến triển thì DỪNG, ghi nguyên văn lỗi vào báo cáo, báo cáo phần đã đo được.
- Không tự chia việc tiếp. Không sửa file. Báo cáo cuối gồm: B1-B5 kết quả từng mục bằng số đo thật, kết luận ĐỘC LẬP của bạn: ĐẠT (đủ điều kiện trình Tuan duyệt để batch ~28 video) hay CHƯA ĐẠT kèm lý do cụ thể.
- KHÔNG được gọi vision_analyze hoặc bất kỳ công cụ xem hình nào. KHÔNG được yêu cầu mô tả hình ảnh.
