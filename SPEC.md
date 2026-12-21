# SPEC.md — Rubik Trainer Webapp (Tiếng Việt cho trẻ dưới 15 tuổi)

> ⚠️ **TRẠNG THÁI TÀI LIỆU (cập nhật 2026-12-21):** Đây là bản đặc tả gốc thời gian đoạn
> thiết kế (2026-12-13/14). **Code đã triển khai xong** và kiến trúc đã thay đổi so với đặc tả:
> từ 2026-12-18 app chạy **client-side 100%** (localStorage qua `src/api.ts`, không server
> runtime, deploy GitHub Pages `/rubiktr/`) — xem [DECISIONS.md](DECISIONS.md) và
> [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). Các mục nói về server Node.js + SQLite,
> HTTPS 8443, cert tự ký, "cấm localStorage" là **lịch sử thiết kế**, không còn ràng buộc
> hiện hành (ràng buộc storage hiện tại: gate `check:storage`). Trạng thái triển khai + số
> liệu test mới nhất: [STATUS.md](STATUS.md).
>
> **Workspace:** `/home/tpine/Documents/13-12-2026/rubik-trainer/`  
> **Môi trường đã xác minh (thời điểm đó):** Node.js `v26.8.2`, npm `11.19.1`, `node:sqlite` built-in (`DatabaseSync`, `StatementSync`), `/usr/bin/openssl`, Chromium & Playwright sẵn sàng cho bước kiểm thử.

---

## 1. Mục tiêu sản phẩm & Đối tượng người dùng

### 1.1. Đối tượng mục tiêu
- **Trẻ em dưới 15 tuổi** (trọng tâm 8–14 tuổi) tại Việt Nam, từ người mới cầm khối Rubik lần đầu đến các bạn muốn hạ thành tích xuống dưới 30–40 giây bằng CFOP cơ bản.
- **Ngôn ngữ:** 100% tiếng Việt tự nhiên, khích lệ, câu ngắn; mọi thuật ngữ cubing tiếng Anh (như *F2L, OLL, PLL, Lookahead, Finger Tricks, Scramble, DNF*) đều đi kèm giải thích đơn giản bằng tiếng Việt ngay tại chỗ và tra cứu được trong từ điển nhanh.

### 1.2. Bốn trụ cột sản phẩm
1. **Học giải Rubik 3x3 bài bản (Cơ bản → Trung cấp → Nâng cao):**
   - Cơ bản (Layer-by-Layer / giải từng tầng) → Trung cấp (F2L trực giác, Finger Tricks, Lookahead, sửa lỗi thường gặp) → Nâng cao (Tổng quan CFOP & 2-Look OLL/PLL phổ biến).
2. **Mô phỏng & Animation 3D trực quan (Three.js):**
   - Khối Rubik 3D xoay mượt từng lớp; có nút **Phát / Tạm dừng / Lùi 1 bước / Tiến 1 bước / Đặt lại**, điều chỉnh tốc độ (`0.5x`, `1x`, `1.5x`, `2x`), kéo xoay tự do góc nhìn, nút về góc nhìn chuẩn, hiển thị nhãn mặt tùy chọn và hỗ trợ `reduced motion`.
3. **Luyện tập tốc độ & Drill thuật toán:**
   - Sinh Scramble 20 bước chuẩn có xem trước hình khối 3D; bấm giờ (Timer) chuẩn cuber có `+2` / `DNF`, tính `Best`, `Ao5`, `Ao12`, `Mean`; chế độ Drill lặp `N` lần theo từng công thức; hệ thống sao thưởng & thống kê tiến bộ.
4. **Kid-friendly & Accessibility:**
   - Giao diện sáng sủa, nút bấm lớn (`≥ 44px`, CTA chính `48–56px`), tương phản đạt WCAG AA, điều khiển đầy đủ bằng bàn phím, hỗ trợ `prefers-reduced-motion`, thiết kế mobile-first.

### 1.3. Quy ước kỹ thuật bắt buộc (Hard Constraints) — _bản ghi thiết kế gốc, đã thay đổi 2026-12-18_
- ~~**Lưu trữ bền vững 100% qua SQLite phía server (`node:sqlite`):** TUYỆT ĐỐI KHÔNG dùng `localStorage`, `sessionStorage`, `IndexedDB`, hay `document.cookie`~~ → **hiện hành:** dữ liệu lưu `localStorage` qua lớp duy nhất `src/api.ts` (prefix `rubik-trainer-`); `sessionStorage`/`IndexedDB`/`document.cookie` vẫn cấm (gate `check:storage`). Xem [DECISIONS.md](DECISIONS.md).
- ~~**HTTPS nội bộ bắt buộc:** Mọi traffic giữa trình duyệt và app chạy qua HTTPS nội bộ (`https://127.0.0.1:8443` hoặc IP LAN nội bộ), KHÔNG mở public ra Internet.~~ → **hiện hành:** app tĩnh, không có traffic server; deploy GitHub Pages. Server 8443 chỉ là di sản dev.
- **Không phụ thuộc CDN ngoài:** Toàn bộ font hệ thống, icon SVG nội tuyến và thư viện JS được đóng gói cục bộ trong `dist/` để app chạy ổn định offline/LAN và không phát sinh lỗi console do mạng ngoài. *(Vẫn đúng.)*
- **Kỷ luật phối hợp đa worker:** Khi triển khai, chia ownership rạch ròi theo module/thư mục — không để 2 worker cùng sửa 1 file. *(Vẫn đúng.)*

---

## 2. Phạm vi dự án (Scope: MVP vs Phase 2)

### 2.1. Phạm vi MVP (Triển khai đợt 1)
- **Core 3D & Logic Engine:**
  - `shared/cubeEngine.ts`: Bộ mô phỏng trạng thái Rubik 3x3 thuần TypeScript (không phụ thuộc DOM/Three.js), hỗ trợ đầy đủ ký hiệu chuẩn (`U D L R F B`, `'`, `2`, lát giữa `M E S`, xoay rộng `r f u l d b`, xoay cả khối `x y z`).
  - `src/cube3d/`: Bộ render Three.js thuần gồm 26 cubies + lõi đen trung tâm chống lọt sáng, animation xoay lớp bằng `PivotGroup`, snap ma trận chính xác sau mỗi bước, OrbitControls giới hạn góc/zoom, xử lý `webglcontextlost` + fallback 2D net nếu thiếu WebGL.
- **Giáo trình 16 bài học (3 chặng):**
  - Chặng 1 Cơ bản (7 bài), Chặng 2 Trung cấp (5 bài), Chặng 3 Nâng cao tổng quan CFOP + 2-Look OLL/PLL (4 bài).
  - Mỗi bài có: mục tiêu ngắn, minh họa 3D tương tác (nhấn chip bước để nhảy tới bước tương ứng), mẹo nhớ cho trẻ, từ điển thuật ngữ bật nhanh, bài kiểm tra/thực hành ngắn để mở khóa **1–3 sao**.
- **Phòng Luyện tập (Practice):**
  - **Drill thuật toán:** Chọn công thức từ thư viện, chọn số lượt lặp (`5`, `10`, `15`), bấm giờ từng lượt, xem tốc độ tốt nhất/trung bình, gợi ý Finger Tricks, nhận sao & lưu vào `drill_results`.
  - **Speed Timer:** Sinh scramble 20 bước không trùng trục liên tiếp + hiển thị khối 3D sau scramble; chế độ giữ `Space` 0.3s (giống Stackmat) hoặc chạm 1 lần thân thiện với trẻ nhỏ; thao tác `+2`, `DNF`, `Xóa lượt`; tính `Best`, `Ao5`, `Ao12`, `Mean`; lưu vào `attempts`.
  - **Mẹo nhanh (Tips):** Tổng hợp mẹo Finger Tricks, Lookahead, sửa lỗi kẹt góc/xoay nhầm khối.
