# Checklist — rubik-trainer UX/UI/Logic (P0 → P5)

> ⚠️ **Lưu ý 2026-12-21:** file này là bản ghi lịch sử đợt P0→P2 (2026-12-13/14, thời kỳ
> server Node.js + SQLite) và phần bổ sung P3–P5 (2026-12-21, branch
> `feat/ux-camera-2026-12-21`). Từ 2026-12-18 kiến trúc đã chuyển **client-side**
> (localStorage qua `src/api.ts`, không server runtime) — xem
> [DECISIONS.md](DECISIONS.md) và [STATUS.md](STATUS.md).
> Các mục còn nói `/api/*`, "không localStorage", cert HTTPS là lịch sử, KHÔNG còn là ràng buộc hiện hành.
> Gate hiện tại: `npm run verify` (8 bước: typecheck, lint, test:unit, test:integration,
> check:storage, build, test:e2e, verify:p1p2). Số liệu gate mới nhất: [STATUS.md](STATUS.md).

_Nguồn kế hoạch: [`docs/DISCUSSIONS/SYNTHESIS.md`](docs/DISCUSSIONS/SYNTHESIS.md) (tổng hợp 2 vòng tranh luận agy ↔ saq).
Cập nhật: 2026-12-13. Người điều phối: KSB (master-orc)._

## Trạng thái tổng quan

- **P0 (bước 1–5): ✅ DONE** — verify gate PASS (tsc 0 lỗi, unit 70/70, integration 7/7, build OK, E2E 12/12, WCAG contrast ≥4.5).
- **P1 (bước 6–9): ✅ DONE** — `npm run verify` xanh; E2E 12/12 + regression P1/P2 toàn bộ PASS.
- **P2 (bước 10): ✅ DONE** — BroadcastChannel, queue last-write-wins, 500/timeout, mobile 360/375.

---

## P0 — đã xong (không làm lại)

| # | Hành động | Verify đã chạy | Kết quả |
|---|-----------|----------------|---------|
| 1 | Chống race `saveSolve`: `clientId`+`savingIdRef`+`client_id UNIQUE`; server idempotent; nút "Bỏ lượt" | Integration test trùng clientId; E2E double-click | ✅ |
| 2 | Timer không khóa nút dừng khi chạy; `setPointerCapture`; `touch-action:none`; reset `blur`/`disabled`; `Space`/`Enter`/`Escape` toàn cục | E2E bấm Tráo lúc Timer chạy; touch trượt không kẹt | ✅ |
| 3 | Lõi → `SphereGeometry(1.42)`; sửa leak emissive/timeout reducedMotion | Unit `cube-core.test.ts`; không xuyên mặt | ✅ |
| 4 | `formatTimeMs` NaN/`60.00`; `computeMeanOfValid`; `CHECK(time_ms>0)`; `isValidNotation(scramble)` | Unit `stats-p0.test.ts` (59996/119996/NaN/≥2 DNF); integration `timeMs≤0→400` | ✅ |
| 5 | WCAG: `step-dot.done #047857`; `move-chip.done` bỏ `opacity` → `--success-text`; `--text-secondary #4b5563`; `prefers-reduced-motion` | Tính contrast bằng code: tất cả ≥4.5:1 | ✅ |

> Ghi chú P0: opencode (`big-pickle`) làm bước 1→4 rồi hết quota; master-orc fallback làm bước 5 (CSS).

---

## P1 — đã xong (không làm lại)

Chi tiết từng bước + lệnh verify: xem [`docs/DISCUSSIONS/SYNTHESIS.md`](docs/DISCUSSIONS/SYNTHESIS.md) mục "Kế hoạch implement".

- [x] **6. Copy dev → tiếng Việt trẻ em** (`App.tsx`, `api.ts`): thay `Phase 2`, `Three.js`, `npm start` bằng ngôn ngữ trẻ em; thẻ hướng dẫn 3 bước ngữ cảnh (`PUT /api/state` whitelist, timeout 8s, offline). Verify: E2E regex `0` chuỗi kỹ thuật; test ẩn hướng dẫn qua reload; mock 500.
- [x] **7. PATCH/DELETE `/api/solves/:id`** (`db.ts`, `routes.ts`, `HistoryPage.tsx`): sửa `+2`/DNF + xóa lượt; cảnh báo `<150ms` / `>10 phút`. Verify: integration PATCH/DELETE; E2E sửa/xóa + reload stats.
- [x] **8. Tách Luyện công thức khỏi Bấm giờ 3×3** (`App.tsx`): curriculum 16 bài, `getProgress`, `GlossaryPopover`, nhãn mặt U/D/L/R/F/B, Play/Pause, Lùi bước; scramble tức thì/hủy; `seekStep` set `scramble('')`. Verify: E2E học bước + reload khôi phục `stepIndex`; bấm giờ chỉ lưu scramble 20 bước.
- [x] **9. Mobile 360–390px** (`layout.css`, `components.css`, `HistoryPage.tsx`): xóa CSS chết dòng 1–156; media query mobile-first; Bottom Nav `<768px`; viewport `clamp(220px,36vh,300px)`; lịch sử card `<640px`. Verify: E2E `360×800` + `375×812` không tràn ngang; nút `≥44px`; khối 3D trong 1 màn.

