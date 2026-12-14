# Tổng hợp tranh luận agy ↔ saq — Phương án tối ưu UX/UI/Logic

_Nguồn: 2 vòng tranh luận (xem `03-debate-round1.md`, `04-debate-round2.md`).
Ngày: 2026-12-13. Người điều phối: KSB (master-orc)._

## Cách thức
- **agy**: review 25 phát hiện + phản biện saq + chốt số liệu (CLI, đọc code thật).
- **saq**: review QA/test/edge cases + phản biện agy + chốt quy trình verify (strata direct API, persona saq).
- 2 vòng: vòng 1 mỗi bên phản biện bên kia; vòng 2 chốt 3 điểm bất đồng (A copy, B CORE_SIZE, C WCAG).

## Điểm đồng thuận (cả 2 agree)
1. **Race `saveSolve` là lỗi P0 số 1** — mất dữ liệu không khôi phục được (`setPendingResult(null)` xóa lượt 2 khi lượt 1 đang lưu; double-click gửi 2 POST trùng). Fix: `clientId` + `savingIdRef` + cột `client_id UNIQUE`, chỉ xóa đúng pending vừa lưu ack.
2. **Timer lock P0 thật** — `busy` disable nút dừng 7–15s khi scramble; thiếu `setPointerCapture`, thiếu reset khi `blur`/`disabled`, `Space`/`Enter` không hoạt động toàn cục.
3. **`formatTimeMs` lỗi thật** — `NaN` render ra UI, `"1:60.00"` xảy ra ngay ở `59.995ms`/`119.995ms` (agy chỉnh lại mốc biên từ ~1h của saq xuống 1–2 phút). Fix: `Number.isFinite` guard + làm tròn centiseconds trước khi chia.
4. **`≥2 DNF` hiện `—` thay vì `DNF`** — sai WCA stats; cần `computeMeanOfValid` + hiển thị `DNF`.
5. **Trẻ không tự dùng được** — copy dev (`Phase 2`, `Three.js`, `npm start`) tràn UI; curriculum 16 bài + glossary viết sẵn nhưng bỏ rơi; không có nhãn mặt U/D/L/R/F/B.
6. **Trộn luồng Practice & Timer** — bấm giờ khi tập công thức lưu scramble 4 bước vào chung bảng `solves`, phá Ao5/Ao12. Cần tách 2 luồng.
7. **Mobile 360–390px vỡ** — header + viewport ~620px đẩy nút xuống dưới fold; CSS chết dòng 1–156 `layout.css` ghi đè media query.
8. **Thiếu `PATCH`/`DELETE /api/solves/:id`** — không sửa `+2`/DNF, không Bỏ lượt/Xóa lượt được.

## 3 điểm bất đồng — đã chốt
- **(A) Copy dev**: agy P0 → saq P1. **Chốt: P1-hard (release gate)** — không mất dữ liệu nên không chặn P0; nhưng sửa được trong ~1 commit (~50 dòng, 2 file) + E2E assert `0` chuỗi kỹ thuật. Không phải "epic content chờ duyệt".
- **(B) CORE_SIZE 2.6 xuyên mặt**: agy `1.3×√2=1.838>1.47` (đúng khi xoay 1 trục); saq `1.3×√3=2.25` (sai — là đường chéo khối đầy đủ, không phải bán kính quét) + yêu cầu pixel test. **Chốt: agy đúng kết luận, saq đúng phương pháp.** Giải pháp: **đổi lõi sang `SphereGeometry(1.42, 24, 16)`** — bất biến mọi góc xoay (`1.42 < 1.47` không xuyên; che rãnh `x=0.50` tới `1.33` > `Box(2.6)` hiện `1.30`). Verify bằng screenshot 0° + 45°, **cấm sửa constant bằng số tay** — đo bounding box thực tế trước.
- **(C) WCAG**: agy đưa số tay, saq không tin. **Chốt: saq đúng** — agy tự tính lại phát hiện mình sai (`4.12` → thực tế `4.39`, vẫn fail 4.5). Quy trình: cài `@axe-core/playwright` quét `wcag2aa` trên 4 route light/dark trong CI, cổng merge `0` lỗi `color-contrast`. Số tay chỉ dùng xếp hàng ưu tiên.