- **Thống kê & Cài đặt (Stats & Settings):**
  - Tổng sao, số bài hoàn thành, số lượt giải/drill, biểu đồ xu hướng SVG tự vẽ (không cần thư viện chart nặng), bảng lịch sử lượt giải gần đây.
  - Đổi tên/emoji hồ sơ đơn (`profiles`), bật/tắt `Giảm chuyển động`, `Nhãn chữ trên mặt`, `Âm thanh nhẹ`, `Chế độ chạm Timer`, tốc độ animation mặc định — tất cả lưu vào `app_state` SQLite.
- **Server & Fallback:** _(đã thay bằng kiến trúc client-side 2026-12-18 — xem DECISIONS.md)_
  - ~~Node 26 HTTPS server phục vụ static `dist/` + REST API + `node:sqlite`.~~ → di sản: `server/` không còn được UI dùng.
- Script `scripts/gen-cert.sh` tạo chứng chỉ self-signed SAN bằng `openssl`. _(di sản)_
- ~~Khi backend tạm mất kết nối: hiển thị banner tiếng Việt rõ ràng + nút "Thử kết nối lại", không crash, vẫn đọc bài/xem 3D/bấm giờ tạm trên RAM (không ghi browser storage).~~ → không còn: app client-side, dữ liệu ghi thẳng vào localStorage.

### 2.2. Ngoài phạm vi MVP (Phase 2 / Mở rộng sau)
- Bộ đầy đủ **57 OLL** và **21 PLL** (MVP chỉ dạy **2-Look OLL** và **2-Look PLL** phổ biến để trẻ giải được mọi thế mặt cuối mà không bị ngợp).
- Kết nối Smart Cube qua Web Bluetooth.
- Giao diện đa hồ sơ (nhiều bé dùng chung 1 máy có chuyển đổi tài khoản) — tuy nhiên DB đã thiết kế sẵn cột `profile_id` để nâng cấp không cần đập lại bảng.
- ~~Quét màu Rubik bằng camera / bộ giải tự động tìm đường ngắn nhất (Kociemba solver).~~ → **đã làm (2026-12-21):** `src/solver/` có Kociemba Two-Phase (phương án "Không tưởng ≤21" trong Free Solve) + scan/tô màu 2D; camera chưa làm.
- Thi đấu nhiều người / bảng xếp hạng online (không phù hợp định hướng local/LAN nội bộ).

---

## 3. Kiến trúc hệ thống & Review Stack

### 3.1. Quyết định công nghệ (Stack Review)
| Thành phần | Lựa chọn chốt | Lý do kỹ thuật |
|---|---|---|
| Frontend UI | **Vite + React 19/18 + TypeScript** | Build nhanh, type-safe dùng chung types/engine với backend, hệ sinh thái ổn định. |
| Đồ họa 3D | **Three.js thuần (`three` + `@types/three`) bọc trong React** | **Không dùng React Three Fiber (R3F)**: thao tác reparent 9 cubies vào pivot group mỗi frame và snap quaternion ở 60fps dễ kiểm soát hơn nhiều khi dùng Three.js thuần; bundle nhỏ hơn, ít xung đột version React, dễ `dispose()` sạch bộ nhớ. |
| Styling | **CSS thuần (CSS Variables + Grid/Flexbox)** | Nhẹ, zero-runtime overhead, dễ quản lý design tokens cho nút to/contrast cao và `@media (prefers-reduced-motion: reduce)` mà không cần Tailwind. |
| Backend Runtime | ~~**Node.js 26 (`node:https` + `node:http` tùy chọn redirect/test)**~~ | _Đã thay (2026-12-18): app client-side thuần, không backend. `server/` là di sản cho test._ |
| Database | ~~**Built-in `node:sqlite` (`DatabaseSync`)**~~ | _Đã thay: `localStorage` qua `src/api.ts` (prefix `rubik-trainer-`). Schema SQLite trong `server/db.ts` là di sản._ |
| TLS nội bộ | ~~**Self-signed SAN cert qua `/usr/bin/openssl`**~~ | _Chỉ còn cho server di sản (`npm run cert`); app không cần TLS._ |
| Deploy | **GitHub Pages tĩnh** (base `/rubiktr/`) | `npm run build:pages` + `npm run deploy` (gh-pages); PWA manifest + sw tối giản. |

### 3.2. Sơ đồ kiến trúc tổng quan

```
+-------------------------------------------------------------------+
|  Browser (Desktop / Tablet / Mobile - 390px..1440px)              |
|  +---------------------------+   +-----------------------------+  |
|  | React UI Pages & Context  |   | Three.js CubeSceneController|  |
|  | (State chỉ nằm trên RAM,  |<->| (26 cubies + PivotGroup +   |  |
|  |  KHÔNG browser storage)   |   |  OrbitControls / 2D fallback|  |
|  +-------------+-------------+   +--------------+--------------+  |
|                |                                |                 |
|                +--- dùng chung logic thuần -----+                 |
|                     (shared/cubeEngine.ts)                        |
+---------------------------------+---------------------------------+
                                  | HTTPS (TLS nội bộ, Single-Origin)
                                  v
+-------------------------------------------------------------------+
|  Node.js 26 HTTPS Server (https://127.0.0.1:8443)                 |
|  +---------------------------+   +-----------------------------+  |
|  | Static File Handler       |   | REST API Router (/api/*)    |  |
|  | phục vụ dist/ + SPA route |   | Validate input + Stats calc |  |
|  +---------------------------+   +--------------+--------------+  |
|                                                 | Prepared Stmt   |
|                                                 v                 |
|                                  +-----------------------------+  |
|                                  | node:sqlite (DatabaseSync)  |  |
|                                  | data/rubik-trainer.sqlite   |  |
|                                  | (WAL mode + FK ON)          |  |
|                                  +-----------------------------+  |
+-------------------------------------------------------------------+
```

- **Chế độ Production / LAN:** Chỉ 1 tiến trình Node HTTPS serve cả `dist/` và `/api/*` trên cùng origin (`https://127.0.0.1:8443` hoặc `https://<LAN_IP>:8443`), tránh hoàn toàn lỗi CORS.
- **Chế độ Development:** Vite dev server chạy HTTPS (dùng chung `certs/dev.crt`, `certs/dev.key`) ở cổng `5173` và proxy `/api/*` tới Node HTTPS backend ở cổng `8443` (`secure: false` chỉ cho kết nối loopback cục bộ).

### 3.3. Phân vùng ownership (chống xung đột multi-worker)
Khi giao việc cho nhiều agent/worker, phân tách tuyệt đối theo ranh giới file:
- **Worker A (`shared/`):** `cubeEngine.ts`, `notation.ts`, `scramble.ts`, `stats.ts`, `curriculum.ts`, `glossary.ts`, `types.ts`.
- **Worker B (`server/` + `scripts/`):** `db.ts`, `migrations.ts`, `routes.ts`, `validation.ts`, `static.ts`, `index.ts`, `gen-cert.sh`.
- **Worker C (`src/cube3d/`):** `CubeSceneController.ts`, `constants.ts`, `CubeViewport.tsx`, `CubeNetFallback2D.tsx`.
- **Worker D (`src/api/`, `src/context/`, `src/components/`, `src/pages/`, `src/styles/`):** toàn bộ UI React & CSS.
- **Worker E (`tests/`):** unit tests, API integration tests, Playwright E2E tests.

---

## 4. Cây thư mục gợi ý (Suggested File Tree)

> **Ghi chú 2026-12-21:** cây dưới đây là cây *đề xuất* thời thiết kế, khác thực tế hiện tại:
> `server/config.ts`, `migrations.ts`, `validation.ts` không bao giờ được tạo; `src/api/client.ts`
> đã thay bằng `src/api.ts` (localStorage); thực tế còn có `src/solver/` (solver đa phương án),
> `src/pages/`, `videos-src/`, `public/` (PWA). Cây thực tế: xem mục "Cấu trúc thư mục" trong
> [README.md](README.md).

