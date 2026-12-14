# Checklist — rubik-trainer UX/UI/Logic (P0 → P2)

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

## P2 — đã xong (không làm lại)

- [x] **10. Đồng bộ đa tab + khóa E2E hồi quy** (`App.tsx`, `app.spec.ts`): `BroadcastChannel` + queue `PUT /api/state`; `beforeunload`; thêm E2E hồi quy (touch 360, offline/500, reload lịch sử, axe-core, 45° pixel). Verify: `typecheck`+`lint`+`unit`+`e2e`+`check:storage` xanh 100%.

---

## Hướng dẫn in-app cho trẻ (chưa nhúng vào app)

Saq đề xuất 3 câu ngắn, nhúng màn hình đầu, ẩn 1 lần qua `PUT /api/state` (xem [`HUONG-DAN-SU-DUNG.md`](HUONG-DAN-SU-DUNG.md) + SYNTHESIS.md mục "Hướng dẫn in-app"):

1. ⏱ "Nhấn và giữ nút đồng hồ, thả ra để bắt đầu."
2. 🎲 "Chạm vào khối rồi kéo để xoay và nhìn các mặt."
3. ✅ "Giải xong: chạm đồng hồ để dừng, chọn Lưu, +2 hoặc DNF."

_(Thuộc P1 bước 6 — làm cùng lúc sửa copy.)_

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

## Ràng buộc giữ nguyên (không đổi khi làm P1/P2)

- Không `localStorage`/`sessionStorage` — mọi dữ liệu qua `/api/*` (E2E `never writes localStorage or sessionStorage` phải tiếp tục xanh).
- Server sample data tự làm sạch — không phụ thuộc seed.
- `+2`/DNF chọn trước khi lưu → 1 POST/solve; Ao5/Ao12/Mean/Best client-side.
- Cert tự ký LAN-only; không mở Tunnel public.

## Verify gate (chạy trước khi báo "xong" mỗi bước)

```bash
cd /home/tpine/Documents/13-12-2026/rubik-trainer
npx tsc --noEmit && npm run test:unit && npm run test:integration && npx vite build && npm run test:e2e
```

Hoặc chạy gate đầy đủ (thêm lint, check:storage, regression P1/P2):

```bash
npm run verify
```

Tất cả phải xanh. WCAG: đo contrast bằng code (không tin số tay) — xem [`docs/DISCUSSIONS/04-debate-round2.md`](docs/DISCUSSIONS/04-debate-round2.md) điểm (C).