---

## P2 — đã xong (không làm lại)

- [x] **10. Đồng bộ đa tab + khóa E2E hồi quy** (`App.tsx`, `app.spec.ts`): `BroadcastChannel` + queue `PUT /api/state`; `beforeunload`; thêm E2E hồi quy (touch 360, offline/500, reload lịch sử, axe-core, 45° pixel). Verify: `typecheck`+`lint`+`unit`+`e2e`+`check:storage` xanh 100%.

---

## Hướng dẫn in-app cho trẻ (chưa nhúng vào app)

Saq đề xuất 3 câu ngắn, nhúng màn hình đầu, ẩn 1 lần qua `PUT /api/state` (xem [`HUONG-DAN-SU-DUNG.md`](HUONG-DAN-SU-DUNG.md) + SYNTHESIS.md mục "Hướng dẫn in-app"):

1. ⏱ "Nhấn và giữ nút đồng hồ, thả ra để bắt đầu."
2. 🎲 "Chạm vào khối rồi kéo để xoay và nhìn các mặt."
3. ✅ "Giải xong: chạm đồng hồ để dừng, chọn Lưu, +2 hoặc DNF."

_(Thuộc P1 bước 6 — làm cùng lúc sửa copy.)_

---

## Kết quả P1/P2 (2026-12-14, KSB)

Worker: `deepseek-v4.1-flash-free` (đạt quota giữa chừng) + `muse-ember-1.1-free` (endpoint unavailable) → master-orc verify/fix. Code hiện tại PASS toàn bộ.

| Kiểm tra | Kết quả |
|---|---|
| `npm run typecheck` | 0 lỗi (client + server) |
| `npm run lint` | PASS |
| `npm run test:unit` | 70/70 (11 file) |
| `npm run test:integration` | 7/7 (2 file) |
| `npm run check:storage` | PASS (không localStorage/sessionStorage) |
| `npm run build` | OK |
| `npm run test:e2e` | 12/12 (27s) |
| `npm run verify:p1p2` | toàn bộ PASS/74 |
| `npm run verify` | EXIT 0 (toàn bộ gate) |

Bổ sung QA Task E: test timer-running giữ FacePad F nhưng Ngẫu nhiên/Đặt lại disabled; home 360×800/375×812/1280×800 cube+hint trong màn đầu; Learn guided + Random-mid-Play; resume basic-5 step 2. CSS cube home nay một nguồn trong `layout.css` (mobile 280, desktop 360), không còn override trùng trong `components.css`.

Regression P1/P2 gồm: guide ẩn qua reload + PUT 500/timeout 8s; 0 chuỗi kỹ thuật 5 route; 16 bài, stepIndex reload, Play/Pause/Lùi, nhãn mặt, Glossary; scramble 20 token, không lưu công thức; PATCH +2 và DELETE xóa lượt + reload; BroadcastChannel 2 tab, queue last-write-wins; mobile 360×800/375×812 (không tràn, nút ≥44px, khối 3D trong 1 màn, lịch sử card).

## P3–P5 — đã xong (2026-12-21, `feat/ux-camera-2026-12-21`)

### P1–P2 — điều khiển khối & nhãn mặt
- [ ] HUD 44px (`U`, `⤢`, `🔒/🔓`, `↺`, `−/+`) trên 375×640/390×664/430×710 và 1280×900; không tràn, không chồng
- [ ] Toàn màn hình: khối phủ viewport, thoát bằng ✕/Esc, giữ state khối; mobile không cuộn
- [ ] Khóa góc: kéo không xoay, `−/+` vẫn zoom, hiện “Đã khóa góc”; double-tap không reset khi khóa
- [ ] Double-tap reset (280ms/8px) về góc mặc định; kéo không bị nhầm
- [ ] Nhãn U/D/L/R/F/B trên 3D mọi màn + badge viên tâm 2D; toggle `U` lưu qua reload
- [ ] Safe-area/Dynamic Island: HUD không chắn khối trên iPhone SE/14 Pro