```text
rubik-trainer/
├── PROMPT_AGY.md
├── SPEC.md
├── package.json
├── tsconfig.json
├── tsconfig.server.json
├── vite.config.ts
├── index.html
├── .gitignore                      # ignore node_modules/, dist/, certs/, data/
├── certs/                          # (gitignored) dev.key, dev.crt, openssl.cnf
├── data/                           # (gitignored) rubik-trainer.sqlite (+ -wal, -shm)
├── scripts/
│   ├── gen-cert.sh                 # Tạo self-signed SAN cert cho localhost + 127.0.0.1 (+ LAN_IP)
│   └── check-no-browser-storage.mjs# Static check cấm localStorage/sessionStorage/indexedDB
├── shared/                         # Dùng chung cho cả Frontend, Server và Unit Test
│   ├── types.ts                    # Kiểu dữ liệu API, CubeMove, Lesson, Attempt, Stats
│   ├── notation.ts                 # Parser & validator chuỗi ký hiệu Rubik
│   ├── cubeEngine.ts               # Mô phỏng trạng thái 3x3 thuần (54 ô / 26 cubies)
│   ├── scramble.ts                 # Bộ sinh scramble 20 bước chuẩn không lặp trục vô nghĩa
│   ├── stats.ts                    # Tính Best, Mean, Ao5, Ao12 chuẩn WCA (+2, DNF)
│   ├── glossary.ts                 # Từ điển thuật ngữ tiếng Việt cho trẻ em
│   └── curriculum.ts               # Dữ liệu 16 bài học + thư viện thuật toán Drill
├── server/
│   ├── index.ts                    # Khởi tạo HTTPS server + graceful shutdown
│   ├── config.ts                   # Đọc PORT, HOST, DB_PATH, CERT_PATH, KEY_PATH
│   ├── db.ts                       # Kết nối node:sqlite, PRAGMA WAL/FK, helper query
│   ├── migrations.ts               # DDL tạo 5 bảng + PRAGMA user_version + seed profile
│   ├── validation.ts               # Kiểm tra payload JSON đầu vào, trả lỗi tiếng Việt rõ ràng
│   ├── routes.ts                   # Xử lý REST API /api/*
│   └── static.ts                   # Phục vụ dist/ an toàn (chống path traversal) + SPA fallback
├── src/
│   ├── main.tsx
│   ├── App.tsx
│   ├── api/
│   │   └── client.ts               # Fetch wrapper tới /api/*, xử lý timeout & offline error
│   ├── context/
│   │   └── AppDataContext.tsx      # State trên RAM đồng bộ với SQLite qua API
│   ├── cube3d/
│   │   ├── constants.ts            # Bảng màu WCA, trục xoay, map màu sắc
│   │   ├── CubeSceneController.ts  # Quản lý Three.js scene, 26 cubies, pivot, queue, dispose
│   │   ├── CubeViewport.tsx        # React wrapper + điều khiển + phím tắt + WebGL fallback
│   │   └── CubeNetFallback2D.tsx   # Lưới trải phẳng 6 mặt 2D khi WebGL không khả dụng
│   ├── components/
│   │   ├── AppLayout.tsx           # Top header (desktop) + Bottom nav (mobile)
│   │   ├── OfflineBanner.tsx       # Cảnh báo mất kết nối backend + nút thử lại
│   │   ├── CubeControls.tsx        # Play/Pause, Step -/+, Reset, Tốc độ, Nhãn mặt, Reset View
│   │   ├── AlgorithmChips.tsx      # Dãy từng bước xoay có highlight bước hiện tại & click để seek
│   │   ├── GlossaryPopover.tsx     # Hộp giải thích thuật ngữ thân thiện với trẻ
│   │   ├── StarRating.tsx          # Hiển thị 1-3 sao & huy hiệu khích lệ
│   │   └── TrendChartSvg.tsx       # Biểu đồ xu hướng thời gian giải bằng SVG thuần
│   ├── pages/
│   │   ├── HomePage.tsx            # Trang chủ: tiếp tục học, sao, nút nhanh Timer/Drill
│   │   ├── LearnPage.tsx           # Lộ trình 3 chặng + thẻ bài học + sao tiến độ
│   │   ├── LessonDetailPage.tsx    # Bài học chi tiết + Demo 3D + Quiz/Thực hành nhận sao
│   │   ├── PracticePage.tsx        # Hub chuyển tab: Drill | Timer | Mẹo hay
│   │   ├── DrillTab.tsx            # Luyện công thức lặp N lần
│   │   ├── TimerTab.tsx            # Bấm giờ giải 3x3 + Scramble + Preview 3D
│   │   ├── TipsTab.tsx             # Mẹo Finger Tricks, Lookahead, tránh lỗi sai
│   │   └── StatsPage.tsx           # Tổng hợp thành tích, lịch sử, cài đặt lưu SQLite
│   └── styles/
│       ├── tokens.css              # Màu sắc, cỡ chữ, spacing, bán kính bo góc, z-index
│       ├── global.css              # Reset nhẹ, focus-visible, reduced-motion
│       ├── layout.css              # Grid responsive 390/768/1024/1440
│       └── components.css          # Nút lớn, thẻ bài học, timer display, banner
└── tests/
    ├── unit/
    │   ├── cubeEngine.test.ts      # Kiểm chứng tiên đề nhóm & phép xoay
    │   ├── algorithms.test.ts      # Kiểm chứng 100% thuật toán trong curriculum.ts
    │   └── stats.test.ts           # Kiểm chứng Ao5, Ao12, +2, DNF
    ├── integration/
    │   └── api-sqlite.test.ts      # Kiểm chứng CRUD SQLite & persistence sau restart
    └── e2e/
        └── app.spec.ts             # Playwright HTTPS test màn hình, 3D, responsive, console=0
```

---

## 5. Mô hình dữ liệu SQLite (Data Schema)

Sử dụng `node:sqlite` (`DatabaseSync`) lưu tại `data/rubik-trainer.sqlite`.  
Khi mở kết nối luôn chạy:
```sql
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;
PRAGMA busy_timeout = 5000;
```
Quản lý phiên bản schema bằng `PRAGMA user_version` (v1 cho bản khởi tạo).

### 5.1. Schema 5 bảng cốt lõi

```sql
-- 1. Hồ sơ người dùng (MVP dùng 1 hồ sơ 'default', sẵn sàng mở rộng multi-profile)
CREATE TABLE IF NOT EXISTS profiles (
  id TEXT PRIMARY KEY,
  display_name TEXT NOT NULL DEFAULT 'Bạn nhỏ',
  avatar_emoji TEXT NOT NULL DEFAULT '🧊',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

-- 2. Lịch sử lượt giải Timer 3x3
CREATE TABLE IF NOT EXISTS attempts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  profile_id TEXT NOT NULL DEFAULT 'default' REFERENCES profiles(id) ON DELETE CASCADE,
  scramble TEXT NOT NULL,
  time_ms INTEGER NOT NULL CHECK (time_ms > 0),
  penalty TEXT NOT NULL DEFAULT 'NONE' CHECK (penalty IN ('NONE', 'PLUS2', 'DNF')),
  effective_ms INTEGER, -- NULL khi penalty = 'DNF'; ngược lại = time_ms + (2000 nếu PLUS2)
  note TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_attempts_profile_created
  ON attempts(profile_id, created_at DESC);

-- 3. Kết quả luyện tập công thức lặp N lần (Drill)
CREATE TABLE IF NOT EXISTS drill_results (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  profile_id TEXT NOT NULL DEFAULT 'default' REFERENCES profiles(id) ON DELETE CASCADE,
  algorithm_id TEXT NOT NULL,
  target_reps INTEGER NOT NULL CHECK (target_reps > 0),
  completed_reps INTEGER NOT NULL CHECK (completed_reps >= 0),
  total_time_ms INTEGER NOT NULL CHECK (total_time_ms >= 0),
  best_rep_ms INTEGER NOT NULL CHECK (best_rep_ms > 0),
  avg_rep_ms INTEGER NOT NULL CHECK (avg_rep_ms > 0),
  stars_earned INTEGER NOT NULL DEFAULT 1 CHECK (stars_earned BETWEEN 0 AND 3),
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_drill_profile_algo_created
  ON drill_results(profile_id, algorithm_id, created_at DESC);

-- 4. Tiến độ & số sao từng bài học
CREATE TABLE IF NOT EXISTS lesson_progress (
  profile_id TEXT NOT NULL DEFAULT 'default' REFERENCES profiles(id) ON DELETE CASCADE,
  lesson_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'not_started' CHECK (status IN ('not_started', 'in_progress', 'completed')),
  stars INTEGER NOT NULL DEFAULT 0 CHECK (stars BETWEEN 0 AND 3),
  best_quiz_score INTEGER NOT NULL DEFAULT 0 CHECK (best_quiz_score BETWEEN 0 AND 100),
  last_step_index INTEGER NOT NULL DEFAULT 0 CHECK (last_step_index >= 0),
  completed_at INTEGER,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (profile_id, lesson_id)
);

-- 5. Trạng thái ứng dụng & cài đặt UI (thay thế hoàn toàn cho localStorage)
CREATE TABLE IF NOT EXISTS app_state (
  profile_id TEXT NOT NULL DEFAULT 'default' REFERENCES profiles(id) ON DELETE CASCADE,
  key TEXT NOT NULL,
  value_json TEXT NOT NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (profile_id, key)
);
```

