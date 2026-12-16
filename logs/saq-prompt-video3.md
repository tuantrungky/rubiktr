# Việc cho saq (PHASE 3): sửa chuyển động video Sexy Move rồi render lại

Bạn là saq. Video phase 2 đã render thật (videos/sexy-move.mp4, 1280x720, 30fps, 8s) nhưng master-orc xem frames kết luận CHƯA ĐẠT để batch, vì 3 lỗi visual. Phase này chỉ sửa đúng 3 điểm + render lại. KHÔNG sửa src/, shared/, curriculum.ts. Không chia việc tiếp. Repo: /home/tpine/Documents/13-12-2026/rubik-trainer.

## Sửa 1 — Lớp quay phải quay CỨNG quanh trục, không tách rời/exploded (quan trọng nhất)
Hiện tại giữa beat R/U, lớp đang quay bị tách ra khỏi khối (translate ra ngoài + cubie tách nhau + đường wireframe) khiến trẻ hiểu thành "lớp bị nhấc ra" chứ không phải "xoay quanh trục".
Yêu cầu:
- 9 cubie của lớp đang quay GIỮ NGUYÊN vị trí tương đối (không exploded, không khoảng trống giữa cubie), quay quanh trục đúng của engine (R: trục x, U: trục y, góc ±90° theo AXIS_CONVENTION trong cube-model.js của bạn).
- KHÔNG translate lớp ra ngoài khối. Lớp quay quanh tâm khối như Rubik thật; tại góc 45° giữa chừng lớp vẫn lồng đúng vào khối (đúng hình chiếu 3D, cubie có thể che nhau theo painter's algorithm như bình thường).
- Viền highlight vàng chỉ là outline mỏng quanh các sticker của lớp đang quay; bỏ toàn bộ đường wireframe/tam giác nội bộ và hiệu ứng aura tách lớp nếu còn.
- Dùng lại cube-model.js + facelet-states.txt của bạn: trạng thái đầu/cuối mỗi beat phải giữ đúng 5 mốc đã đối chiếu engine (solved → R → U → R' → U'). Tôi sẽ trích frame cuối từng beat đối chiếu.

## Sửa 2 — Thêm mũi tên chiều quay ngay trên khối
- Mỗi beat hiện 1 mũi tên cong lớn, liền nét, vẽ quanh trục quay, đầu mũi tên chỉ đúng chiều lớp đang di chuyển:
  * R: từ cột trước đi LÊN trên. U: hàng trước đi SANG TRÁI. R': cột trước đi XUỐNG. U': hàng trước đi SANG PHẢI.
- Mũi tên xuất hiện cùng lúc với beat, đặt sát khối (không nằm góc xa), màu tương phản (trắng/vàng trên nền tối), độ nét đủ nhìn ở thumbnail. Caption 4 câu giữ nguyên như phase 2.
- Kiểm tra bằng frames: tại t giữa beat, mũi tên + vị trí lớp ở ~45° phải cùng chỉ một chiều; nếu nhìn frame tĩnh mà không phân biệt được R với R' thì chưa đạt — sửa tiếp trong phase này.

## Sửa 3 — Khoảng trống opening
- Ở 0–1s, dòng `R U R' U'` đang chạm/đè đỉnh khối. Dịch khối xuống hoặc dòng notation lên để có khoảng trống rõ (>= 16px trên canvas 720p) giữa chữ và đỉnh khối. Tiêu đề "Sexy Move" giữ nguyên.

## Giữ nguyên (không phá)
- 1280x720, 30fps, tổng 8s, 4 beats × 1.4s, mở đầu 1s, kết 1.4s (✓ + "Lặp 6 lần sẽ trở lại như ban đầu").
- Caption tiếng Việt đúng nguyên văn phase 2; token R/U/R'/U' (đưa token lại gần khối/caption nếu đang ở góc xa gây lạc lõng — hợp nhất cụm token+caption là được).
- Font local NotoSans, GSAP vendor offline, timeline seekable theo t (không Date.now/rAF tự chạy).
- `npx --yes hyperframes@0.9.32 check` phải PASSED 0 error trước khi render.

## Render + kiểm chứng (bắt buộc, số thật)
- Render ghi đè: /home/tpine/Documents/13-12-2026/rubik-trainer/videos/sexy-move.mp4
- ffprobe báo: width=1280, height=720, r_frame_rate 30, duration 7–9s, size bytes.
- Trích (ghi đè) 4 frames vào videos-src/rubik-algo/frames/: frame1.png giữa beat R (1.7s), frame2.png giữa beat U (3.1s), frame3.png giữa beat R' (4.5s), frame4.png cuối (7.6s). Thêm frame0.png opening (0.5s) để kiểm Sửa 3.
- Trong báo cáo, tự nêu bạn đã nhìn 5 frames này và `R` khác `R'` chỗ nào trên hình (không dựa vào token/caption).

## Kỷ luật
- Tối đa 900 giây. Ghi index.html ra đĩa ngay sau bản sửa đầu. Kẹt cùng một lỗi 2 lần → dừng, báo nguyên văn lỗi + đã thử gì.
- Báo cáo cuối ngắn: 3 điểm sửa đã làm gì, kết quả check, ffprobe, đường dẫn 5 frames, nhận xét thật về độ rõ chiều quay. Không có mp4 mới → nói rõ vì sao.
