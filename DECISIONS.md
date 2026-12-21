# Quyết định triển khai (Tuan + agy)

## 2026-12-18: Chuyển client-side (thay server) — quyết định hiện hành

1. **Bỏ server runtime:** app chạy 100% client-side. Mọi dữ liệu người dùng lưu `localStorage` qua lớp duy nhất `src/api.ts` (prefix `rubik-trainer-`, solves cap 2000). Lý do: app dùng gia đình/máy cá nhân, không cần đồng bộ server; giảm hạ tầng, deploy tĩnh lên GitHub Pages (`/rubiktr/`) được.
2. **Gate storage thay cho lệnh cấm:** thay vì "cấm localStorage", giờ `scripts/check-no-browser-storage.mjs` cho phép localStorage **chỉ** trong `src/api.ts` với prefix bắt buộc; `sessionStorage`/`IndexedDB`/`document.cookie` vẫn cấm toàn repo. Gate chạy trong `npm run verify` (bước `check:storage`).
3. **`server/` thành di sản:** server Node.js + SQLite (HTTPS 8443) không còn được UI dùng; giữ lại cho `tests/integration/*` và làm static server cho Playwright E2E. Chưa xóa — chờ quyết định của Tuan.
4. **Deploy:** GitHub Pages static, base path `/rubiktr/` (`npm run build:pages` + `npm run deploy`). PWA: manifest + service worker tối giản (không cache offline, chỉ đăng ký ở production build).

## 2026-12-13 (lịch sử — giữ để đối chiếu)

1. **LAN vs localhost:** mặc định bind `127.0.0.1:8443` (chỉ máy này). Hỗ trợ bật nhanh `HOST=0.0.0.0` và `LAN_IP=<ip>` trong `scripts/gen-cert.sh` khi cần mở trên iPad/điện thoại cùng Wi-Fi nội bộ. Không mở public. *(Chỉ còn đúng với server di sản; app hiện tại không cần server.)*
2. **Hồ sơ người dùng:** MVP single-user — 1 profile mặc định "Bạn nhỏ", cho phép đổi tên + emoji. Schema SQLite giữ `profile_id` để mở multi-profile Phase 2. *(SQLite là di sản; hiện single-user trong localStorage.)*
3. **Âm thanh:** Web Audio nhẹ (0 file ngoài), mặc định TẮT; bật/tắt lưu field `sound_enabled` trong state blob `rubik-trainer-state`. *(Vẫn đúng, chỉ đổi nơi lưu.)*
4. **Nhãn mặt 3D:** có toggle dưới khối 3D; mặc định BẬT ở bài đầu `basic-1-notation`, TẮT ở các bài khác và màn hình Timer. *(Vẫn đúng.)*

**Stack chốt (2026-12-13, một phần đã bị thay):** Vite + React + TypeScript + Three.js thuần + CSS thuần — *vẫn đúng*; Node 26 `https` + built-in `node:sqlite`, HTTPS nội bộ, không dùng localStorage — *đã thay bằng quyết định client-side mục 1 ở trên (2026-12-18).*

**Giáo trình:** Cơ bản 7 bài + Trung cấp 5 bài + Nâng cao 4 bài (tổng quan CFOP + 2-Look OLL/PLL phổ biến). *(Vẫn đúng — 16 bài trong `shared/curriculum.ts`.)*