### 5.2. Quy tắc dữ liệu quan trọng
- **Seed mặc định:** Khi khởi tạo DB lần đầu, chèn `profiles ('default', 'Bạn nhỏ', '🧊')` và các khóa `app_state` mặc định:
  - `reduced_motion`: `false`
  - `animation_speed`: `1` (`0.5 | 1 | 1.5 | 2`)
  - `show_face_labels`: `false`
  - `timer_hold_mode`: `"hold"` (`"hold"` giữ Space/chạm 0.3s hoặc `"tap"` chạm 1 lần cho trẻ nhỏ)
  - `sound_enabled`: `false`
  - `last_lesson_id`: `"basic-1-notation"`
- **Không tụt sao:** Khi cập nhật `lesson_progress`, server luôn giữ `stars = MAX(existing.stars, incoming.stars)` và `best_quiz_score = MAX(existing.best_quiz_score, incoming.best_quiz_score)` để bé luyện lại không bị mất thành tích.
- **Bảo mật truy vấn:** 100% câu lệnh SQL dùng `StatementSync` tham số hóa (`?`), không nối chuỗi.

---

## 6. Thiết kế REST API

Tất cả endpoint trả `Content-Type: application/json; charset=utf-8`. Lỗi validation trả JSON dạng `{ "error": "Thông báo tiếng Việt thân thiện", "code": "VALIDATION_ERROR" }`.

| Method & Path | Mục đích | Request Body / Query | Response mẫu & Status |
|---|---|---|---|
| `GET /api/health` | Kiểm tra server & SQLite sống | — | `200`: `{ "ok": true, "db": "connected", "schemaVersion": 1, "serverTime": 1765600000000 }` |
| `GET /api/profile` | Lấy thông tin hồ sơ | — | `200`: `{ "id": "default", "displayName": "Bạn nhỏ", "avatarEmoji": "🧊" }` |
| `PATCH /api/profile` | Đổi tên/emoji hồ sơ | `{ "displayName": "Minh", "avatarEmoji": "🦊" }` | `200`: hồ sơ sau cập nhật; `400` nếu tên rỗng hoặc > 30 ký tự |
| `GET /api/attempts` | Danh sách lượt giải Timer | `?limit=50&offset=0` (`limit <= 200`) | `200`: `{ "items": [...], "total": 42 }` |
| `POST /api/attempts` | Lưu lượt giải mới | `{ "scramble": "R U2 ...", "timeMs": 34250, "penalty": "NONE", "note": "" }` | `201`: bản ghi `Attempt` (server tự tính `effectiveMs` & `createdAt`); `400` nếu `timeMs <= 0` hoặc scramble invalid |
| `PATCH /api/attempts/:id` | Sửa cờ `+2` / `DNF` / `NONE` | `{ "penalty": "PLUS2" }` | `200`: bản ghi đã cập nhật `effectiveMs`; `404` nếu không tồn tại |
| `DELETE /api/attempts/:id` | Xóa lượt giải nhầm | — | `200`: `{ "deleted": true, "id": 12 }`; `404` nếu không tồn tại |
| `GET /api/drills` | Lịch sử luyện công thức | `?algorithm_id=algo-sune&limit=30` | `200`: `{ "items": [...] }` |
| `POST /api/drills` | Lưu kết quả 1 phiên Drill | `{ "algorithmId": "algo-sune", "targetReps": 5, "completedReps": 5, "totalTimeMs": 14200, "bestRepMs": 2400, "avgRepMs": 2840 }` | `201`: bản ghi `DrillResult` kèm `starsEarned` (server tính hoặc xác thực trong `0..3`) |
| `GET /api/progress` | Lấy tiến độ toàn bộ 16 bài | — | `200`: `{ "lessons": [...], "totalStars": 18, "maxStars": 48 }` |
| `PUT /api/progress/:lessonId` | Cập nhật tiến độ/sao bài học | `{ "status": "completed", "stars": 3, "quizScore": 100, "lastStepIndex": 4 }` | `200`: bản ghi `LessonProgress` đã upsert; `400` nếu `lessonId` không có trong curriculum |
| `GET /api/stats` | Tổng hợp toàn bộ thống kê | — | `200`: xem cấu trúc chi tiết bên dưới |
| `GET /api/state` | Lấy toàn bộ cài đặt UI | — | `200`: `{ "values": { "reduced_motion": false, ... } }` |
| `PUT /api/state/:key` | Lưu 1 khóa cài đặt UI | `{ "value": true }` | `200`: `{ "key": "reduced_motion", "value": true }`; `400` nếu `key` không thuộc whitelist |

### 6.1. Cấu trúc trả về của `GET /api/stats` & quy tắc tính Average chuẩn WCA
```json
{
  "totalSolves": 24,
  "validSolves": 23,
  "bestMs": 28410,
  "meanMs": 39120,
  "currentAo5Ms": 36540,
  "bestAo5Ms": 34100,
  "currentAo12Ms": 38400,
  "bestAo12Ms": 37200,
  "totalStars": 21,
  "maxStars": 48,
  "lessonsCompleted": 7,
  "totalLessons": 16,
  "totalDrillReps": 85,
  "recentTrend": [{ "id": 24, "effectiveMs": 35200, "createdAt": 1765600000000 }],
  "drillSummary": [{ "algorithmId": "algo-right-hand", "runs": 4, "bestRepMs": 1120, "avgRepMs": 1450 }]
}
```
- **Quy tắc WCA cho `Ao5` / `Ao12` (`shared/stats.ts`):**
  - Cần đủ `N` lượt gần nhất (`N = 5` hoặc `12`), nếu chưa đủ trả `null`.
  - Bỏ 1 lượt nhanh nhất và 1 lượt chậm nhất trong `N` lượt đó, rồi lấy trung bình cộng `N - 2` lượt còn lại (làm tròn ms).
  - Trong cửa sổ `N` lượt: nếu có **1 lượt `DNF`**, lượt `DNF` được tính là chậm nhất (bị loại); nếu có **≥ 2 lượt `DNF`**, kết quả average là `"DNF"` (trả `null` hoặc đánh dấu `isDnf: true` rõ ràng trên UI).

---

## 7. Đề cương Giáo trình (Curriculum Outline)

Toàn bộ giáo trình gồm **16 bài học** chia thành **3 chặng**. Định hướng mặt chuẩn khi học Cơ bản: **mặt Trắng ở dưới (`D`) hoặc trên (`U`) nhất quán theo từng bài** — trong spec này thống nhất quy ước chuẩn cubing hiện đại:
- Bài 1–2 hướng dẫn rõ cách cầm **tâm Vàng ở trên (`U`), tâm Trắng ở dưới (`D`), tâm Xanh lá phía trước (`F`), tâm Đỏ bên phải (`R`)** (riêng bước "Bông hoa cúc" đặt tâm Vàng ở trên để ghép 4 cánh trắng rất trực quan cho trẻ, sau đó úp xuống đáy).

### 7.1. Chặng 1 — Cơ bản: Giải từng tầng (Layer-by-Layer, 7 bài)

