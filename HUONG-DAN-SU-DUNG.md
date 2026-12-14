# 🧩 Hướng dẫn sử dụng Rubik Trainer — Dành cho bé

> App này giúp bé tập giải khối Rubik 3×3 ngay trên máy tính/điện thoại.
> **Bé dùng được ngay, không cần hỏi người lớn.** Người lớn chỉ cần giúp bé
> bật app 1 lần đầu (xem cuối trang).

---

## 🏠 Màn hình đầu tiên — Trang chủ

Khi mở app, bé thấy 4 nút ở góc trên bên phải:

| Nút | Dùng để làm gì |
|---|---|
| **Trang chủ** | Màn hình chào mừng, bấm vào đây để về đầu |
| **Luyện tập** | Tập giải theo từng bước có hướng dẫn (quan trọng nhất!) |
| **Chơi tự do** | Xoay khối thoải mái, thích gì xoay nấy |
| **Lịch sử** | Xem lại các lần bé đã tập |

Nút **🔊/🔇 Âm thanh** ở góc phải: bật/tắt tiếng khi xoay khối.

---

## 🎯 Cách tập — mục "Luyện tập" (quan trọng nhất)

1. Bấm nút **Luyện tập** ở menu trên.
2. Ở mục **Chọn thuật toán**: bấm vào ô danh sách, chọn 1 thuật toán
   (bắt đầu dễ nhất: thuật toán đầu tiên trong danh sách).
3. App hiện các **bước** cần xoay. Mỗi bước là 1 hàng chữ, ví dụ `R U R' U'`.
4. Bấm **Bước tiếp** → khối Rubik 3D tự xoay nước đầu tiên.
   Muốn xem lại từ đầu: bấm **Về đầu**. Muốn xem lại từ bước 1: bấm **Tải lại**.
5. Nhìn khối 3D xoay, làm theo các bước đến khi hết.
6. Xong hết các bước → bấm nút **Đồng hồ** (bấm giờ) để tập chạy toàn bộ
   thuật toán một mạch.

### ⏱️ Cách bấm giờ (dễ lắm!)

1. **Giữ** nút đồng hồ khoảng nửa giây → thấy chữ **"Sẵn sàng…"**
2. **Thả tay ra** → đồng hồ bắt đầu chạy!
3. Xoay khối thật (hoặc bấm các nút xoay mặt) cho đến khi giải xong.
4. **Bấm lại nút đồng hồ** → dừng, hiện thời gian của bé.
5. Bên dưới hiện 3 lựa chọn — bé cứ bấm nút đầu tiên (**Lưu**) là xong.
   - Nếu bé thấy mình xoay sai/nhiều lần thử lại: bấm nút thứ 2 (**+2 giây**)
     hoặc nút thứ 3 (**DNF** = "chưa hoàn thành", lần sau tập lại).

> 💡 Mẹo: đừng sợ bấm sai. Bấm DNF rồi tập lại là chuyện bình thường —
> vận động viên Rubik cũng làm vậy mỗi ngày!

---

## 🎲 Chơi tự do

- Mục **Xoay mặt**: có các nút chữ cái (R, L, U, D, F, B...). Bấm nút nào
  khối xoay nước đó. Ví dụ: bấm **R** = xoay mặt phải theo chiều kim đồng hồ.
- Bé có thể xoay thoải mái để làm quen. Muốn về khối ban đầu: bấm nút
  **Đảo trộn** (Scramble) để khối được xáo màu ngẫu nhiên, hoặc **Về đầu**.

---

## 📊 Xem lại thành tích — mục "Lịch sử"

- Xem danh sách các lần bé đã tập: thời gian, ngày giờ.
- Ở đầu trang có **Best** (kỷ lục nhanh nhất), **Ao5** (trung bình 5 lần gần
  nhất), **Mean** (trung bình) — bé thấy tiến bộ của mình mỗi ngày nhé!

---

## 👨‍👩‍👧 Hướng dẫn nhanh cho người lớn

- **Chạy app (1 lần đầu):** mở terminal, chạy
  `cd ~/Documents/13-12-2026/rubik-trainer && npm start`
  rồi mở trình duyệt vào `https://127.0.0.1:8443`
  (nhấp "Nâng cao" → "Tiếp tục" nếu browser cảnh báo chứng chỉ tự ký).
- **Dữ liệu lưu ở đâu:** mọi thành tích lưu trong file trên máy
  (`database.sqlite`) — không gửi ra internet, không cần tài khoản.
- **Trẻ mấy tuổi dùng được:** 8+. Trẻ nhỏ hơn nên có người lớn ngồi cùng
  khi mới tập thuật toán đầu tiên.
- **Nếu app báo "Server chưa chạy":** quay lại bước chạy `npm start` ở trên,
  rồi bấm **Thử lại** trên app.

---

## ❓ Câu hỏi hay gặp của bé

- **"Con bấm sai nước thì sao?"** → Không sao! Bấm **Về đầu** hoặc **Tải lại**
  là khối về đúng từ đầu.
- **"Con có bị mất tiến bộ nếu bấm DNF?"** → Không. DNF chỉ đánh dấu "lần này
  chưa xong", thành tích tốt nhất của con vẫn được giữ.
- **"Con muốn tập lại từ đầu?"** → Bấm **Tải lại** trong mục Luyện tập.
- **"Âm thanhto quá?"** → Bấm nút **🔇** ở góc phải để tắt.