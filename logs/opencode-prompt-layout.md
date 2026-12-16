# TASK: Đề xuất bố trí (layout) video/GIF trong app rubik-trainer — BÀN, KHÔNG CODE

Repo: /home/tpine/Documents/13-12-2026/rubik-trainer (app Vite+React+TS, SPA)
Tài sản đã có (tĩnh, chưa nhúng vào app):
- videos/<algo-id>.mp4 — 28 video 1280x720, 30fps, h264, 6.6s–26.2s, tổng 373.8s, mỗi file 1.3–7.3MB
- videos/sexy-move.mp4 — mẫu Sexy Move 1.76MB (hardcode hiện tại trong videos-src/rubik-algo)
- videos-gif/<algo-id>-slow025.gif — 28 GIF CHẠM 0,25x (tổng ~31.9s cho video 8s), 1280x720, ~8MB/file tuỳ độ dài
- Nguồn: shared/curriculum.ts ALGORITHMS (28 thuật toán: id, name, notation, description...), app src/ (App.tsx dùng ALGORITHMS, components: CubeViewport, FacePad, AlgorithmScrambleBar...)

## Câu hỏi cần trả lời bằng đề xuất cụ thể
Tuan lo: nhúng video/GIF trực tiếp sẽ VỠ GIAO DIỆN / không phù hợp đa nền tảng, đa màn hình. Cần thiết kế nơi đặt + cách hiển thị.

1. **Vị trí đặt**: đặt ở đâu trong luồng học hiện tại? (trong màn hình chi tiết thuật toán, cạnh CubeViewport 3D, hay modal/panel riêng?) Đọc App.tsx + components để dựa trên layout THỰC, không bịa màn hình mới nếu không cần. Ưu tiên phương án ít phá layout nhất mà vẫn dễ thấy.
2. **Responsive**: khối media giữ aspect-ratio 16/9 bằng CSS gì (aspect-ratio, object-fit, wrapper)? Màn hẹp (mobile ~360px) thì media bao nhiêu px, text/caption hiển thị thế nào? Màn rộng thì trần chiều rộng (max-width) bao nhiêu? Nêu con số cụ thể (px/%).
3. **Chọn định dạng theo thiết bị**: video mp4 vs GIF chậm — khi nào phát loại nào? (autoplay muted loop cho GIF trên mobile/LAN yếu? video có controls cho desktop?) Nêu rule đơn giản, đo được: vd dung lượng tải trang, hoặc media query. Cân nhắc: GIF 8MB/file ở 1280px trên mobile là quá nặng — có cần bản resize 640px cho mobile không? Đề xuất max-width hiển thị thực tế cho GIF (đừng để trình duyệt tải nguyên 1280 rồi co xuống).
4. **Hiệu năng**: tải kèm hay lazy? (loading=lazy, preload=none, chỉ tải khi mở panel thuật toán đó). Có cần poster/first-frame không? Nêu cách.
5. **A11y**: prefers-reduced-motion, nút pause, caption tiếng Việt đã nằm trong video — app có cần mô tả thay thế (aria-label) không?

## Đầu ra
- Ghi file JE DESIGN: `logs/layout-opencode.md` gồm: vị trí đặt cụ thể (theo tên component/đoạn layout thật trong App.tsx), CSS snippet đề xuất (aspect-ratio/max-width/object-fit), rule chọn mp4/GIF theo thiết bị, chiến lược tải lazy, 2-3 rủi ro vỡ layout cần tránh. Ngắn, có số cụ thể, không văn hoa.
- CHỈ đọc mã nguồn + viết file đề xuất đó. KHÔNG sửa src/, shared/, bất kỳ file code nào. KHÔNG render video. KHÔNG gọi vision_analyze.