| STT | `lesson_id` | Tên bài học (Tiếng Việt) | Mục tiêu & Nội dung thân thiện cho trẻ | Thuật toán chuẩn dùng trong Demo 3D & Validate |
|---|---|---|---|---|
| 1 | `basic-1-notation` | Làm quen Rubik & Ký hiệu xoay | Phân biệt Tâm (cố định), Cạnh (2 màu), Góc (3 màu); quy ước màu đối diện (Trắng↔Vàng, Đỏ↔Cam, Xanh lá↔Xanh dương); ký hiệu `R L U D F B`, dấu `'` (ngược chiều kim đồng hồ), số `2` (xoay nửa vòng). | Chuỗi minh họa từng mặt: `R R' U U' F F' L L' D D' B B' R2` |
| 2 | `basic-2-white-cross` | Tạo Chữ thập trắng | Cách làm "Bông hoa cúc" (4 cạnh trắng quanh tâm vàng) rồi xoay 180° xuống mặt Trắng sao cho 2 màu cạnh trùng tâm bên hông. | Demo trực quan ghép cạnh đảo ngược (`F' U L' U'`) + hạ cánh (`F2 R2 B2 L2`) |
| 3 | `basic-3-first-corners` | Hoàn thiện 4 góc tầng 1 | Giới thiệu **"Chiêu tay phải"** (Right Trigger) siêu dễ nhớ; cách đưa góc từ tầng trên xuống đúng ô đáy bằng lặp 1, 3 hoặc 5 lần. | `R U R' U'` (và biến thể tay trái `L' U' L U`) |
| 4 | `basic-4-second-edges` | Giải 4 cạnh tầng 2 | Tìm cạnh không chứa màu Vàng ở tầng trên, căn thẳng màu tạo chữ T ngược, rồi rẽ Phải hoặc rẽ Trái. | Rẽ phải: `U R U' R' U' F' U F`<br>Rẽ trái: `U' L' U L U F U' F'` |
| 5 | `basic-5-yellow-cross` | Tạo Chữ thập vàng mặt trên | Nhận diện 3 hình ở mặt Vàng: **Chấm tròn → Chữ L (đặt góc 9 giờ) → Thanh ngang (đặt nằm ngang) → Chữ thập**. | `F R U R' U' F'` |
| 6 | `basic-6-yellow-align` | Xếp cạnh & vị trí góc vàng | Bước A: Xoay cho 4 màu hông của chữ thập vàng khớp tâm bằng **Chiêu Con Cá (Sune)**. Bước B: Đưa 4 góc vàng về đúng "nhà" (chưa cần đúng hướng). | Cạnh vàng (Sune): `R U R' U R U2 R'`<br>Đổi vị trí góc (Niklas): `U R U' L' U R' U' L` |
| 7 | `basic-7-final-solve` | Hoàn thiện khối Rubik! | Lật ngửa hoặc giữ mặt vàng trên/dưới tùy chọn (spec chọn **lật mặt Trắng lên trên hoặc giữ Vàng trên với `R' D' R D`** — chọn thống nhất: giữ **Vàng ở trên**, xoay góc sai về vị trí trước-phải `UFR` và lặp `R' D' R D` đến khi mặt Vàng hướng lên, rồi **CHỈ xoay mặt `U`** để đưa góc kế tiếp vào — kèm cảnh báo lớn không xoay cả khối!). | `R' D' R D` (chu kỳ hoàn chỉnh khi lặp 6 lần hoặc xoay 2/3 góc có tổng xoắn chia hết cho 3) |

### 7.2. Chặng 2 — Trung cấp: Tăng tốc & Mượt tay (5 bài)

| STT | `lesson_id` | Tên bài học (Tiếng Việt) | Nội dung & Trọng tâm thực hành |
|---|---|---|---|
| 8 | `inter-1-finger-tricks` | Luyện ngón tay (Finger Tricks) | Không xoay bằng cả cổ tay cho mọi bước: đẩy `U` bằng ngón trỏ phải, `U'` bằng ngón trỏ trái, `R/R'` bằng cổ tay phải, `D/D'` bằng ngón áp út, `F` bằng ngón trỏ phải. Kèm bài tập lặp `R U R' U'` nhịp đều. |
| 9 | `inter-2-f2l-intro` | Nhập môn F2L trực giác | Ý tưởng ghép sẵn **1 cặp Góc + Cạnh** trước khi cho xuống đáy thay vì làm tách tầng 1 và tầng 2. Minh họa 4 thế ghép cơ bản (khác màu ở mặt trên, cùng màu tách nhau, gắn sẵn sai cạnh, cất góc để ghép). |
| 10 | `inter-3-lookahead` | Lookahead — Mắt nhìn trước tay | Giảm tốc độ xoay tay một chút để mắt tìm cặp tiếp theo trong lúc tay đang hoàn thành cặp hiện tại; mẹo tập "không dừng" (metronome/slow turning). |
| 11 | `inter-4-efficiency` | Xoay ít bước hơn (Efficiency) | Nhận biết góc/cạnh ở mặt sau để không xoay cả khối (`y`) quá nhiều; kết hợp tay trái (`L' U' L U`) thay vì xoay khối liên tục. |
| 12 | `inter-5-common-mistakes` | 5 lỗi thường gặp & cách sửa | (1) Xoay cả khối khi giải góc cuối `R' D' R D`; (2) Dùng ngón sai khiến vấp khối; (3) Không nhìn 4 cạnh trước khi làm Cross; (4) Đổi góc nhìn quá nhiều ở F2L; (5) Bỏ qua 15 giây quan sát (Inspection). |

### 7.3. Chặng 3 — Nâng cao: Tổng quan CFOP & Thuật toán phổ biến (4 bài)

> **Phạm vi Chặng 3:** Giới thiệu bức tranh tổng thể **CFOP** và trang bị bộ **2-Look OLL (10 công thức) + 2-Look PLL (6–7 công thức)** — đủ để giải bất kỳ thế mặt cuối nào trong tối đa 4 bước nhìn, thay vì bắt trẻ học thuộc 57 OLL & 21 PLL gây nản.

| STT | `lesson_id` | Tên bài học (Tiếng Việt) | Thuật toán chuẩn đi kèm (đều phải pass unit test mô phỏng) |
|---|---|---|---|
| 13 | `adv-1-cfop-overview` | Tổng quan phương pháp CFOP | Giải thích 4 chữ cái **C**ross – **F**2L – **O**LL – **P**LL, so sánh với cách Cơ bản và phân bổ thời gian mục tiêu (ví dụ mốc Sub-30: Cross 4s, F2L 16s, OLL 5s, PLL 5s). |
| 14 | `adv-2-cross-bottom` | Giải Cross ở mặt đáy (≤ 8 bước) | Mẹo giải chữ thập trắng trực tiếp ở mặt `D` không cần làm Bông hoa cúc và không lật khối; tận dụng 15 giây Inspection. |
| 15 | `adv-3-oll-2look` | 2-Look OLL & Nhận diện nhanh | **Bước 1 (Chữ thập vàng):**<br>• Đường thẳng: `F R U R' U' F'`<br>• Góc L: `f R U R' U' f'`<br>• Chấm: `F R U R' U' F' f R U R' U' f'`<br>**Bước 2 (7 thế góc mặt vàng):**<br>• Sune: `R U R' U R U2 R'`<br>• Antisune: `R U2 R' U' R U' R'`<br>• H: `R U2 R' U' R U R' U' R U' R'`<br>• Pi: `R U2 R2 U' R2 U' R2 U2 R`<br>• U: `R2 D R' U2 R D' R' U2 R'`<br>• T: `r U R' U' r' F R F'`<br>• L: `F' r U R' U' r' F R` |
| 16 | `adv-4-pll-2look` | 2-Look PLL & Nhận diện đèn pha | **Bước 1 (Xếp góc — tìm "đèn pha" 2 góc cùng màu):**<br>• Đổi 2 góc kề (T-Perm): `R U R' U' R' F R2 U' R' U' R U R' F'` *(hoặc Jb-Perm: `R U R' F' R U R' U' R' F R2 U' R' U'`)*<br>• Đổi 2 góc chéo (Y-Perm): `F R U' R' U' R U R' F' R U R' U' R' F R F'`<br>**Bước 2 (Xếp cạnh):**<br>• Tam giác cạnh ngược chiều (Ua-Perm): `R U' R U R U R U' R' U' R2`<br>• Tam giác cạnh thuận chiều (Ub-Perm): `R2 U R U R' U' R' U' R' U R'`<br>• Đối diện nhau (H-Perm): `M2 U M2 U2 M2 U M2`<br>• Kề từng cặp (Z-Perm): `M2 U M2 U M' U2 M2 U2 M' U2` |

