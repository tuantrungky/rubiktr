# Việc cho saq (PHASE 3-RETRY, hẹp): sửa đúng đoạn lớp-tách-rời trong index.html hiện có + mũi tên + render lại

Bạn là saq. Hai lần trước bạn bị timeout 900s (EXIT:124, log trống) nên KHÔNG có tiến độ nào được ghi. Lần này kỷ luật khác hẳn:

## Kỷ luật bắt buộc (vi phạm = fail)
1. Chỉ SỬA file hiện có `videos-src/rubik-algo/index.html` (631 dòng, 19,812 bytes) bằng patch nhỏ theo từng điểm bên dưới. KHÔNG viết lại cả file, KHÔNG đọc lại toàn bộ skill hyperframes, KHÔNG chạy lại init.
2. Sau MỖI điểm sửa xong: ghi đĩa bằng patch tool ngay. Cuối mỗi điểm, chạy nhanh `npx --yes hyperframes@0.9.32 check` nếu sửa code render, hoặc ít nhất kiểm tra cú pháp JS bằng `node --check` trên phần script trích ra nếu tiện — mục đích là phát hiện lỗi sớm, không đốt thời gian.
3. Tổng thời gian 900s. Nếu kẹt ở 1 điểm > 180 giây không tiến triển: DỪNG, ghi nguyên văn lỗi đang gặp vào cuối báo cáo, và nếu các điểm khác đã xong thì vẫn render bản tốt nhất hiện có. Tuyệt đối không im lặng tới khi bị kill.

## Điểm 1 — Bỏ tách lớp (exploded), chỉ quay cứng quanh trục
- Trong index.html hiện tại, tìm đoạn code tạo hiệu ứng "exploded": có dấu hiệu là cubie/lớp của beat đang quay bị dịch ra ngoài (translate theo pháp tuyến mặt), tách khoảng trống giữa các cubie, và/hoặc vẽ đường wireframe/aura. XOÁ phần dịch/tách và wireframe đó.
- Giữ nguyên cơ chế quay quanh trục x (R/R') và trục y (U/U') theo cube-model.js; 9 cubie của lớp đang quay giữ đúng vị trí tương đối suốt beat, chỉ xoay quanh tâm khối. Highlight vàng: giữ, nhưng chỉ là viền/độ sáng trên sticker của lớp đang quay, không tách hình.
- Đối chiếu sau sửa: trạng thái đầu/cuối mỗi beat vẫn phải khớp 5 mốc trong facelet-states.txt (không đổi dữ liệu, chỉ đổi cách vẽ chuyển động).

## Điểm 2 — Mũi tên cong chiều quay
- Thêm 1 mũi tên cong (SVG path, nét liền, đầu tam giác) quanh trục của beat hiện tại, đặt sát khối:
  * R: chiều đi LÊN ở cột trước. R': chiều đi XUỐNG. U: hàng trước đi SANG TRÁI. U': hàng trước đi SANG PHẢI.
- Mũi tên chỉ hiện trong beat của nó, cùng nhịp xoay. Màu trắng hoặc vàng tương phản nền tối. Caption giữ nguyên nguyên văn phase 2.

## Điểm 3 — Khoảng trống opening
- Giảm/dịch vị trí để dòng `R U R' U'` cách đỉnh khối >= 16px ở khung 0.5s (dịch khối xuống trong các beat nếu cần nhất quán layout, chỉ cần opening có khe rõ).

## Render + bằng chứng (bắt buộc)
- `npx --yes hyperframes@0.9.32 check` trong videos-src/rubik-algo phải PASSED trước render.
- Render ghi đè /home/tpine/Documents/13-12-2026/rubik-trainer/videos/sexy-move.mp4.
- ffprobe: 1280x720, 30fps, 7–9s + size bytes (phải KHÁC 2,024,292 bytes của bản cũ — trùng số là chưa render lại).
- Trích ghi đè bằng ffmpeg: 0.5s, 1.7s, 3.1s, 4.5s, 7.6s → videos-src/rubik-algo/frames/frame0.png..frame4.png (đặt tên đúng như prompt phase 3).
- Báo cáo NGẮN: đã sửa đoạn nào (mô tả đúng code đã đổi), check kết quả, ffprobe thật, nhìn 5 frames và nói `R` khác `R'` thế nào bằng hình. Nếu chưa xong điểm nào: nói rõ điểm đó + đoạn code đang kẹt ở đâu. In báo cáo ra stdout thành nhiều dòng ngắn (log trước bị trống một phần vì dồn cuối — hãy print tiến độ sau mỗi điểm).

Không sửa src/, shared/, curriculum.ts. Không chia việc tiếp.