### P3 — tô màu tự do
- [ ] Hoàn tác/Làm lại 30 bước; `Xoá trắng` xóa ngay + Hoàn tác khôi phục đúng
- [ ] Khóa tâm mặc định: bấm tâm không đổi; Mở khóa → đổi được → khóa lại
- [ ] Chẩn đoán “Còn X ô · Mặt tiếp: F 7/9”; đủ 54/54
- [ ] Chuyển Tô màu 2D ↔ Xoay mặt/Ngẫu nhiên giữ bản tô dở; quay lại thấy “Đang giữ bản tô màu dở dang”
- [ ] Mobile tab `F · 7/9 ✓`, preview ≥44px, không tràn ngang
- [ ] `clear-paint.spec.ts` vẫn xanh (xóa ngay, ≥48×48, `touch-action: manipulation`)

### P4 — scanner camera
- [ ] Mở 📷 Quét camera: HTTPS + gesture; bị deny hiện hướng dẫn + upload + Tô màu 2D
- [ ] Chụp F→R→B→L→U→D theo mũi tên; xác nhận “6/6 · Cần kiểm tra X ô (?)”
- [ ] Chụp lại 1 mặt giữ 5 mặt; ô `?` tô tay sửa được
- [ ] Áp dụng & Giải giải được (hoặc lỗi tiếng Việt rõ)
- [ ] Fallback tải ảnh từng mặt khi không có camera; handoff “Chỉnh tay (Tô màu 2D)” giữ draft
- [ ] Không có key ảnh/frame trong localStorage (check:storage + audit)

### P5 — iPhone/PWA
- [ ] Gợi ý “Chia sẻ ⎙ → Thêm vào MH chính” chỉ iOS Safari chưa standalone; ẩn bằng “Đã hiểu”, không hiện lại
- [ ] Fullscreen + safe-area trên iPhone thực (Dynamic Island/Home bar); nút ≥44px, `touch-action: manipulation`, không hover-only
- [ ] Đèn LED ấm: không nhầm đỏ–cam, vàng–trắng; nếu sai, app hiện `?` và chụp lại/tô tay

### Checklist iPhone (thủ công) — 2026-12-21

Chạy trên iPhone thật qua HTTPS (GitHub Pages hoặc `npm run cert` + LAN):
- [ ] Truy cập HTTPS (không HTTP) — chỉ secure context mới có camera
- [ ] Bấm 📷 Quét camera → prompt “Cho phép camera” → Cho phép; camera không đen
- [ ] Chuyển app sang nền rồi quay lại: không treo/đen màn hình camera; nếu dừng, bấm chụp hoặc dùng fallback
- [ ] Fullscreen: khối/HUD không chắn Dynamic Island, notch, thanh Home; xoay ngang vẫn dùng
- [ ] Zoom `+/−`, khóa/mở khóa góc bằng ngón tay; kéo khi khóa không xoay
- [ ] Bấm 2 lần nhanh vào khối = về góc mặc định (không bị double-tap zoom trang)
- [ ] Đèn LED ấm trong phòng: tô/quét không nhầm đỏ–cam, vàng–trắng; nếu sai, app hiện `?`
- [ ] Ánh sáng yếu: app cảnh báo “Thiếu sáng”; chụp lại ở đèn tốt hơn
- [ ] Hoàn tác/Làm lại bằng ngón tay; Xoá trắng → Hoàn tác khôi phục đúng
- [ ] Chuyển Tô màu 2D ↔ Xoay mặt giữ bản tô dở
- [ ] Cài lên màn hình chính: Chia sẻ → Thêm vào MH chính; mở từ biểu tượng, không thanh browser; camera vẫn hỏi quyền
- [ ] Xóa dữ liệu trình duyệt: mất thành tích (đã biết, không backup server)

## Ràng buộc giữ nguyên (không đổi khi làm P1/P2) — _bản ghi lịch sử 2026-12-13/14_

- ~~Không `localStorage`/`sessionStorage` — mọi dữ liệu qua `/api/*`~~ → **đã thay (2026-12-18):** dữ liệu qua `localStorage` trong `src/api.ts` (prefix `rubik-trainer-`); `sessionStorage`/`IndexedDB`/`cookie` vẫn cấm (gate `check:storage`).
- Server sample data tự làm sạch — không phụ thuộc seed. _(server là di sản)_
- `+2`/DNF chọn trước khi lưu → 1 lần ghi/solve; Ao5/Ao12/Mean/Best client-side. _(vẫn đúng)_
- Cert tự ký LAN-only; không mở Tunnel public. _(chỉ còn ý nghĩa với server di sản)_

