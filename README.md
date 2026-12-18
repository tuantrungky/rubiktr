# Rubik Trainer

Web app học giải Rubik 3x3 bằng tiếng Việt, thiết kế cho trẻ dưới 15 tuổi (trọng tâm 8–14 tuổi).

## Tính năng

- **Mô phỏng 3D trực quan**: khối Rubik xoay mượt từng lớp (Three.js), kéo xoay góc nhìn tự do, điều chỉnh tốc độ (0,5× / 1× / 1,5× / 2×), hỗ trợ `prefers-reduced-motion`.
- **Sinh scramble chuẩn**: chuỗi 20 bước hợp lệ, xem trước trên khối 3D.
- **Bấm giờ cuber**: hold-to-start, tính `Best`, `Ao5`, `Ao12`, `Mean` theo đúng luật WCA (bỏ nhanh nhất/chậm nhất, xử lý DNF).
- **Engine thuần TypeScript**: mô phỏng trạng thái Rubik không phụ thuộc DOM — hỗ trợ ký hiệu chuẩn `U D L R F B`, lát giữa `M E S`, xoay rộng `r l u d f b`, xoay cả khối `x y z`.
- **Giao diện kid-friendly**: nút lớn (≥44px), tương phản WCAG AA, điều khiển bàn phím, mobile-first.
- **Giải theo màu**: tô 54 viên màu theo khối thật, app tự suy sơ đồ màu từ 6 viên tâm và trả lời giải từng nước.

## Cho bé mới bắt đầu — 3 bước

Thẻ hướng dẫn nằm ở đầu màn hình Home (ngay dưới khối hero; bấm **"Tôi hiểu rồi"** để ẩn):

1. Chạm nút có **viền đỏ** và chữ "Làm bước này" để đi bước tiếp theo.
2. **Kéo khối** bằng chuột hoặc ngón tay để nhìn các mặt.
3. Làm sai thì bấm **Đặt lại** để làm lại bước đó (ở màn Bấm giờ, "Đặt lại" nghĩa là xáo trộn mới cho lượt tiếp theo).

Âm thanh: nút **"Âm thanh"** ở header bật/tắt tiếng khi xoay khối. App **không phát nhạc nền** — nếu muốn có nhạc, bố mẹ mở nhạc riêng bên ngoài app giúp bé.

## Bàn phím & giải theo màu

### Phím xoay mặc định (W A S D F X)

| Phím | Mặt | Xoay thuận chiều kim đồng hồ | Xoay ngược chiều |
|------|-----|------------------------------|------------------|
| `W` | U — mặt trên | `W` | `Shift+W` |
| `A` | L — mặt trái | `A` | `Shift+A` |
| `S` | F — mặt trước | `S` | `Shift+S` |
| `D` | R — mặt phải | `D` | `Shift+D` |
| `F` | B — mặt sau | `F` | `Shift+F` |
| `X` | D — mặt dưới | `X` | `Shift+X` |

Chữ thường = xoay thuận chiều kim đồng hồ; giữ `Shift` + phím = xoay ngược (prime).

### Đổi phím trong KeyMapEditor

Bảng **"Phím tắt xoay mặt"** nằm trong mục **"Cài đặt nâng cao"** ở cột bên phải màn hình Home (bấm vào dòng này để mở ra):

1. Bấm vào nút phím hiện tại của mặt cần đổi → nút báo "nhấn phím...".
2. Nhấn phím mới — chỉ chấp nhận chữ `a–z` hoặc số `0–9`; nếu phím đã gán cho mặt khác, app báo lỗi và giữ nguyên.
3. `Escape` để hủy; nút **"Đặt lại mặc định"** trả bảng phím về mặc định (W A S D F X).

### Tính năng "Giải theo màu"

Bấm link nhỏ **"Giải theo màu"** dưới 3 nút ở hero (màn hình Home) để mở bảng tô 6 mặt (54 ô) trong mục nâng cao:

- Chọn một màu rồi chạm từng ô để tô đúng màu đang thấy trên khối thật. Mỗi màu giới hạn tối đa **9 viên** (bảng màu hiện đếm `x/9`); dùng công cụ **Tẩy** để bỏ màu trước khi tô màu khác.
- **6 viên tâm** (ô giữa mỗi mặt) quy định sơ đồ màu của khối — app tự suy ra cách giải theo đúng sơ đồ đó.
- Bấm **"Giải"** để nhận lời giải từng nước; **"Áp dụng trạng thái đã tô lên khối 3D"** để đưa trạng thái đã tô lên khối 3D.
- ⚠️ **Lưu ý về độ dài lời giải**: phương pháp sơ cấp (beginner, từng lớp) cho lời giải khá dài — đo thực tế trên 30 scramble ngẫu nhiên: trung bình ~140 nước (min 77 – max 194, xem `tests/unit/saq-solver-check.test.ts`). Vì vậy animation xem lại lời giải ở tốc độ 1× sẽ kéo dài; hãy tăng tốc 1,5×/2× hoặc bỏ qua animation khi cần.

