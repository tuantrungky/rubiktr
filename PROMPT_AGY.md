# Plan/review: Rubik Trainer webapp (không code)

Bạn là agy, vai trò plan/review. Hãy đọc ngữ cảnh và viết SPEC.md trong workspace. KHÔNG code app, KHÔNG sửa file app; chỉ viết SPEC.md (và có thể NOTES.md nếu cần).

## Bối cảnh
- Tạo webapp học giải Rubik cho trẻ dưới 15 tuổi (tiếng Việt), từ cơ bản đến nâng cao, animation trực quan, luyện tay/speed, timer, drill, stats.
- Công nghệ: Three.js + các công nghệ webapp mới. Mặc định đề xuất: Vite + React + TypeScript + Three.js; backend Node nhỏ (Node 26) dùng node:sqlite; HTTPS nội bộ (không public). Nếu bạn thấy stack khác phù hợp hơn, nêu lý do ngắn, nhưng giữ Three.js và dữ liệu SQLite.
- Quy ước: SQLite là DB ưu tiên cho project data; KHÔNG dùng localStorage/browser DB. Mọi web app phải HTTPS nội bộ; không mở public. Không 2 worker cùng file.
- Workspace: /home/tpine/Documents/13-12-2026/rubik-trainer/ (đang trống).

## Mục tiêu sản phẩm
1. Học giải Rubik 3x3 từ cơ bản đến nâng cao:
   - Cơ bản (layer-by-layer): notation, white cross, first layer corners, second layer edges, yellow cross, yellow corners, final solve.
   - Trung cấp: F2L, lookahead, finger tricks, efficiency, common mistakes.
   - Nâng cao: CFOP (cross, F2L, OLL, PLL), recognition, thuật toán phổ biến; nêu rõ mức "overview + thuật toán phổ biến", không nhất thiết hết 21 PLL.
2. Animation 3D trực quan: cube 3D, các lớp xoay, nút Play/Step, thấy từng move; rotate view; màu/face rõ; reduced motion.
3. Luyện/speed: scramble, timer, best/average, drill thuật toán (repeat N), stats, tips (finger tricks/lookahead), progress/stars.
4. Kid-friendly: nút lớn, màu/emoji, ngôn ngữ đơn giản, mobile-first, accessibility (keyboard, contrast, reduced motion), không dùng thuật ngữ khó without explanation.

## Yêu cầu kỹ thuật cần review
- Architecture: Vite + React + TS + Three.js; frontend static build; server Node (https) serving dist + REST API; node:sqlite (better-sqlite3 nếu cần, nhưng ưu tiên built-in).
- Data model SQLite: đề xuất bảng (profiles/single, attempts, drill_results, lesson_progress, app_state) và API endpoints (/api/health, /api/attempts, /api/progress, /api/stats). Nêu schema ngắn.
- Animation: cách làm cube 3D (26 cubies, layer groups, rotate animation), cách validate thuật toán bằng mô phỏng cube (áp move -> state, assert); nêu rủi ro/performance.
- UX/UI: flow lesson -> demo -> practice -> stats; responsive 390/768/1024/1440; a11y; fallback khi backend unreachable; HTTPS/cert.
- Verify: npm build, lint/test, headless browser từng màn hình + tương tác, responsive, SQLite write/read, algorithm validation, no console errors, serve HTTPS + curl health.

## Quyết định mặc định (đây là điểm vào, agy có thể đề xuất chỉnh)
- Stack: Vite + React + TS + Three.js; Node https + node:sqlite; CSS thuần (không bắt buộc Tailwind); Vietnamese UI.
- Advanced: overview + thuật toán phổ biến (đủ cho demo/learn), không cần 21 PLL full.
- Timer/stats: local single-user; SQLite server; không account/auth.
- Deploy: local/LAN HTTPS, không public.

## Output
- Viết SPEC.md: mục tiêu, scope (MVP + nâng cao), architecture, file tree gợi ý, data schema, API, curriculum outline, UI/UX flow, animation approach, verification plan, risks, decisions/open questions (chỉ nêu câu hỏi cần Tuan quyết).
- Nếu có open question cần Tuan, ghi rõ và đề xuất mặc định để tôi xác nhận; đừng code.
- Thứ tự: plan/review trước; sau đó tôi sẽ delegate opencode implement.