## Verify gate (chạy trước khi báo "xong" mỗi bước)

_Gate hiện hành (2026-12-21) — 8 bước trong [`verify.sh`](verify.sh):_

```bash
cd /home/tpine/Documents/13-12-2026/rubik-trainer
npm run verify
# = typecheck && lint && test:unit && test:integration && check:storage && build && test:e2e && verify:p1p2
```

Tất cả phải xanh. WCAG: đo contrast bằng code (không tin số tay) — xem [`docs/DISCUSSIONS/04-debate-round2.md`](docs/DISCUSSIONS/04-debate-round2.md) điểm (C).

---

## [Gộp từ docs/TEST_CHECKLIST.md] Checklist kiểm thử thủ công theo chức năng

Đánh dấu ✓ khi đạt.

### 1. Khối Rubik 3D

- [ ] Khối render đúng 6 mặt với màu WCA: U=#FACC15 (vàng), D=#F8FAFC (trắng), F=#16A34A (xanh lá), B=#2563EB (xanh dương), R=#DC2626 (đỏ), L=#F97316 (cam)
- [ ] 26 cubies + lõi trung tâm (không lọt sáng ở giữa)
- [ ] Kéo chuột xoay góc nhìn tự do (OrbitControls), zoom hoạt động
- [ ] Nút "góc nhìn chuẩn" đưa về mặc định

### 2. Animation & Điều khiển

- [ ] Mỗi move xoay đúng lớp, duration ~380ms (1x)
- [ ] Tốc độ 0.5x / 1x / 1.5x / 2x hoạt động
- [ ] Nút Phát / Tạm dừng / Lùi 1 bước / Tiến 1 bước / Đặt lại
- [ ] Không double-tap gây lỗi animation (animation lock)
- [ ] `prefers-reduced-motion`: highlight 250ms thay vì xoay

### 3. Scramble

- [ ] Nút Scramble sinh chuỗi 20 moves hợp lệ (không lặp ngay, không 2 move liên tiếp cùng mặt)
- [ ] Scramble được animate tuần tự trên khối 3D
- [ ] Sau scramble, trạng thái cube trong engine khớp với 3D

### 4. Timer

- [ ] Hold-to-start (giữ nút để bắt đầu, nhả để chạy)
- [ ] Precision hiển thị 0.01s
- [ ] Nút +2 / DNF trên kết quả
- [ ] Dừng đúng khi chạm cube hoặc phím

### 5. Undo/Redo & Reset

- [ ] Undo hoàn tác move gần nhất
- [ ] Redo làm lại move đã undo
- [ ] Reset về trạng thái solved (54 sticker đúng màu)

### 6. Thống kê (WCA rules)

- [ ] Best = thời gian nhanh nhất
- [ ] Ao5: bỏ nhanh nhất + chậm nhất, trung bình 3 giữa
- [ ] Ao5 với 1 DNF: bỏ DNF + bỏ nhanh nhất, trung bình phần còn lại
  - Ví dụ: [2000, 3000, 4000, 5000, DNF] → bỏ 2000 → avg(3000, 4000, 5000) = **4000ms**
- [ ] Ao100 / Mean tính đúng
- [ ] Không có solve nào bị tính là 0 khi DNF

### 7. Giao diện & Accessibility

- [ ] Nút bấm ≥ 44px, CTA chính 48–56px
- [ ] Tương contrast đạt WCAG AA
- [ ] Điều khiển đầy đủ bằng bàn phím (Tab, Space, Enter)
- [ ] Mobile-first: không vỡ layout trên màn hình nhỏ
- [ ] Font hệ thống, không load CDN ngoài

### 8. Dữ liệu — _bản ghi lịch sử (Phase 3, thời kỳ server) — đã thay thế_

- ~~Không có call localStorage/sessionStorage/IndexedDB/cookie nào trong code~~ → **ràng buộc hiện hành (gate `check:storage`):** localStorage chỉ được phép trong `src/api.ts` với prefix `rubik-trainer-`; sessionStorage/IndexedDB/cookie vẫn cấm.
- ~~Dữ liệu bền vững lưu qua SQLite server~~ → dữ liệu lưu `localStorage` của trình duyệt (`rubik-trainer-state`, `-solves`, `-pb`, `-progressList`, `-db`).
- ~~HTTPS nội bộ (cert self-signed SAN localhost + 127.0.0.1 + LAN IP)~~ → app không cần server; deploy tĩnh GitHub Pages.