### 7.4. Từ điển thuật ngữ nhanh (Glossary Popover)
Mỗi thuật ngữ trong bài học có thể bấm vào để mở tooltip/popover nhỏ:
- **Scramble:** Chuỗi bước tráo khối ngẫu nhiên chuẩn quốc tế (20 bước) để mọi người luyện công bằng.
- **Trigger (Combo ngắn):** Cụm 4 bước rất dễ xoay nhanh như `R U R' U'` (Tay phải).
- **Finger Tricks:** Cách dùng từng ngón tay đẩy từng mặt thay vì xoay cả bàn tay.
- **Lookahead:** Mắt nhìn tìm viên tiếp theo ngay trong lúc tay đang xoay bước cũ.
- **Inspection:** Khoảng 15 giây quan sát khối trước khi bấm giờ bắt đầu giải.
- **+2 / DNF:** Bị cộng 2 giây phạt (nếu khối lệch 1 góc > 45°) / *Did Not Finish* (chưa giải xong khi dừng đồng hồ).
- **Ao5 / Ao12:** Trung bình 5 hoặc 12 lần giải gần nhất sau khi bỏ lượt nhanh nhất và lượt chậm nhất.

---

## 8. Thiết kế Animation 3D & Kiểm chứng Thuật toán

### 8.1. Mô hình khối Rubik 3D (`src/cube3d/CubeSceneController.ts`)
- **Cấu trúc hình học:**
  - `cubeRoot` (`THREE.Group`) chứa **26 cubies** tại tọa độ nguyên `(x, y, z) ∈ {-1, 0, 1}³ \ {(0, 0, 0)}` với bước lưới `1.0` (kích thước mỗi cubie `0.94` bo nhẹ bằng texture hoặc viền đen để lộ rãnh tách biệt rõ ràng) + **1 khối lõi đen trung tâm** kích thước `1.9` để không bao giờ bị hở sáng khi lớp đang xoay dở 45°.
  - Mỗi cubie sử dụng 6 material theo hướng cục bộ (`+X, -X, +Y, -Y, +Z, -Z`): mặt hướng ra ngoài tô màu WCA độ tương phản cao, mặt hướng vào trong tô màu nhựa tối `#1a1d24`.
  - **Bảng màu WCA chuẩn (đã chọn tông sáng rõ, dễ phân biệt):**
    - `U` (Vàng): `#FACC15` | `D` (Trắng): `#F8FAFC`
    - `F` (Xanh lá): `#16A34A` | `B` (Xanh dương): `#2563EB`
    - `R` (Đỏ): `#DC2626` | `L` (Cam): `#F97316`
  - **Tùy chọn nhãn mặt cho người mới (`showFaceLabels`):** Vẽ texture canvas chữ cái `U, D, L, R, F, B` lên 6 viên tâm để trẻ dễ đối chiếu với ký hiệu khi mới học.

### 8.2. Quy ước trục & góc xoay Three.js (Right-handed Coordinate System)
Đặt `+Y` lên trên (`U`), `+X` sang phải (`R`), `+Z` hướng về người xem (`F`):

| Ký hiệu gốc | Cubies thuộc lớp | Trục xoay | Góc 1 bước thuận (radian) | Ghi chú |
|---|---|---|---|---|
| `R` | `x === 1` | `+X` | `-Math.PI / 2` | Dấu `'` đảo dấu góc; hậu tố `2` nhân `2` |
| `L` | `x === -1` | `+X` | `+Math.PI / 2` | |
| `U` | `y === 1` | `+Y` | `-Math.PI / 2` | |
| `D` | `y === -1` | `+Y` | `+Math.PI / 2` | |
| `F` | `z === 1` | `+Z` | `-Math.PI / 2` | |
| `B` | `z === -1` | `+Z` | `+Math.PI / 2` | |
| `M` | `x === 0` | `+X` | `+Math.PI / 2` | Theo hướng `L` (quy ước WCA chuẩn) |
| `E` | `y === 0` | `+Y` | `+Math.PI / 2` | Theo hướng `D` (quy ước WCA chuẩn) |
| `S` | `z === 0` | `+Z` | `-Math.PI / 2` | Theo hướng `F` (quy ước WCA chuẩn) |
| `r, l, u, d, f, b` | Lớp mặt + lớp giữa (`x >= 0`, ...) | Cùng trục mặt tương ứng | Cùng dấu mặt tương ứng | Hỗ trợ `f`, `r` trong 2-Look OLL |
| `x, y, z` | Toàn bộ 26 cubies | `+X, +Y, +Z` | `-Math.PI / 2` (theo `R, U, F`) | Xoay cả khối |

### 8.3. Cơ chế xoay lớp, Hàng đợi & Chống sai số dấu phẩy động
1. **Bước bắt đầu tween:** Lọc các cubie thỏa điều kiện tọa độ nguyên (ví dụ `Math.round(cubie.position.x) === 1` cho `R`), đưa vào `pivotGroup` bằng `pivotGroup.attach(cubie)` (giữ nguyên world transform).
2. **Tween:** Cập nhật `pivotGroup.rotation[axis]` theo hàm `easeInOutCubic(t)` trong `durationMs = baseMs / speed` (`baseMs = 380ms` ở `1x`; ở `2x` là `190ms`).
3. **Kết thúc tween (bắt buộc):**
   - Đưa từng cubie về lại `cubeRoot` bằng `cubeRoot.attach(cubie)`.
   - **Snap vị trí:** `x = Math.round(x)`, `y = Math.round(y)`, `z = Math.round(z)`.
   - **Snap góc quay:** làm tròn ma trận/Euler của từng cubie về bội số gần nhất của `90°` (`Math.PI / 2`) để sau 1.000 bước xoay liên tiếp khối vẫn vuông vức tuyệt đối, không bị lệch pixel.
4. **Seek / Nhảy tới bước `k`:** Khi người dùng bấm nút **Lùi 1 bước** hoặc bấm trực tiếp vào chip bước `k` trong danh sách công thức, controller reset khối về `setupMoves` (không tween) rồi áp tức thời các bước `0..k` (không tween), đảm bảo đồng bộ 100% bất kể tốc độ bấm.
5. **Chế độ Reduced Motion:** Khi bật (`app_state.reduced_motion === true` hoặc OS `prefers-reduced-motion: reduce`), `durationMs = 0`, thay bằng viền sáng nhẹ (highlight ring/emissive) trên lớp vừa thay đổi trong 250ms để trẻ vẫn nhận ra mặt nào vừa xoay mà không gây chóng mặt.