## Kế hoạch implement (10 bước, thứ tự chốt)
| # | Mức | File | Hành động | Verify |
|---|-----|------|-----------|--------|
| 1 | P0 | App.tsx, db.ts, routes.ts | Chống race saveSolve: clientId+savingIdRef+client_id UNIQUE; giữ trang khi navigate lưu lỗi; nút Bỏ lượt | Integration test trùng clientId; E2E double-click + mock 500 không mất kết quả |
| 2 | P0 | TimerDisplay.tsx, App.tsx | Không khóa nút dừng khi Timer chạy; setPointerCapture; touch-action:none; reset blur/disabled; Space/Escape toàn cục | E2E bấm Tráo lúc Timer chạy; Playwright touch trượt khỏi nút không kẹt |
| 3 | P0 | constants.ts, CubeSceneController.ts | Lõi → SphereGeometry(1.42); sửa leak emissive/timeout reducedMotion | Screenshot 45° không xuyên + 0° không hở rãnh; unit test reducedMotion |
| 4 | P0 | stats.ts, db.ts, routes.ts | formatTimeMs NaN/60.00; DNF vs —; computeMeanOfValid; CHECK(time_ms>0); isValidNotation(scramble) | Unit test 59996/119996/NaN/≥2 DNF; integration timeMs≤0 → 400 |
| 5 | P0 | global.css, components.css | step-dot.done #047857; text-secondary #4b5563; bỏ opacity .55 move-chip; prefers-reduced-motion | axe-core wcag2aa 4 route light/dark = 0 lỗi color-contrast |
| 6 | P1 | App.tsx, api.ts | Copy dev → tiếng Việt trẻ em; thẻ hướng dẫn 3 bước ngữ cảnh (PUT /api/state whitelist, timeout 8s, offline) | E2E regex 0 chuỗi kỹ thuật; test ẩn hướng dẫn qua reload; mock 500 |
| 7 | P1 | db.ts, routes.ts, HistoryPage.tsx | PATCH/DELETE /api/solves/:id; sửa +2/DNF + xóa lượt; cảnh báo <150ms / >10 phút | Integration PATCH/DELETE; E2E sửa/xóa + reload stats |
| 8 | P1 | App.tsx | Tách Luyện công thức (curriculum 16 bài, getProgress, GlossaryPopover, nhãn mặt, Play/Pause, Lùi bước) khỏi Bấm giờ 3×3; scramble tức thì/hủy; seekStep setScramble('') | E2E học bước + reload khôi phục stepIndex; bấm giờ chỉ lưu scramble 20 bước |
| 9 | P1 | layout.css, components.css, HistoryPage.tsx | Xóa CSS chết 1–156; media query mobile-first; Bottom Nav <768px; viewport clamp(220px,36vh,300px); lịch sử card <640px | E2E 360×800 + 375×812 không tràn ngang; nút ≥44px; khối 3D trong 1 màn |
| 10 | P2 | App.tsx, app.spec.ts | Đồng bộ đa tab BroadcastChannel + queue PUT /api/state; beforeunload; khóa E2E hồi quy (touch 360, offline/500, reload lịch sử, axe-core, 45° pixel) | typecheck+lint+unit+e2e+check:storage xanh 100% |

## Hướng dẫn in-app cho trẻ (saq đề xuất, nhúng màn hình đầu, ẩn 1 lần qua PUT /api/state)
1. ⏱ "Nhấn và giữ nút đồng hồ, thả ra để bắt đầu."
2. 🎲 "Chạm vào khối rồi kéo để xoay và nhìn các mặt."
3. ✅ "Giải xong: chạm đồng hồ để dừng, chọn Lưu, +2 hoặc DNF."
(kèm nút "Tôi hiểu rồi"; sửa "chọn OK" → "chọn Lưu" theo agy)

## Ràng buộc giữ nguyên (không đổi)
- Không localStorage/sessionStorage — mọi dữ liệu qua `/api/*` (E2E `never writes localStorage or sessionStorage` phải tiếp tục xanh).
- Server sample data tự làm sạch — không phụ thuộc seed.
- +2/DNF chọn trước khi lưu → 1 POST/solve; Ao5/Ao12/Mean/Best client-side.
- Cert tự ký LAN-only; không mở Tunnel public.

## Ghi chú về saq
`hermes --profile saq -z` bị timeout 3 lần (600s + 300s) — model strata qwen4-35b chạy chậm (~35s/câu + reasoning dài) và hermes wrapper load context nặng. **Workaround đã dùng:** gửi context đã extract trực tiếp đến strata API `/v1/chat/completions` với persona saq trong system prompt — vẫn đúng model saq, nhanh và ổn định. Cần khắc phục hẳn sau (giảm context profile saq hoặc tăng timeout).