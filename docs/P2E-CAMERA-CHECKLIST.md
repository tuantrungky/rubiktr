# Checklist kiểm tra Camera trên máy thật (P2e — Manual)

Tài liệu kiểm tra thủ công trên thiết bị thật (không thay thế bằng mock/headless E2E) cho tính năng **📷 Quét camera** (`CameraScannerModal.tsx`, `src/camera/orientationGuide.ts`, `src/camera/colorClassifier.ts`).

---

## 1. Ma trận thiết bị & trình duyệt

- [ ] **iOS (iPhone Safari)**: bản PWA cài lên màn hình chính (Standalone) và Safari tab thường, qua HTTPS (`/rubiktr/`).
- [ ] **Android (Chrome)**: camera sau (`facingMode: environment`), qua HTTPS.
- [ ] **Desktop (Chrome / Firefox / Edge + webcam)**: kiểm tra cả webcam gắn ngoài hoặc laptop webcam, qua HTTPS / `127.0.0.1`.

## 2. Quyền truy cập & ngữ cảnh bảo mật (Permission)

- [ ] Truy cập qua HTTPS hiển thị prompt xin quyền camera tiếng Việt rõ ràng; đồng ý quyền → stream live hiện trong khung lưới 3×3 không bị đen/treo.
- [ ] Từ chối quyền (`NotAllowedError`) → hiện thông báo hướng dẫn mở quyền đúng nền tảng (iPhone: *Cài đặt → Safari → Camera → Cho phép*) + nút **Thử mở lại camera**.
- [ ] Đang mở camera mà chuyển app sang nền / tắt màn hình (`visibilitychange`) → stream tự dừng, đèn báo camera tắt; quay lại không bị leak track.
- [ ] Fallback khi thiết bị không có camera / mở qua HTTP LAN không an toàn → input `capture="environment"` chọn/chụp ảnh từng mặt hoạt động và chuyển sang **🎨 Tô màu 2D** giữ luồng mượt.

## 3. Quét 6 mặt & phân loại màu (Capture / Scan)

- [ ] Quét đủ 6 mặt theo đúng thứ tự `F → R → B → L → U → D` (Mặt Trước → Phải → Sau → Trái → Trên → Dưới).
- [ ] Khối đặt trong khung lưới 3×3 dưới 3 điều kiện ánh sáng: ánh sáng phòng trung bình, đèn vàng ấm, gần cửa sổ sáng gắt.
- [ ] Hiệu chuẩn CIE Lab bằng 6 viên tâm nhận đúng 6 màu (tránh nhầm Đỏ/Cam và Vàng/Trắng dưới ánh sáng ấm).
- [ ] Bấm **Chụp lại mặt X** ở màn xác nhận → quay lại đúng bước mặt đó, chụp lại giữ nguyên 5 mặt còn lại.

## 4. Hướng lật khối & gương (Flip & Mirror)

- [ ] Đối chiếu chữ hướng dẫn lật (`flipCue` + `topHint` / `leftHint`) với tay cầm thật ở các bước `F → R → B → L → U → D`, đặc biệt bước ngửa mặt `U` (mép trên là `B`) và lật 180° sang `D` (mép trên là `F`).
- [ ] Kiểm tra camera sau (không lật gương) vs webcam trước laptop (có thể bị lật gương bởi driver/OS): vị trí 9 sticker trên màn xác nhận khớp trái/phải thực tế của mặt đang giơ lên.
- [ ] Ảnh chụp từ điện thoại có EXIF orientation (chụp dọc/ngang) nạp qua input fallback không bị xoay ngược 90°/180° (`imageOrientation: 'from-image'`).

## 5. Ô không chắc (`?`) & báo lỗi vật lý

- [ ] Khi có ánh sáng lóa hoặc tay che góc, các sticker độ tin cậy thấp hiện viền nét đứt + dấu `?` trên màn xác nhận và tiếp tục giữ đánh dấu `?` nếu chuyển sang **🎨 Tô màu 2D**.
- [ ] Thử cố tình tô sai 1 cạnh/góc rồi bấm **✨ Áp dụng & Giải** → hiện hướng dẫn tiếng Việt cụ thể (xoắn góc / lật cạnh / chẵn lẻ / thiếu-thừa 9 ô / sai tâm) nhắc chạm ô `?` hoặc chụp lại mặt.
- [ ] Chỉnh lại ô sai ngay trên lưới xác nhận → bấm **✨ Áp dụng & Giải** giải được và đóng modal sạch sẽ.

## 6. Chế độ Offline (PWA)

- [ ] Cài/mở app khi đã precache SW, ngắt Wi-Fi + 4G, mở **Tự do → 📷 Quét camera** → modal mở bình thường, chụp 6 mặt, phân loại màu CIE Lab, và bấm **✨ Áp dụng & Giải** ra đủ 4 phương án qua Web Worker khi hoàn toàn offline.
- [ ] Kiểm tra `localStorage` không chứa `data:image` hay dữ liệu frame camera sau khi quét xong.

## 7. Tương phản & tiếp cận (Contrast & A11y)

- [ ] Kiểm tra modal quét camera trên cả **3 theme** (`Sáng`, `Tối`, `Neon`): chữ hướng dẫn, khung lưới 3×3, nút chụp `≥48px`, ô `?` và thông báo lỗi đều dễ đọc.
- [ ] Bật chế độ **Mù màu (U D F B R L)** rồi quét camera → màn xác nhận hiện ký hiệu `U D F B R L` rõ ràng không đè lên dấu `?` hay chữ tâm.
- [ ] Đóng modal bằng nút đóng hoặc phím `Esc` → focus trả về nút **📷 Quét camera**.

## 8. Hiệu năng & pin (Performance)

- [ ] Theo dõi chu kỳ lấy mẫu (`SAMPLE_INTERVAL_MS = 166ms`, ~6 fps trên canvas 240×240): preview video mượt, thao tác bấm chụp phản hồi tức thì, máy không nóng/giật sau 2–3 lượt quét liên tiếp.
- [ ] Sau khi bấm **✨ Áp dụng & Giải** hoặc đóng modal, đèn camera tắt ngay lập tức (không giữ track chạy ngầm).