### 8.4. Cách Validate thuật toán bằng mô phỏng (`shared/cubeEngine.ts`)
- `CubeEngine` biểu diễn trạng thái 3x3 hoàn toàn bằng dữ liệu thuần (mảng 54 ô màu hoặc 26 cubie vector vị trí + hướng) với cùng bảng phép biến đổi của Three.js.
- **Quy trình kiểm chứng tự động (chạy trong `npm test`):**
  1. **Tiên đề nhóm:** Với mọi move cơ bản `M ∈ {U,D,L,R,F,B,M,E,S,r,f,u,x,y,z}`:
     - `apply(M)` 4 lần phải trả về trạng thái `isSolved() === true`.
     - `apply(M)` rồi `apply(M')` phải trả về trạng thái ban đầu.
     - `apply(M2)` phải cho ra trạng thái giống hệt `apply(M)` 2 lần.
  2. **Kiểm chứng từng thuật toán trong `curriculum.ts`:**
     - Mỗi thuật toán trong bài học khai báo kèm `setupMoves` (hoặc `inverse(algorithm)`) và `expectedCheck` (ví dụ: `isSolved`, `isWhiteCrossSolved`, `isFirstLayerSolved`, `isF2LSolved`, `isYellowCrossSolved`, `isYellowFaceSolved`, hoặc `order` chu kỳ lặp lại).
     - Test chạy `cube.reset(); cube.applyMoves(setupMoves); cube.applyMoves(algorithm);` và assert `expectedCheck(cube) === true`.
     - Đặc biệt với công thức có tính chu kỳ (`R U R' U'` bậc 6, `Sune` bậc 6, `T-Perm` bậc 2, `H-Perm` bậc 2, `Ua-Perm` lặp 3 lần về ban đầu): kiểm tra đúng bậc `k` và kiểm tra không làm hỏng tầng đã giải trước đó (ví dụ `Ua-Perm` chỉ đổi 3 cạnh tầng `U`, giữ nguyên hoàn toàn 2 tầng dưới và 4 góc tầng `U`).
  3. **Kiểm chứng đồng bộ Engine ↔ 3D Controller:** Test kiểm tra hàm map tọa độ/hướng giữa `CubeEngine` và bảng quy ước trục 3D ở Mục 8.2 khớp 100% trên chuỗi move ngẫu nhiên dài 50 bước.

### 8.5. Hiệu năng & Quản lý tài nguyên WebGL
- Chỉ render tối đa **1 canvas 3D đang active** trên màn hình tại cùng thời điểm (không render hàng chục canvas 3D trong danh sách bài học).
- Giới hạn `renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))` để không quá tải GPU trên màn hình Retina/mobile.
- Khi component unmount, gọi `dispose()` toàn bộ `BufferGeometry`, `Material`, `Texture`, `OrbitControls`, `WebGLRenderer`, và hủy `requestAnimationFrame`.
- Lắng nghe sự kiện `webglcontextlost`: nếu mất context hoặc trình duyệt không hỗ trợ WebGL, chuyển mượt sang `CubeNetFallback2D` (lưới 6 mặt mở phẳng 2D tương tác được).

---

## 9. Luồng UX/UI, Responsive, Accessibility, Fallback & HTTPS

### 9.1. Luồng trải nghiệm người dùng (UX Flow)
```
[Trang chủ /]
   ├── Tiếp tục bài đang học ──▶ [Danh sách bài /learn] ──▶ [Chi tiết bài /learn/:lessonId]
   │                                                              │
   │                                             (1) Đọc giải thích + Từ điển nhanh
   │                                             (2) Xem Demo 3D (Play / Step / Seek)
   │                                             (3) Làm Mini-check nhận 1–3 sao (lưu SQLite)
   │                                             (4) Bấm "Luyện công thức này ngay" ──┐
   │                                                                                ▼
   ├── Luyện ngay ───────────▶ [Phòng Luyện tập /practice] ◀────────────────────────┘
   │                             ├── Tab Drill: lặp N lần công thức + gợi ý ngón tay
   │                             ├── Tab Timer: Scramble 20 bước + Preview 3D + Space/Tap
   │                             └── Tab Mẹo hay: Finger tricks, Lookahead, Lỗi thường gặp
   │
   └── Thành tích & Cài đặt ─▶ [Thống kê /stats]
                                 (Tổng sao, Ao5/Ao12, Biểu đồ SVG, Lịch sử, Cài đặt UI)
```

### 9.2. Responsive Breakpoints (bắt buộc test cả 4 mốc)
| Viewport | Bố cục | Thanh điều hướng | Khu vực 3D + Điều khiển |
|---|---|---|---|
| **390px** (Mobile) | 1 cột dọc, padding `16px` | Bottom Navigation 4 mục cố định (`Trang chủ`, `Học`, `Luyện`, `Thống kê`), icon + nhãn rõ, chạm `≥ 48px` | Khối 3D rộng 100% (`aspect-ratio: 1 / 0.85`, max `320px`), ngay dưới là dãy chip bước & nút Play/Step lớn |
| **768px** (Tablet) | 1 cột rộng hoặc 2 cột gọn cho card bài học | Top bar gọn hoặc Bottom bar | Canvas 3D ở trên (`360px`), thẻ công thức + controls ở dưới hoặc cạnh nhau |
| **1024px** (Laptop) | 2 cột: Trái 55% (3D + controls), Phải 45% (Nội dung bài / Drill / History) | Top Navigation đầy đủ | Không tràn ngang, vừa gọn khung nhìn màn hình |
| **1440px** (Desktop) | Container `max-width: 1240px` căn giữa, 2 cột thoáng | Top Navigation + badge Tổng sao góc phải | Canvas 3D sắc nét `420–460px`, bảng lịch sử & biểu đồ cạnh nhau |

### 9.3. Accessibility (A11y)
- **Bàn phím:**
  - Mọi nút, tab, card, chip bước đều `focusable` với vòng `focus-visible` rõ nét (`3px solid` độ tương phản cao).
  - Trong Demo 3D: `Space` = Phát/Tạm dừng, `ArrowLeft` = Lùi 1 bước, `ArrowRight` = Tiến 1 bước, `R` = Đặt lại góc nhìn.
  - Trong Timer: nhấn giữ `Space` `0.3s` chuyển đèn **Đỏ → Xanh** rồi thả ra để bắt đầu đếm; nhấn phím bất kỳ (trừ phím tắt trình duyệt) để dừng; `Escape` để hủy lượt đang bấm nhầm. (Có thêm tùy chọn **Chạm 1 lần** cho trẻ nhỏ hoặc dùng cảm ứng).
- **Screen Reader & Thị giác:**
  - Dùng `aria-live="polite"` cho thông báo bước hiện tại (`"Bước 2 trên 4: U — Xoay tầng trên theo chiều kim đồng hồ"`) và kết quả lưu thành tích.
  - Tỷ lệ tương phản chữ/nền `>= 4.5:1` (WCAG AA); tuyệt đối không đặt chữ trắng lên nền vàng `#FACC15` của mặt U (phải dùng chữ tối `#1E293B`).
  - Hỗ trợ `prefers-reduced-motion: reduce` tự động đồng bộ cùng cài đặt trong app.

### 9.4. Fallback khi Backend không khả dụng
- Khi khởi động app hoặc gọi `/api/*` bị lỗi mạng/timeout:
  - Hiển thị **`OfflineBanner`** rõ ràng ở đầu trang: *"Không kết nối được với máy chủ lưu điểm. Bạn vẫn có thể xem bài học, xoay khối 3D và bấm giờ tạm thời, nhưng kết quả mới chưa được lưu."* kèm nút **"Thử kết nối lại"** (`GET /api/health`).
  - Dữ liệu giáo trình (`curriculum.ts`), từ điển (`glossary.ts`), bộ sinh scramble (`scramble.ts`) và `CubeEngine` đều chạy nội bộ phía frontend nên trẻ vẫn học và thực hành được bình thường trên RAM.
  - **Không bao giờ ghi tạm vào `localStorage` / `sessionStorage` / `IndexedDB`**, đúng quy ước hệ thống.

### 9.5. HTTPS nội bộ & Chứng chỉ (`scripts/gen-cert.sh`)
- Script tạo chứng chỉ tự ký có **SAN (Subject Alternative Name)** bằng `/usr/bin/openssl`:
  - Mặc định gồm `DNS:localhost`, `IP:127.0.0.1`.
  - Nếu truyền biến môi trường `LAN_IP=192.168.1.50` khi chạy script, tự động thêm `IP:192.168.1.50` vào SAN để iPad/điện thoại trong cùng Wi-Fi nội bộ truy cập được qua HTTPS.
- Chứng chỉ lưu trong `certs/` (đã gitignore); không commit khóa bí mật lên Git.
- Kèm hướng dẫn ngắn trong UI/README nội bộ cho phụ huynh cách nhấn *"Tiếp tục truy cập (nội bộ)"* lần đầu trên trình duyệt gia đình.