## Stack

| Lớp | Công nghệ |
|-----|-----------|
| Frontend | React 19 + Vite 8 + TypeScript (strict) |
| 3D | Three.js 0.187 (thuần, không framework 3D) |
| Engine | TypeScript thuần trong `shared/` (dùng chung client + test) |
| Server (Phase 3) | Node.js 26 `https` + built-in `node:sqlite` |
| Test | Vitest |

## Cài đặt & chạy

```bash
# Cài dependencies
npm install

# Chạy dev server (http://127.0.0.1:5173)
npm run dev

# Chạy server Phase 3 (HTTPS nội bộ + SQLite) — lần đầu tạo cert:
bash scripts/gen-cert.sh
npm start          # https://127.0.0.1:8443

# Chạy unit tests
npx vitest run

# Build production (sinh dist/)
npx vite build

# E2E Playwright (chạy sau `npx vite build`).
# Playwright tự start HTTPS server port 8543 với DB riêng trong /tmp rồi kill sau test.
npx playwright test
```

### API server (Phase 3)

| Endpoint | Mô tả |
|---|---|
| `GET /api/health` | Kiểm tra server + SQLite |
| `GET /api/profile` / `PUT /api/profile` | Hồ sơ mặc định (tên + emoji) |
| `GET /api/solves?limit=100` / `POST /api/solves` | Lịch sử và lưu lượt giải |
| `GET /api/stats` | Best / Mean / Ao5 / Ao12 (chuẩn WCA, dùng `shared/stats.ts`) |
| `GET /api/progress?lessonId=...` / `PUT /api/progress` | Tiến độ bài học (không tụt bước) |
| `GET /api/state?key=...` / `PUT /api/state` | Cài đặt UI (sound_enabled, ...) |

- DB mặc định: `server/data/app.db` (WAL, tự tạo schema + seed). Override bằng `DB_PATH`.
- Cert mặc định: `server/certs/dev.key` + `dev.crt`. Mở LAN: `LAN_IP=<ip> bash scripts/gen-cert.sh` rồi `HOST=0.0.0.0 npm start`.

## Cấu trúc thư mục

```
rubik-trainer/
├── shared/           # Engine thuần TS (cubeEngine, stats, notation) — dùng chung
├── src/
│   ├── cube3d/       # Bộ render Three.js (CubeSceneController, constants)
│   ├── components/   # React components (Timer, ControlBar, ...)
│   ├── pages/        # Màn hình (Home, Practice, ...)
│   ├── styles/       # CSS thuần (tokens, global, layout, components)
│   └── main.tsx      # Entrypoint React 19
├── server/           # Node.js HTTPS + SQLite API (Phase 3)
├── tests/unit/       # Unit tests (Vitest)
├── SPEC.md           # Đặc tả kỹ thuật đầy đủ
└── DECISIONS.md      # Các quyết định triển khai
```

## Quy ước bảo mật & dữ liệu

- **TUYỆT ĐỐI không dùng** `localStorage` / `sessionStorage` / `IndexedDB` / `document.cookie` để lưu tiến độ, thành tích hay cấu hình. Mọi dữ liệu bền vững đi qua SQLite phía server.
- **HTTPS nội bộ bắt buộc** (`https://127.0.0.1:8443` hoặc IP LAN), không mở public ra Internet.
- Không phụ thuộc CDN ngoài — toàn bộ tài nguyên đóng gói cục bộ trong `dist/`.

## Trạng thái triển khai

- ✅ Phase 1: Foundation (build, tsconfig, WCA stats đúng luật)
- ✅ Phase 2: Core 3D Engine (cube3d refactor, components tách biệt)
- ✅ Phase 3: Server Node.js + SQLite API (HTTPS 8443, REST, static dist/)
- ✅ Phase 4: Frontend đầy đủ (giáo trình 16 bài, timer, drill)
- ✅ Phase 5: Responsive polish + E2E Playwright (6 kịch bản)

Chi tiết phase xem `docs/ARCHITECTURE.md`.