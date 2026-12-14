# Quyết định triển khai (Tuan + agy)

Ngày: 2026-12-13

1. **LAN vs localhost:** Mặc định bind `127.0.0.1:8443` (chỉ máy này). Hỗ trợ bật nhanh `HOST=0.0.0.0` và `LAN_IP=<ip>` trong `scripts/gen-cert.sh` khi cần mở trên iPad/điện thoại cùng Wi-Fi nội bộ. Không mở public.
2. **Hồ sơ người dùng:** MVP single-user — 1 profile mặc định "Bạn nhỏ", cho phép đổi tên + emoji ở trang Thống kê/Cài đặt. Schema SQLite giữ `profile_id` để mở multi-profile Phase 2.
3. **Âm thanh:** Web Audio nhẹ (0 file ngoài), mặc định TẮT; bật/tắt lưu `app_state.sound_enabled`.
4. **Nhãn mặt 3D:** Có toggle dưới khối 3D; mặc định BẬT ở bài đầu `basic-1-notation`, TẮT ở các bài khác và màn hình Timer.

**Stack chốt:** Vite + React + TypeScript + Three.js thuần + CSS thuần; Node 26 `https` + built-in `node:sqlite`; HTTPS nội bộ, không public; không dùng localStorage/sessionStorage/IndexedDB/cookie.
**Giáo trình:** Cơ bản 7 bài + Trung cấp 5 bài + Nâng cao 4 bài (tổng quan CFOP + 2-Look OLL/PLL phổ biến).