---

## 10. Kế hoạch Kiểm thử & Xác minh (Verification Plan)

Sau khi implement xong, bắt buộc chạy lần lượt toàn bộ cổng kiểm tra dưới đây trước khi bàn giao:

| Hạng mục | Lệnh / Cách thực hiện | Tiêu chí đạt (Pass Criteria) |
|---|---|---|
| **1. Typecheck & Build** | `npm run typecheck && npm run lint && npm run build` | Exit code `0`, không lỗi TypeScript/ESLint, tạo ra `dist/index.html` và assets cục bộ. |
| **2. Cấm Browser Storage** | `node scripts/check-no-browser-storage.mjs` (quét `src/` và `shared/` tìm `localStorage`, `sessionStorage`, `indexedDB`, `document.cookie`) | `0` kết quả khớp. |
| **3. Unit Test Engine, Thuật toán & Stats** | `npm run test:unit` | Pass 100%: tiên đề nhóm cube, toàn bộ thuật toán trong 16 bài học, scramble 20 bước hợp lệ, tính `Ao5/Ao12/+2/DNF`. |
| **4. HTTPS Server & SQLite Integration** | Khởi động server HTTPS (`npm start`) → `curl -k https://127.0.0.1:8443/api/health` + chạy `npm run test:integration` | `/api/health` trả `{"ok":true,"db":"connected"}`; ghi/đọc/sửa/xóa `attempts`, `drills`, `progress`, `state` thành công; **restart server và đọc lại dữ liệu SQLite vẫn còn nguyên**. |
| **5. Headless Browser E2E (Playwright Chromium)** | Chạy `npm run test:e2e` (với `ignoreHTTPSErrors: true`) | • Mở thành công `/`, `/learn`, `/learn/basic-3-first-corners`, `/practice` (3 tab), `/stats`.<br>• Canvas 3D render không đen/lỗi; bấm **Play / Step Next / Step Prev / Reset** cập nhật bước chuẩn.<br>• Hoàn thành bài/quiz → lưu sao → reload trang → sao vẫn còn từ SQLite.<br>• Chạy Drill & Timer → lưu lượt → reload trang → xuất hiện trong lịch sử & cập nhật Stats.<br>• Kiểm tra 4 viewport `390x844`, `768x1024`, `1024x768`, `1440x900`: không tràn ngang (`scrollWidth <= innerWidth`), nút không đè chữ.<br>• Kiểm tra bật `reduced_motion` và mô phỏng backend down (intercept `/api/*` abort) → hiện `OfflineBanner`, không crash.<br>• **0 `console.error`, 0 `pageerror`, 0 HTTP 5xx.** |

---

## 11. Rủi ro & Phương án giảm thiểu

| Rủi ro | Mức độ | Phương án giảm thiểu |
|---|---|---|
| **Sai dấu trục xoay giữa `CubeEngine` (logic) và Three.js (3D)** | Cao | Tách bảng quy ước trục duy nhất làm chuẩn ở Mục 8.2; viết unit test đối chiếu 50 bước xoay ngẫu nhiên giữa mặt trên `CubeEngine` và tọa độ/hướng facelet trong `CubeSceneController`. |
| **Trôi dấu phẩy động (Floating-point drift) sau nhiều bước xoay 3D** | Trung bình | Bắt buộc snap tọa độ cubie về `{-1, 0, 1}` và snap góc quay về bội `90°` ngay khi kết thúc mỗi bước animation. |
| **Chứng chỉ HTTPS tự ký gây bỡ ngỡ khi mở từ điện thoại LAN** | Trung bình | `scripts/gen-cert.sh` hỗ trợ sẵn `LAN_IP` trong SAN; mặc định bind `127.0.0.1` an toàn, chỉ mở `0.0.0.0` khi người dùng chủ động bật biến môi trường; có hướng dẫn ngắn 2 bước. |
| **Trẻ dưới 15 tuổi bị ngợp bởi thuật ngữ hoặc thao tác Timer giữ Space** | Trung bình | Mọi thuật ngữ đều có popover tiếng Việt; Timer có 2 chế độ (`Giữ 0.3s` và `Chạm 1 lần`); chỉ dạy 2-Look OLL/PLL ở chặng Nâng cao thay vì 78 công thức. |
| **Máy tính yếu / trình duyệt chặn WebGL** | Thấp | Giới hạn `pixelRatio <= 2`, chỉ dùng 1 canvas 3D tại một thời điểm, `dispose()` triệt để khi chuyển trang, có `CubeNetFallback2D` khi `webglcontextlost` hoặc không có WebGL. |
| **Cài đặt `better-sqlite3` lỗi build C++ trên máy người dùng khác** | Thấp | Dùng trực tiếp `node:sqlite` tích hợp sẵn trong Node.js 26 (`v26.8.2` đã kiểm chứng), zero native dependency. |

---

## 12. Quyết định mặc định & Câu hỏi mở cho Tuan

### 12.1. Các quyết định mặc định đã thống nhất trong Spec
- **Stack:** Vite + React + TypeScript + Three.js thuần + CSS thuần; Backend Node 26 `node:https` + `node:sqlite` (không Express, không `better-sqlite3`, không Tailwind).
- **Dữ liệu & Bảo mật:** Single-user SQLite phía server, tuyệt đối không dùng browser storage; HTTPS cục bộ không mở public.
- **Giáo trình Nâng cao:** Tổng quan CFOP + 2-Look OLL/PLL phổ biến (không ép đủ 57 OLL / 21 PLL ở MVP).

### 12.2. Câu hỏi mở cần Tuan xác nhận trước khi delegate `opencode`

1. **Phạm vi truy cập mạng nội bộ (LAN vs Localhost-only):**
   - *Câu hỏi:* Tuấn muốn mặc định server chỉ lắng nghe `127.0.0.1:8443` (chỉ máy này) hay cho phép bật nhanh chế độ LAN (`HOST=0.0.0.0`) để bé mở trên iPad/điện thoại cùng Wi-Fi?
   - *Đề xuất mặc định:* Mặc định bind `127.0.0.1:8443` cho an toàn; hỗ trợ tùy chọn `HOST=0.0.0.0` và `LAN_IP=<ip>` trong `scripts/gen-cert.sh` khi muốn dùng qua Wi-Fi nội bộ.

2. **Chế độ người dùng (Single-user vs Multi-profile UI):**
   - *Câu hỏi:* Hiện tại nhà có cần chuyển đổi giữa nhiều bé trên cùng trình duyệt (chọn hồ sơ) ngay ở MVP không, hay chỉ 1 hồ sơ duy nhất có cho đổi tên + emoji?
   - *Đề xuất mặc định:* MVP dùng 1 hồ sơ mặc định (có sửa tên & emoji ở trang Thống kê/Cài đặt), nhưng schema SQLite giữ sẵn `profile_id` để bật Multi-profile ở Phase 2 không cần migrate phức tạp.

3. **Âm thanh phản hồi khi bấm giờ / hoàn thành bài:**
   - *Câu hỏi:* Có cần thêm hiệu ứng âm thanh nhẹ (tiếng "tít" bấm giờ, tiếng "ting" nhận sao) tổng hợp bằng Web Audio API (không tải file ngoài) không?
   - *Đề xuất mặc định:* Có cài sẵn Web Audio API nhẹ (0 asset ngoài) với nút bật/tắt lưu trong `app_state`, **mặc định TẮT** để không làm ồn bất ngờ.

4. **Nhãn ký hiệu `U / D / L / R / F / B` trên tâm khối 3D:**
   - *Câu hỏi:* Có nên hiển thị mặc định chữ cái `U/D/L/R/F/B` trên 6 mặt tâm của khối 3D không?
   - *Đề xuất mặc định:* Có công tắc bật/tắt 1 chạm ngay dưới khối 3D; **mặc định BẬT** ở bài đầu tiên (`basic-1-notation`) và **TẮT** ở các bài sau & màn hình Timer để bé quen nhìn màu thật như khối Rubik ngoài đời.
