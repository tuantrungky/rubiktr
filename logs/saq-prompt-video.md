# Việc cho saq: dựng video mẫu HyperFrames thuật toán Sexy Move cho rubik-trainer

Bạn là saq (worker code-support, hermes -p saq). Chỉ dựng video mẫu trong videos-src/, KHÔNG sửa src/, shared/, curriculum.ts. Không chia việc tiếp. Repo: /home/tpine/Documents/13-12-2026/rubik-trainer. Tuan hứa thưởng nếu video mẫu đẹp và dễ hiểu với trẻ mới tập — làm tử tế, kiểm tra thật.

## Mục tiêu
1 video mẫu thuật toán Sexy Move `R U R' U'` bằng HyperFrames, không lời đọc, chữ tiếng Việt trên màn hình, để Tuan duyệt trước khi batch ~28 video.

## Bước 1 — Khởi tạo project HyperFrames (đã có quyền của Tuan)
- cd videos-src/ (đã tồn tại, đang trống hoặc có rubik-algo dở dang từ lần init bị ngắt: nếu rubik-algo tồn tại mà thiếu index.html hoàn chỉnh thì xoá thư mục dở đó rồi init lại).
- Chạy: npx hyperframes init rubik-algo --example blank
- Đọc template sinh ra + `npx hyperframes --help` và `npx hyperframes render --help` để dùng đúng lệnh render của bản 0.9.32. Đọc SKILL hyperframes trong máy nếu có (skill_view name='hyperframes' và các skill con hyperframes-core) — làm theo composition contract: timing bằng data-*, seekable theo thời gian t, KHÔNG dùng Date.now/Math.random/requestAnimationFrame không-đồng-bộ.

## Bước 2 — Quy ước đúng (bắt buộc, không tự chế)
- Đọc shared/cubeEngine.ts: AXIS_CONVENTION (dòng ~166-199), FACE_ORDER, FACELET_GEOMETRY. Trục quay của video PHẢI khớp quy ước này (three.js dùng nó). Ghi rõ trong báo cáo cách bạn ánh xạ từng nước R/U/R'/U' vào axis + góc.
- Màu sticker dùng WCA_COLORS trong src/cube3d/constants.ts (U vàng #FACC15, D trắng, F xanh lá, B xanh dương, R đỏ, L cam).
- Trạng thái khối ban đầu: khối đã giải (solved). Sau 4 nước R U R' U' khối thay đổi; cuối video hiện trạng thái đó + dấu ✓ và chuỗi "R U R' U'". Màu sticker ở mỗi beat PHẢI đúng trạng thái thật của engine sau nước đó (không vẽ tay tùy tiện). Cách chắc chắn: tự viết script nhỏ (Python/JS) tính permutation 54 facelet từ logic của cubeEngine/cube3d rồi sinh dữ liệu vào composition, hoặc mô hình cubie tự xoay. Chọn cách nào cũng phải kiểm chứng được: ghi lại trạng thái 54 mặt sau từng nước trong 1 file txt cạnh composition để đối chiếu.

## Bước 3 — Kịch bản video (1280x720, 30fps, tổng ~8s)
- 0.0–1.0s: mở đầu — tiêu đề lớn "Sexy Move" + chuỗi ký hiệu "R U R' U'" + khối đã giải.
- Mỗi nước 1 beat 1.4s (tổng 5.6s): khối Rubik (nhìn được tối thiểu 3 mặt), LỚP ĐANG QUAY phát sáng viền, mũi tên chiều quay, token lớn góc dưới (vd "R'"), caption tiếng Việt cho trẻ:
  * R: "Xoay mặt phải — cột trước đi lên trên"
  * U: "Xoay mặt trên — hàng trước đi sang trái"
  * R': "Xoay mặt phải ngược lại — cột trước đi xuống dưới"
  * U': "Xoay mặt trên ngược lại — hàng trước đi sang phải"
  Animation lớp quay phải chạy liên tục theo t trong beat (xoay 90° theo trục đúng quy ước), không chỉ đổi màu tức thì ở cuối beat.
- 1.4s cuối: toàn cảnh trạng thái cuối + "R U R' U'" + dấu ✓ + dòng "Lặp 6 lần sẽ trở lại như ban đầu" (chỉ hiện chữ, không cần diễn đủ 6 lần).
- Nền tối tương phản cao với sticker, chữ to, dễ đọc (trẻ 8-12 tuổi). Không nhạc, không giọng đọc (file xuất ra không cần audio track).

## Bước 4 — Render + kiểm chứng thật (bắt buộc)
- Render bằng lệnh đúng của hyperframes 0.9.32 ra: ../videos/sexy-move.mp4 (tạo thư mục videos/ ở thư mục gốc repo nếu chưa có).
- Kiểm tra bằng ffprobe (có sẵn + ffmpeg): width=1280, height=720, duration ~8s (7–9s chấp nhận), fps 30, dung lượng file.
- Trích frame bằng ffmpeg tại: giữa beat R, giữa beat U, ngay sau beat R', và frame cuối. Lưu PNG vào videos-src/rubik-algo/frames/frame-*.png rồi báo đường dẫn từng frame.
- Chạy lệnh kiểm tra của hyperframes nếu có (lint/check) và báo kết quả thật.
- Không được báo "xong" nếu mp4 không tồn tại hoặc ffprobe không đọc được.

## Báo cáo cuối (ngắn, số liệu thật)
- Đường dẫn composition (index.html), file mp4, dung lượng bytes, duration/fps/độ phân giải từ ffprobe.
- Ánh xạ trục từng nước (R: trục nào, góc nào, đối chiếu AXIS_CONVENTION dòng nào).
- Đường dẫn 4 frame PNG đã trích.
- Cách đã kiểm chứng màu sticker đúng engine (file trạng thái 54 mặt ở đâu).
- Mọi lỗi/giới hạn còn lại (vd góc nhìn che mặt nào). Thiếu sót phải nói thật, không bịa.

Giới hạn thời gian: 15 phút. Nếu init/render bằng hyperframes CLI vướng (lỗi thật), dừng, báo lỗi nguyên văn + thử cách composition tối giản nhất vẫn render ra đúng đặc tả trên; không tự ý đổi sang quay màn hình/app khác.
