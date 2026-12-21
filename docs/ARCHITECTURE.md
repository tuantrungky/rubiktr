# Kiến trúc — rubik-trainer

_Cập nhật: 2026-12-21 (thời kỳ client-side). Ảnh hưởng: toàn bộ tài liệu kiến trúc trước 2026-12-18 mô tả server Node.js + SQLite — xem DECISIONS.md để biết lý do thay đổi._

## Sơ đồ tổng quan (hiện tại)

```
┌────────────────────────── Trình duyệt (client-side, không server) ──────────────────────────┐
│                                                                                              │
│  React 19 (App.tsx + pages/components)                                                       │
│    ├── CubeScene (Three.js 0.187): 26 cubies + lõi, PivotGroup, OrbitControls, anim 380ms   │
│    ├── Solver Web Worker (src/solver): từng tầng + Kociemba Two-Phase, ≤4 phương án         │
│    └── src/api.ts ── localStorage (prefix rubik-trainer-)                                    │
│            ├─ state: theme, keymap, sound, view, tiến độ bài học…                            │
│            ├─ solves (≤2000) + pb (Best/Ao5/Ao12/Mean) + progressList                        │
│            └─ BroadcastChannel đồng bộ đa tab + queue last-write-wins                        │
│                                                                                              │
│  shared/ (engine thuần TS, không dependency):                                               │
│    cubeEngine · curriculum (16 bài) · notation · scramble · stats · glossary · types         │
└──────────────────────────────────────────────────────────────────────────────────────────────┘
```

- Không có tầng mạng: app không gọi `fetch(`/`/api/*` ở bất kỳ đâu trong `src/`. Dữ liệu chỉ đọc/ghi qua `src/api.ts` → `localStorage`.
- `server/` (Node.js + SQLite, HTTPS 8443) là **di sản Phase 3**: UI không dùng; vẫn còn cho `tests/integration/*` và làm static server cho Playwright (`playwright.config.ts` webServer = `npm start`, `/api/health`).

## Luồng dữ liệu

1. UI gọi hàm trong `src/api.ts` (`getSolves`, `postSolve`, `patchSolve`, `deleteSolve`, `getState`, `putState`, `getProgress`, `putProgress`, …).
2. `src/api.ts` đọc/ghi `localStorage` dưới prefix `rubik-trainer-`; solve mới được validate (`isValidSolveRecord`) + gộp tóm tắt PB (`mergePbSummary`); danh sách solves giới hạn 2000 lượt.
3. Preferences đổi qua `updateAppState` → apply optimistic + `BroadcastChannel` cho tab khác + queue `putState` (last-write-wins, chống race giữa các tab).
4. Thống kê (Best/Ao5/Ao12/Mean) tính từ danh sách solves bằng `shared/stats.ts` — WCA chuẩn: +2 = +2000ms, DNF không tính vào Best/Ao.

## Quyết định thiết kế (bảng)

| Hạng mục | Quyết định | Nguồn |
|---|---|---|
| Màu mặt WCA | U=#FACC15, D=#F8FAFC, F=#16A34A, B=#2563EB, R=#DC2626, L=#F97316 | SPEC §8 |
| Animation mặt | ~380ms (1x), tốc độ 0.5/1/1.5/2x; `prefers-reduced-motion` → highlight 250ms | SPEC §8 |
| Lưu trữ | **localStorage qua `src/api.ts`** (prefix `rubik-trainer-`, cap 2000 solves) — thay cho "SQLite server, KHÔNG localStorage" thời kỳ đầu | DECISIONS.md (2026-12-18) |
| Ràng buộc storage | Gate `check:storage`: localStorage chỉ trong `src/api.ts`; sessionStorage/IndexedDB/cookie cấm toàn repo | scripts/check-no-browser-storage.mjs |
| HTTPS/server nội bộ | Không còn với runtime app; chỉ là di sản dev (`server/`, cert tự ký LAN-only) | DECISIONS.md |
| Deploy | GitHub Pages static, base `/rubiktr/` (`build:pages` + `gh-pages`); PWA manifest + sw tối giản (không cache offline) | package.json, public/sw.js |
| Âm thanh | Web Audio, mặc định TẮT, lưu trong `rubik-trainer-state` | DECISIONS.md |
| Nhãn mặt (U/D/L/R/F/B) | BẬT mặc định ở bài notation cơ bản | DECISIONS.md |
| Solver | Đa phương án trong Web Worker: lesson/easy/fast/Kociemba ≤21 nước; không dependency ngoài | src/solver/multiplan.ts |

## Các phase

| Phase | Nội dung | Trạng thái |
|---|---|---|
| 1 | Engine 3D + scramble + notation | ✅ |
| 2 | Giáo trình 16 bài + video thuật toán + quiz/glossary | ✅ |
| 3 | ~~Server Node.js + SQLite API~~ → thay bằng localStorage (2026-12-18) | ✅ (đã chuyển hướng) |
| 4 | Timer WCA + lịch sử + thống kê | ✅ |
| 5 | UX/UI WCAG, mobile, đa tab, audit P0/P1/P2 | ✅ |
| Bonus | Client-side pivot + PWA + GitHub Pages + Free Solve 2D/paint + solver đa phương án | ✅ (2026-12-21) |

## Quy ước code

- Engine, solver, stats, curriculum viết thuần TypeScript trong `shared/` và `src/solver/` — test được bằng Vitest trực tiếp, không phụ thuộc DOM.
- Mọi truy cập storage đi qua `src/api.ts`; file khác dùng `localStorage` sẽ bị gate `check:storage` chặn.
- Types dùng chung ở `shared/types.ts`; UI không tự định nghĩa shape dữ liệu.
- Video thuật toán render từ `videos-src/` (HyperFrames), build thành `src/assets/videos/*.mp4` + poster webp, import thẳng vào bundle — không CDN.