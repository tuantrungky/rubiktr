# TEST_CHECKLIST — Rubik Trainer

Checklist test thủ công theo chức năng. Đánh dấu ✓ khi đạt.

## 1. Khối Rubik 3D

- [ ] Khối render đúng 6 mặt với màu WCA: U=#FACC15 (vàng), D=#F8FAFC (trắng), F=#16A34A (xanh lá), B=#2563EB (xanh dương), R=#DC2626 (đỏ), L=#F97316 (cam)
- [ ] 26 cubies + lõi trung tâm (không lọt sáng ở giữa)
- [ ] Kéo chuột xoay góc nhìn tự do (OrbitControls), zoom hoạt động
- [ ] Nút "góc nhìn chuẩn" đưa về mặc định

## 2. Animation & Điều khiển

- [ ] Mỗi move xoay đúng lớp, duration ~380ms (1x)
- [ ] Tốc độ 0.5x / 1x / 1.5x / 2x hoạt động
- [ ] Nút Phát / Tạm dừng / Lùi 1 bước / Tiến 1 bước / Đặt lại
- [ ] Không double-tap gây lỗi animation (animation lock)
- [ ] `prefers-reduced-motion`: highlight 250ms thay vì xoay

## 3. Scramble

- [ ] Nút Scramble sinh chuỗi 20 moves hợp lệ (không lặp ngay, không 2 move liên tiếp cùng mặt)
- [ ] Scramble được animate tuần tự trên khối 3D
- [ ] Sau scramble, trạng thái cube trong engine khớp với 3D

## 4. Timer

- [ ] Hold-to-start (giữ nút để bắt đầu, nhả để chạy)
- [ ] Precision hiển thị 0.01s
- [ ] Nút +2 / DNF trên kết quả
- [ ] Dừng đúng khi chạm cube hoặc phím

## 5. Undo/Redo & Reset

- [ ] Undo hoàn tác move gần nhất
- [ ] Redo làm lại move đã undo
- [ ] Reset về trạng thái solved (54 sticker đúng màu)

## 6. Thống kê (WCA rules)

- [ ] Best = thời gian nhanh nhất
- [ ] Ao5: bỏ nhanh nhất + chậm nhất, trung bình 3 giữa
- [ ] Ao5 với 1 DNF: bỏ DNF + bỏ nhanh nhất, trung bình phần còn lại
  - Ví dụ: [2000, 3000, 4000, 5000, DNF] → bỏ 2000 → avg(3000, 4000, 5000) = **4000ms**
- [ ] Ao100 / Mean tính đúng
- [ ] Không có solve nào bị tính là 0 khi DNF

## 7. Giao diện & Accessibility

- [ ] Nút bấm ≥ 44px, CTA chính 48–56px
- [ ] Tương contrast đạt WCAG AA
- [ ] Điều khiển đầy đủ bằng bàn phím (Tab, Space, Enter)
- [ ] Mobile-first: không vỡ layout trên màn hình nhỏ
- [ ] Font hệ thống, không load CDN ngoài

## 8. Dữ liệu (Phase 3)

- [ ] Không có call localStorage/sessionStorage/IndexedDB/cookie nào trong code
- [ ] Dữ liệu bền vững lưu qua SQLite server
- [ ] HTTPS nội bộ (cert self-signed SAN localhost + 127.0.0.1 + LAN IP)